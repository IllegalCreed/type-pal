import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { tsImport } from 'tsx/esm/api'
import ts from 'typescript'
import { assertInnRestoreCommitted } from './inn-contract.mjs'
import { innCausalObserverScript } from './inn-observer.mjs'
import { INN_TRACE_TARGETS, instrumentInnTrace } from './inn-trace-plugin.mjs'
import { openingSaveView } from './reforge-opening-policy.mjs'

function observer() {
  const host = {}
  new Function('globalThis', 'performance', innCausalObserverScript())(host, { now: () => 1 })
  return host
}
test('actual player-input write is distinct from passive yield and mounted derivation', () => {
  const file = 'packages/reforge/src/main.ts'
  const result = instrumentInnTrace(
    readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'),
    file,
  )
  const ast = ts.createSourceFile(file, result.code, ts.ScriptTarget.Latest, true)
  const blocks = new Map()
  const walk = (node) => {
    if (
      ts.isExpressionStatement(node) &&
      ts.isBinaryExpression(node.expression) &&
      node.expression.left.getText(ast) === 'player.pos'
    ) {
      blocks.set(node.expression.right.getText(ast).replace(/\s/g, ''), node.parent.getText(ast))
    }
    ts.forEachChild(node, walk)
  }
  walk(ast)
  assert.equal(result.anchors.actualPlayerInput, 1)
  const input = new Function(
    'player',
    'playerOutcome',
    '__openingPoint',
    blocks.get('{...playerOutcome.to}'),
  )
  for (const [kind, label] of [
    ['moved', 'input'],
    ['passive-yield', 'passive-yield'],
  ]) {
    const seen = [],
      player = { pos: { col: 10, row: 10, height: 0 } }
    input(player, { kind, to: { col: 11, row: 10, height: 0 } }, (source) => seen.push(source))
    assert.deepEqual(player.pos, { col: 11, row: 10, height: 0 })
    assert.deepEqual(seen, [`before:player.${label}`, `commit:player.${label}`])
  }
  const seen = [],
    player = { pos: { col: 10, row: 10, height: 0 } }
  new Function('player', 'pos', '__openingPoint', blocks.get('pos'))(
    player,
    { col: 10, row: 9.75, height: 0 },
    (source) => seen.push(source),
  )
  assert.deepEqual(player.pos, { col: 10, row: 9.75, height: 0 })
  assert.deepEqual(seen, ['before:player.pos', 'commit:player.pos'])
})
test('002 transforms each real target into parseable code with dedicated input, save and render hooks', () => {
  for (const file of INN_TRACE_TARGETS) {
    const code = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'),
      result = instrumentInnTrace(code, file)
    const syntax = ts.createSourceFile(file, result.code, ts.ScriptTarget.Latest, true)
    assert.deepEqual(syntax.parseDiagnostics, [], file)
    if (file.endsWith('/scene-system.ts'))
      assert.deepEqual(result.anchors, { tickSceneInput: 1, pushPartyAwayFromBlockingNpcs: 1 })
    if (file.endsWith('/script-world.ts'))
      assert.match(result.code, /globalThis\.__innReadSaveBarrier =/)
    if (file.endsWith('/present.ts')) assert.match(result.code, /globalThis\.__innGameRendered/)
    if (file.endsWith('/dialog-box.ts')) assert.match(result.code, /globalThis\.__innRendered/)
  }
  const file = 'packages/game/src/core/scene-system.ts',
    code = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
  assert.throws(
    () =>
      instrumentInnTrace(code.replace('function tickSceneInput(', 'function changedInput('), file),
    /anchor changed/,
  )
  const barrierFile = 'packages/reforge/src/script-world.ts',
    barrierCode = readFileSync(new URL(`../../${barrierFile}`, import.meta.url), 'utf8')
  assert.throws(
    () =>
      instrumentInnTrace(
        barrierCode.replace('requestSaveBarrier():', 'renamedBarrier():'),
        barrierFile,
      ),
    /anchor changed/,
  )
  assert.throws(
    () => instrumentInnTrace('', 'other/script-world.ts'),
    /unexpected inn trace source/,
  )
})

