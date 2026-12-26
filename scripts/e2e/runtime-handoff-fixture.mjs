import assert from 'node:assert/strict'
import ts from 'typescript'
import {
  readOwnEntry,
  writeSceneEntityValue,
} from '../../packages/reforge/src/scene-entity-values.ts'
import { instrumentInnTrace } from './inn-trace-plugin.mjs'
import {
  automaticWaitCommandSource,
  sceneCacheSource,
  sceneDeclarations,
  sceneLoadSource,
} from './scene-runtime-source-fixture.mjs'
import { createScriptCausalObserver } from './script-causal-observer.mjs'
import { tracedStoryRuntime } from './story-runtime-test-fixture.mjs'
import { source } from './trace-source-fixture.mjs'

const fixtureFile = 'packages/reforge/src/save/current-save.current-characterization.test.ts'
const fixtureSource = source(fixtureFile)
const fixtureAst = ts.createSourceFile(fixtureFile, fixtureSource, ts.ScriptTarget.Latest, true)
const fixtureDeclarations = fixtureAst.statements.filter(
  (node) =>
    ts.isFunctionDeclaration(node) && ['manifest', 'world', 'payload'].includes(node.name?.text),
)
assert.equal(fixtureAst.parseDiagnostics.length, 0)
assert.deepEqual(fixtureDeclarations.map((node) => node.name.text).sort(), [
  'manifest',
  'payload',
  'world',
])
const createSaveFixture = new Function(
  'SAVE_VERSION',
  'CONTENT_VERSION',
  'CURRENT_PROJECT_MINIMUM_SAVE_VERSION',
  ts.transpile(
    `${fixtureDeclarations.map((node) => node.getText(fixtureAst)).join('\n')}; return {manifest,payload};`,
    { target: ts.ScriptTarget.ES2022 },
  ),
)

export async function currentSaveFixture(server) {
  const { SAVE_VERSION } = await server.ssrLoadModule('/src/save/types.ts')
  const { CONTENT_VERSION, CURRENT_PROJECT_MINIMUM_SAVE_VERSION } =
    await server.ssrLoadModule('@type-pal/content')
  return createSaveFixture(SAVE_VERSION, CONTENT_VERSION, CURRENT_PROJECT_MINIMUM_SAVE_VERSION)
}

