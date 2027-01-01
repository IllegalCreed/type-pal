import ts from 'typescript'
import { describe, expect, test } from 'vitest'
import mainSource from './main.ts?raw'
import motionSource from './world-motion-runtime.ts?raw'
import presentationSource from './world-scene-presentation.ts?raw'

const main = ts.createSourceFile('main.ts', mainSource, ts.ScriptTarget.Latest, true)
const motion = ts.createSourceFile(
  'world-motion-runtime.ts',
  motionSource,
  ts.ScriptTarget.Latest,
  true,
)
const drawing = ts.createSourceFile(
  'world-scene-presentation.ts',
  presentationSource,
  ts.ScriptTarget.Latest,
  true,
)

function nodes<T extends ts.Node>(root: ts.Node, isMatch: (node: ts.Node) => node is T): T[] {
  const found: T[] = []
  function visit(node: ts.Node) {
    if (isMatch(node)) found.push(node)
    ts.forEachChild(node, visit)
  }
  visit(root)
  return found
}

function constructions(root: ts.Node, name: string) {
  return nodes(root, ts.isNewExpression).filter((node) => node.expression.getText() === name)
}

function body(name: string): ts.Block {
  const matches = nodes(main, ts.isFunctionDeclaration).filter((fn) => fn.name?.text === name)
  expect(matches, `unique function ${name}`).toHaveLength(1)
  const block = matches[0]?.body
  if (!block) throw new Error(`missing body of ${name}`)
  return block
}

// Only structural wiring is checked here. The callbacks' execution order and
// effects are exercised through commitMotionBatch and the main host tests.
function expectOrder(block: ts.Block, steps: readonly string[]): void {
  const seen: string[] = []
  function visit(node: ts.Node) {
    if (ts.isCallExpression(node)) {
      seen.push(node.expression.getText(), node.getText())
    } else if (ts.isVariableDeclaration(node)) {
      const value = node.initializer
      const rhs =
        value && ts.isCallExpression(value) ? value.expression.getText() : value?.getText()
      seen.push(`${node.name.getText()} = ${rhs}`)
    } else if (ts.isIfStatement(node)) seen.push(`if (${node.expression.getText()})`)
    else if (ts.isReturnStatement(node) && !node.expression) seen.push('return')
    else if (ts.isPropertyAssignment(node) && ts.isArrowFunction(node.initializer))
      seen.push(`${node.name.getText()}:`)
    ts.forEachChild(node, visit)
  }
  visit(block)
  let cursor = -1
  for (const step of steps) {
    const next = seen.indexOf(step, cursor + 1)
    expect(next, `missing or out of order: ${step}`).toBeGreaterThan(cursor)
    cursor = next
  }
}

describe('world runtime ownership', () => {
  test('main constructs one motion and one drawing owner without retaining the displaced state cells', () => {
    expect(constructions(main, 'WorldMotionRuntime')).toHaveLength(1)
    expect(constructions(main, 'WorldScenePresentation')).toHaveLength(1)
    const declarations = new Set(
      nodes(main, ts.isVariableDeclaration).map((node) => node.name.getText()),
    )
    for (const stale of [
      'worldMoveAcc',
      'worldTickNum',
      'worldTicksThisFrame',
      'nextMotionCommandEpoch',
      'entityWalkPhase',
      'entityGaitOwner',
      'entityLastMovedWorldTick',
      'entityExplicitAnim',
      'motionSideSticks',
      'motionFairnessClock',
      'motionTrace',
      'playerMotionDirection',
      'worldShake',
      'worldWave',
      'waveCanvas',
      'entityFrameOverride',
      'partyGesture',
    ])
      expect(declarations, stale).not.toContain(stale)
  })

  test('the existing coordinator remains the sole slot/authority owner under the aggregate runtime', () => {
    expect(constructions(main, 'MotionRuntimeCoordinator')).toHaveLength(0)
    expect(constructions(motion, 'MotionRuntimeCoordinator')).toHaveLength(1)
    const owner = nodes(motion, ts.isPropertyDeclaration).find(
      (prop) => prop.name.getText() === 'coordinator',
    )
    expect(owner?.modifiers?.some((m) => m.kind === ts.SyntaxKind.ReadonlyKeyword)).toBe(true)
    expect(owner?.type?.getText()).toMatch(/^MotionRuntimeCoordinator</)
    const aliases = nodes(main, ts.isVariableDeclaration)
      .filter(
        (node) =>
          ts.isVariableDeclarationList(node.parent) &&
          (node.parent.flags & ts.NodeFlags.Const) !== 0,
      )
      .map((node) => node.getText())
    expect(aliases).toContain('motionRuntime = motion.coordinator')
    expect(aliases).toContain('scriptMotionSlots = motionRuntime.scriptSlots')
    expect(aliases).toContain('autoMotionSlots = motionRuntime.autoSlots')
    for (const root of [motion, drawing])
      expect(nodes(root, ts.isIdentifier).map((node) => node.text)).not.toContain('RuntimeContext')
  })

  test('advanceMoves wires sampling and planning before the batch and queues its continuation', () => {
    const source = body('advanceMoves')
    expectOrder(source, [
      'cameraSession.advance(dt)',
      'drainPendingTouchTrigger()',
      'heldDir()',
      'motion.advanceCadence(dt, locomotionFrozen)',
      'partyBypassOwnedTick = motion.partyMove !== null',
      'scriptedWalk = walking && Boolean(motion.partyMove)',
      'if (motion.partyMove)',
      'advancePartyStep(motion.partyMove, false)',
      '{ plan, previousSideSticks } = motion.plan',
      'motion.recordTrace',
      'commitMotionBatch',
      'commitCanonicalEndpoints:',
      'commitLivePositions:',
      'runTouch:',
      'runPostContact:',
      'queueContinuations:',
      'motionContinuations.push',
    ])
  })

  test('render keeps world sampling before overlays and output effects', () => {
    const source = body('render')
    expectOrder(source, [
      'scriptConfirm = scriptConfirmModal.view',
      'heldFrame = sceneEntrySession.heldFrame ?? fadingSourceFrame',
      'if (heldFrame)',
      'ctx.putImageData(heldFrame, 0, 0)',
      'drawFadeCurtain()',
      'syncDitherDebugDataset()',
      'return',
      'updateCamera()',
      'deriveFollowers()',
      'worldPresentation.sprites',
      'worldPresentation.renderWorld',
      'drawCollisionOverlay()',
      'drawCinematicLayer()',
      'drawFadeCurtain()',
      'if (shop)',
      'if (dialogBox.visible)',
      'if (menus.active)',
      'applyAmbienceTint()',
      'dither = ditherTransition.active',
      'syncDitherDebugDataset()',
    ])
  })

  test('scene teardown invalidates mutations before slots and resets camera after motion dependants', () => {
    const source = body('stopAutoRunners')
    expectOrder(source, [
      'invalidatePendingScriptMutations()',
      'motion.teardownScene',
      'beforeCancelSlots:',
      'beforeReleaseAllAuthority:',
      'hostileReady.clear()',
      'pendingTouchTrigger.clear()',
      'cameraSession.reset()',
    ])
  })
})