test('restore observation is uniquely after the synchronous real commit and before auto resumption', () => {
  const file = 'packages/reforge/src/main.ts',
    raw = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'),
    result = instrumentInnTrace(raw, file)
  assert.equal(result.anchors.restorePayloadCommitted, 1)
  assert.equal(
    result.code.match(
      /__innRestoreCommitted\?\.\(captureCurrentSavePayload\(\),payload,globalThis\.__openingCauseRuntimeLoadId\?\.\(payload\)\)/g,
    )?.length,
    1,
  )
  const before = '    replaceWorld(candidate)'
  const retirement = '    stopAutoRunners(false)\n    abortScript()'
  const resume = '    startAutoRunners()\n    return true'
  assert(raw.includes(retirement) && raw.includes(resume), 'fixture must match the actual restore')
  for (const changed of [
    raw.replace(resume, '    return true'),
    raw.replace(resume, '    startAutoRunners()\n    startAutoRunners()\n    return true'),
    raw.replace(before, `    startAutoRunners()\n${before}`).replace(resume, '    return true'),
    raw.replace(before, '    commitSceneSwitch(plan, world, false)\n    replaceWorld(candidate)'),
    raw.replace(before, `${before}\n    await Promise.resolve()`),
    raw.replace(retirement, '    abortScript()\n    stopAutoRunners(false)'),
  ])
    assert.throws(() => instrumentInnTrace(changed, file), /restore commit anchor/)
})

const restorePayloadFixture = () => ({
  sceneRuntime: {},
  version: 12,
  contentVersion: 23,
  projectId: 'pal',
  position: { sceneId: 's003', pos: { col: 126, row: 45, height: 0 }, facing: 'down' },
  world: {
    money: 500,
    party: [{ id: 'li-xiaoyao' }],
    script: {
      behaviors: {
        entities: {
          s003: {
            e62: {
              auto: { cursor: { behavior: 'default', at: { kind: 'stage', stage: 'legacy-003' } } },
            },
            e59: { auto: { cursor: { behavior: 'legacy-003', at: { kind: 'completed' } } } },
          },
        },
      },
    },
  },
})

test('restore oracle keeps every cursor, reward and completed field; late normal advance is separate', () => {
  const payload = restorePayloadFixture(),
    expected = openingSaveView(payload),
    h = observer()
  h.__innRestoreCommitted(payload)
  const late = structuredClone(payload)
  late.world.script.behaviors.entities.s003.e62.auto.cursor.at.stage = 'initial'
  assert.notDeepEqual(openingSaveView(late), expected)
  assert.deepEqual(assertInnRestoreCommitted(h.__readInnEvidence(), expected), expected)
  for (const mutate of [
    (value) => {
      delete value.world.script.behaviors.entities.s003.e62.auto.cursor
    },
    (value) => {
      value.world.money = 499
    },
    (value) => {
      value.world.script.behaviors.entities.s003.e59.auto.cursor.at = {
        kind: 'stage',
        stage: 'initial',
      }
    },
  ]) {
    const bad = restorePayloadFixture(),
      host = observer()
    mutate(bad)
    host.__innRestoreCommitted(bad)
    assert.throws(
      () => assertInnRestoreCommitted(host.__readInnEvidence(), expected),
      /restored committed persistent world differs/,
    )
  }
  for (const [mutate, reason] of [
    [
      (trace) => {
        trace.restoreCommits = []
      },
      /one actual restore commit/,
    ],
    [
      (trace) => {
        trace.restoreCommits.push(trace.restoreCommits[0])
      },
      /one actual restore commit/,
    ],
    [
      (trace) => {
        trace.overflow = true
      },
      /collector overflow/,
    ],
    [
      (trace) => {
        trace.errors.push('lost commit')
      },
      /observer error/,
    ],
    [
      (trace) => {
        trace.restoreCommits[0].atMs = null
      },
      /restore commit clock/,
    ],
    [
      (trace) => {
        trace.restoreCommits[0].source = 'input:payload'
      },
      { actual: 'input:payload', expected: 'commit:restorePayload' },
    ],
  ]) {
    const trace = h.__readInnEvidence()
    mutate(trace)
    assert.throws(() => assertInnRestoreCommitted(trace, expected), reason)
  }
})

function actualFunction(code, name) {
  const ast = ts.createSourceFile('real.ts', code, ts.ScriptTarget.Latest, true)
  const declarations = []
  const walk = (node) => {
    if (ts.isFunctionDeclaration(node) && node.name?.text === name) declarations.push(node)
    ts.forEachChild(node, walk)
  }
  walk(ast)
  assert.equal(declarations.length, 1)
  return ts.transpile(declarations[0].getText(ast).replace(/^export /, ''), {
    target: ts.ScriptTarget.ES2022,
  })
}