// Each scenario owns a clock, observer, script and cache. Only the scene data and
// host ports are synthetic. Execute the observed main.ts projection and save paths.
export async function handoffSession(t, digest) {
  const server = await tracedStoryRuntime(t)
  const { RuntimeFrameSession } = await server.ssrLoadModule('/src/runtime-frame-session.ts')
  const { WorldMotionRuntime } = await server.ssrLoadModule('/src/world-motion-runtime.ts')
  const { ScriptRunnerCore } = await server.ssrLoadModule('/src/script-runner-core.ts')
  const { compileBaseScriptFlow } = await server.ssrLoadModule('/src/script-compiler-core.ts')
  const saveFixture = await currentSaveFixture(server)
  const frames = new RuntimeFrameSession(100),
    errors = [],
    causes = []
  let order = 0
  const nextOrder = () => ++order
  const observation = { scene: 's003', sceneVisit: 1 }
  const motion = new WorldMotionRuntime(100)
  const entity = { id: 'e62', pos: { col: 137, row: 73, height: 0 }, facing: 'down' }
  createScriptCausalObserver({
    append: (list, event) => {
      const copy = structuredClone({ ...event, order: nextOrder() })
      list.push(copy)
      causes.push(copy)
    },
    context: () => ({
      ...observation,
      tick: motion.worldTick,
      poses: { e62: { state: { position: Object.values(entity.pos), visible: true } } },
    }),
    snapshotGame() {},
    fail: (error) => errors.push(error),
    scenes: ['s003'],
  })
  const ports = {
    activateConfirm() {},
    resumeScriptGates() {},
    gameplayFrozen: () => false,
    advanceFade() {},
    settleClosedDialogue() {},
    consumePressed: () => new Set(),
    tickHostiles() {},
    advanceMoves() {},
    deriveMounts() {},
    advanceLifecycle() {},
    advanceEntityActions() {},
    clearWorldTicks() {},
    presentBattle: () => false,
    routeInput() {},
    presentWorld() {},
  }
  const cursor = {
    behavior: 'default',
    at: { kind: 'stage', stage: 'initial' },
    resume: { digest, frames: [{ index: 0 }] },
  }
  const seed = saveFixture.payload()
  const canonicalScript = {
    ...seed.world.script,
    behaviors: { entities: { s003: { e62: { auto: { cursor } } } } },
    entityPos: {},
  }
  const fixed = new Map([['e62', 1]]),
    autoActivations = new Map(),
    autoActivationBySignal = new WeakMap()
  const projections = []
  const deps = {
    __openingPoint(source) {
      projections.push([source, entity.facing, fixed.get(entity.id)])
    },
    frames,
    canonicalScript,
    world: { ...seed.world, script: canonicalScript },
    activeScene: { scene: { id: 's003', entities: [entity] } },
    automaticActions: new Map(),
    entityActions: { capture: () => [] },
    restoredWaits: new Map(),
    automaticWaits: new Map(),
    autoActivations,
    autoActivationBySignal,
    pendingChaseTerminal: new Map(),
    motion,
    worldPresentation: {
      entityFrame: (id) => fixed.get(id),
      setEntityFrame: (id, value) => fixed.set(id, value),
      clearEntityFrames: () => fixed.clear(),
    },
    applyWorldEntityGatesToScene() {},
    applyWorldEntityPositionToScene() {},
    authority: new Map(),
    hostileBusy: false,
    sourceExitFadeOwner: undefined,
    worldBattleEntry: undefined,
    battleHost: { active: null },
    menus: { active: false },
    asyncIntentAbortError: (await server.ssrLoadModule('/src/async-intent.ts'))
      .asyncIntentAbortError,
    readOwnEntry,
    writeSceneEntityValue,
    sameCursorSnapshot: (await server.ssrLoadModule('/src/save/current-codec.ts'))
      .sameCursorSnapshot,
    emptyWorldScriptState: () => ({ behaviors: { entities: {} } }),
    currentMotionSceneSessionId: () => `s003:${observation.sceneVisit}`,
    entityMotionPermanentlyRemoved: () => false,
    abortAutoActivationForHiddenTarget: () => null,
    entityLifecycleGates: () => ({ autoAllowed: true }),
    nativeTouchLaunch: undefined,
    pendingTouchTrigger: { blocksAutoSafePoint: false },
    presentation: { waitPassive: () => assert.fail('unheld continuation should be immediate') },
    waitForAutoTargetContinuation: (await server.ssrLoadModule('/src/motion-runtime-wiring.ts'))
      .waitForAutoTargetContinuation,
    currentWorldSnapshot: () => structuredClone(deps.world),
    player: { pos: { col: 0, row: 0, height: 0 } },
    facing: 'down',
    inputProject: { manifest: saveFixture.manifest() },
    buildCurrentSavePayload: (await server.ssrLoadModule('/src/save/ops.ts'))
      .buildCurrentSavePayload,
  }
  const declarations = sceneDeclarations([
    'captureSceneRuntime',
    'applyWorldToScene',
    'matchesCurrentAutoCursor',
    'battleOwnsScene',
    'battlePresentationOwnsScene',
    'automaticWaitPaused',
    'waitAutomaticDelay',
    'captureCurrentSavePayload',
    'scheduleAutoStep',
    'runAutoStepThroughContinuation',
    'waitForAutoMotionContinuation',
    'savedSceneRuntime',
    'touchOwnsAutoSafePoint',
  ])
  const body = `const {${Object.keys(deps).join(',')}}=deps; let sceneRuntimeStates={}; ${declarations}
    return { applyWorldToScene,captureCurrentSavePayload,runAutoStepThroughContinuation,
      async executeWait(command, context, signal) {
        const STEP_MS=100, stepBeat=undefined, auto=autoActivationBySignal.get(signal);
        ${automaticWaitCommandSource()}
        throw new Error('expected an automatic wait');
      },
      cache(rememberScene=true){${sceneCacheSource()}},load(payload){${sceneLoadSource}},sceneRuntime:()=>sceneRuntimeStates };`
  const actual = new Function('deps', ts.transpile(body, { target: ts.ScriptTarget.ES2022 }))(deps)
  function activate() {
    const controller = new AbortController(),
      activation = { entityId: 'e62', controller }
    autoActivations.set('e62', activation)
    autoActivationBySignal.set(controller.signal, activation)
    return controller
  }

  function release(controller) {
    assert.equal(autoActivations.get('e62')?.controller, controller)
    autoActivationBySignal.delete(controller.signal)
    autoActivations.delete('e62')
  }
  return {
    server,
    ScriptRunnerCore,
    compileBaseScriptFlow,
    saveFixture,
    frames,
    ports,
    errors,
    causes,
    observation,
    nextOrder,
    cursor,
    entity,
    fixed,
    projections,
    activate,
    release,
    deps,
    actual,
  }
}

export function observedLoadCommit(payload, captureCurrentSavePayload, nextOrder) {
  const file = 'packages/reforge/src/main.ts'
  const restoreCommits = []
  const restoreCode = instrumentInnTrace(source(file), file).code
  const restoreAst = ts.createSourceFile(file, restoreCode, ts.ScriptTarget.Latest, true)
  assert.equal(restoreAst.parseDiagnostics.length, 0)
  const restoreCalls = []
  const findRestore = (node) => {
    if (
      ts.isCallExpression(node) &&
      node.expression.getText(restoreAst) === 'globalThis.__innRestoreCommitted'
    )
      restoreCalls.push(node.getText(restoreAst))
    ts.forEachChild(node, findRestore)
  }
  findRestore(restoreAst)
  assert.equal(restoreCalls.length, 1)
  const [restoreCall] = restoreCalls
  new Function('globalThis', 'payload', 'captureCurrentSavePayload', restoreCall)(
    {
      __openingCauseRuntimeLoadId: globalThis.__openingCauseRuntimeLoadId,
      __innRestoreCommitted: (output, inputPayload, loadId) =>
        restoreCommits.push(
          structuredClone({
            payload: output,
            inputPayload,
            loadId,
            order: nextOrder(),
            source: 'commit:restorePayload',
          }),
        ),
    },
    payload,
    captureCurrentSavePayload,
  )
  assert.equal(restoreCommits.length, 1)
  return restoreCommits
}