test('inn door observation reads persistent page base frames without hiding transient override priority', () => {
  const file = 'packages/reforge/src/main.ts',
    raw = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'),
    transformed = instrumentInnTrace(raw, file).code,
    entities = ['e54', 'e55', 'e56', 'e59', 'e60', 'e61', 'e73', 'e74'].map((id) => ({
      id,
      pos: { col: 133, row: 44, height: 0 },
      facing: 'down',
      sprite: 'sprite-54',
    })),
    activeScene = { scene: { id: 's003', entities } },
    before = structuredClone(activeScene)
  for (const [override, action, expected] of [
    [undefined, 1, 1],
    [0, 1, 0],
    [1, undefined, 1],
    [undefined, undefined, 0],
  ]) {
    const samples = [],
      errors = [],
      scope = {
        globalThis: {
          __innPoint: (source, value) => samples.push({ source, value }),
          __innError: (error) => errors.push(error),
        },
        activeScene,
        player: { pos: { col: 126, row: 45, height: 0 } },
        facing: 'down',
        host: { getEntityState: () => 1 },
        worldPresentation: { entityFrame: () => override, renderedEntityFrame: () => undefined },
        motion: {
          gaitPhase: () => undefined,
          explicitAnimation: () => undefined,
          gaitOwner: () => undefined,
          gaitActivationOwner: () => undefined,
          lastMovedWorldTick: () => undefined,
        },
        motionRuntime: { authority: new Map() },
        autoMotionSlots: new Map(),
        scriptMotionSlots: new Map(),
        entityActions: { frame: () => action },
        world: { money: 500, party: [], script: {} },
        runner: null,
        dialogBox: { active: false },
        presentation: { busy: () => false },
      },
      point = new Function(
        ...Object.keys(scope),
        `${actualFunction(transformed, '__openingPoint')}\nreturn __openingPoint;`,
      )(...Object.values(scope))
    point('actual door projection')
    assert.deepEqual(errors, [])
    assert.equal(samples.length, 1)
    for (const id of ['e73', 'e74']) assert.equal(samples[0].value.actors[id].frame, expected)
    assert.deepEqual(activeScene, before)
  }
})

test('actual transformed restore reads committed World before real auto call, not its input or late state', async () => {
  const file = 'packages/reforge/src/main.ts',
    raw = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'),
    transformed = instrumentInnTrace(raw, file).code,
    builder = readFileSync(
      new URL('../../packages/reforge/src/save/ops.ts', import.meta.url),
      'utf8',
    ),
    world = { money: 0 },
    canonicalScript = { vars: {} },
    activeScene = { scene: { id: 's000', entities: [] }, entitySpriteDefs: new Map() },
    player = { pos: { col: 0, row: 0, height: 0 } },
    h = observer(),
    calls = [],
    payload = restorePayloadFixture()
  const { ScreenShakePresentation } = await tsImport(
    '../../packages/reforge/src/screen-shake-presentation.ts',
    import.meta.url,
  )
  const scope = {
    screenShake: new ScreenShakePresentation(),
    scriptWorkIO: new Function(
      'executions',
      `${actualFunction(readFileSync(new URL('../../packages/reforge/src/script-work-queue.ts', import.meta.url), 'utf8'), 'scriptWorkIO')}\nreturn scriptWorkIO;`,
    )(new WeakMap()),
    sceneRuntimeStates: {},
    autoActivations: new Map(),
    automaticWaits: new Map(),
    automaticActions: new Map(),
    restoredWaits: new Map(),
    frames: { now: 0 },
    globalThis: h,
    world,
    canonicalScript,
    activeScene,
    player,
    facing: 'down',
    inputProject: { manifest: { id: 'pal' } },
    SAVE_VERSION: 12,
    CONTENT_VERSION: 23,
    pendingChaseTerminal: new Map(),
    hasLivePendingChaseTerminal: () => false,
    assertRunnerActive: () => {},
    payloadBelongsToProject: () => true,
    clearRestoredWorldActorConditions: () => {},
    prepareSceneSwitch: async () => ({ def: {} }),
    prepareSceneActions: () => undefined,
    entityActions: { capture: () => [] },
    loadIntent: { assertCurrent: () => {} },
    assertSceneSwitchPlanCurrent: () => {},
    resolveRestoredMusic: () => ({ action: 'stop' }),
    abortScript: () => calls.push('abort'),
    stopAutoRunners: () => calls.push('stop'),
    replaceWorld: (value) => {
      for (const key of Object.keys(world)) delete world[key]
      Object.assign(world, structuredClone(value))
      Object.assign(canonicalScript, world.script)
      world.script = canonicalScript
      // A deliberately wrong production commit must remain observable rather than be replaced by p.
      world.money = 499
      calls.push('world')
    },
    commitSceneSwitch: () => {
      delete canonicalScript.vars['sys:partyLayer']
      activeScene.scene.id = 's003'
      player.pos = structuredClone(payload.position.pos)
      calls.push('scene')
    },
    syncRuntimeScriptScratch: () => {},
    refreshCurrentCanonicalBindings: () => {},
    syncAmbience: () => {},
    applyWorldToScene: () => calls.push('projection'),
    bgm: { stop: () => {}, play: () => {} },
    startAutoRunners: () => {
      calls.push('auto')
      world.money = 500
      world.script.behaviors.entities.s003.e62.auto.cursor.at.stage = 'initial'
    },
  }
  const restore = new Function(
    ...Object.keys(scope),
    `${actualFunction(transformed, 'restorePayload')}
     ${actualFunction(raw, 'captureCurrentSavePayload')}
     ${actualFunction(raw, 'captureSceneRuntime')}
     ${actualFunction(builder, 'buildCurrentSavePayload')}
     const currentWorldSnapshot = () => structuredClone(world);
     return restorePayload;`,
  )(...Object.values(scope))
  assert.equal(await restore(payload, 1, 'fixture actual restore'), true)
  assert.deepEqual(calls, ['stop', 'abort', 'world', 'scene', 'projection', 'auto'])
  const commit = h.__readInnEvidence().restoreCommits[0].payload
  assert.equal(commit.world.money, 499)
  assert.equal(commit.world.script.behaviors.entities.s003.e62.auto.cursor.at.stage, 'legacy-003')
  assert.deepEqual(commit.position, payload.position)
  assert.equal(world.money, 500)
  assert.equal(world.script.behaviors.entities.s003.e62.auto.cursor.at.stage, 'initial')
  assert.equal(payload.world.money, 500)
  assert.equal(payload.world.script.behaviors.entities.s003.e62.auto.cursor.at.stage, 'legacy-003')
  assert.throws(
    () => assertInnRestoreCommitted(h.__readInnEvidence(), openingSaveView(payload)),
    /restored committed persistent world differs/,
  )
})
test('Game blocker-push instrumentation preserves actual return, world writes and thrown identity', () => {
  const file = 'packages/game/src/core/scene-system.ts',
    raw = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'),
    transformed = instrumentInnTrace(raw, file).code
  const compile = (code, host, walkable) =>
    new Function(
      'globalThis',
      'isWalkable',
      'FACING_TO_DIR_NUM',
      'dirNumDelta',
      'PARTYOFFSET_X',
      'PARTYOFFSET_Y',
      `${actualFunction(code, 'pushPartyAwayFromBlockingNpcs')}\nreturn pushPartyAwayFromBlockingNpcs;`,
    )(host, walkable, { up: 2 }, () => ({ dx: 16, dy: 8 }), 160, 112)
  const gs = {
      party: { x: 400, y: 500 },
      npcs: [{ id: 59, spriteNum: 207, x: 400, y: 500, sState: 2, facing: 'up' }],
    },
    plain = structuredClone(gs),
    samples = []
  const host = {
    __innGame: (s, source) => samples.push({ source, position: [s.party.x, s.party.y] }),
  }
  assert.equal(
    compile(transformed, host, () => true)(gs, {}),
    compile(raw, {}, () => true)(plain, {}),
  )
  assert.deepEqual(gs, plain)
  assert.deepEqual(
    samples.map((s) => s.source),
    ['before:pushPartyAwayFromBlockingNpcs', 'commit:pushPartyAwayFromBlockingNpcs'],
  )
  assert.deepEqual(
    samples.map((s) => s.position),
    [
      [400, 500],
      [416, 508],
    ],
  )
  const error = new Error('actual tile reader')
  assert.throws(
    () =>
      compile(transformed, host, () => {
        throw error
      })({ ...structuredClone(plain), party: { x: 400, y: 500 } }, {}),
    (e) => e === error,
  )
})
