import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'
import { verifyEntityActionTimelines } from './entity-action-contract.mjs'
import { instrumentOpeningTrace } from './opening-trace-plugin.mjs'
import { createScriptCausalObserver } from './script-causal-observer.mjs'
import { tracedReforgeRuntime } from './story-runtime-test-fixture.mjs'

// Bind the real scene callback and save preparation. No recording is
// replayed here: each call owns one observer, player and gameplay clock.
async function pageSession(t) {
  const server = await tracedReforgeRuntime(t)
  const { EntityActionPlayer, resolveSpriteActionBinding } = await server.ssrLoadModule(
    '/src/entity-action-player.ts',
  )
  const { RuntimeFrameSession } = await server.ssrLoadModule('/src/runtime-frame-session.ts')
  const causes = [],
    errors = []
  let order = 0,
    observedScene = 's009'
  createScriptCausalObserver({
    append: (list, event) => {
      const copy = structuredClone({ ...event, order: ++order })
      list.push(copy)
      causes.push(copy)
    },
    context: () => ({ scene: observedScene, sceneVisit: 1, tick: order, poses: {} }),
    snapshotGame() {},
    fail: (e) => errors.push(e),
    scenes: ['s009'],
  })
  globalThis.__openingCauseSnapshot = () =>
    globalThis.__openingCauseWorld({ script: { behaviors: { entities: {} } } })
  const action = {
    label: '合法非均匀循环',
    steps: [
      { frame: 0, durationMs: 100 },
      { frame: 1, durationMs: 180 },
      { frame: 0, durationMs: 20 },
    ],
    loopFrom: 1,
  }
  const definitions = [
    {
      id: 'sprite-test',
      label: '向导',
      asset: 'sprite.test',
      layout: { kind: 'static' },
      poses: { cycle: action, other: action },
    },
  ]
  const binding = { sprite: 'sprite-test', action: 'cycle', loop: true, startAtMs: 40 }
  const player = new EntityActionPlayer(),
    frames = new RuntimeFrameSession(100),
    fixed = new Set()
  const entity = {
      id: 'e203',
      hidden: false,
      initialPage: 'default',
      pages: [{ id: 'default', animation: binding }],
    },
    authority = new Map()
  const file = 'packages/reforge/src/main.ts',
    source = await readFile(new URL(`../../${file}`, import.meta.url), 'utf8')
  const code = instrumentOpeningTrace(source, file).code,
    ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
  assert.equal(ast.parseDiagnostics.length, 0)
  const sources = new Map()
  function register(key, text) {
    assert(!sources.has(key), `duplicate scene action source: ${key}`)
    sources.set(key, text)
  }
  const find = (node) => {
    if (ts.isPropertyAssignment(node) && node.name.getText(ast) === 'advanceEntityActions')
      register('advance', node.initializer.getText(ast))
    if (
      ts.isFunctionDeclaration(node) &&
      ['battleOwnsScene', 'battlePresentationOwnsScene'].includes(node.name?.text)
    )
      register(node.name.text, node.getText(ast))
    if (ts.isFunctionDeclaration(node) && node.name?.text === 'prepareSceneActions')
      register('prepare', node.getText(ast))
    if (
      ts.isExpressionStatement(node) &&
      node.expression.getText(ast) === 'sceneRuntimeStates = structuredClone(payload.sceneRuntime)'
    ) {
      const statements = node.parent.statements,
        index = statements.indexOf(node)
      register(
        'load',
        statements
          .slice(index, index + 2)
          .map((e) => e.getText(ast))
          .join('\n'),
      )
    }
    ts.forEachChild(node, find)
  }
  find(ast)
  assert.deepEqual([...sources.keys()].sort(), [
    'advance',
    'battleOwnsScene',
    'battlePresentationOwnsScene',
    'load',
    'prepare',
  ])
  const sceneEntrySession = { active: null }
  const sourceExit = { owner: undefined }
  const deps = {
    entityActions: player,
    battleHost: { active: null },
    battle: { hostileBusy: false, worldBattleEntry: undefined },
    activeScene: { scene: { id: 's009', entities: [entity] } },
    sceneEntrySession,
    sourceExit,
    autoRunnersPendingForEntry: true,
    entityLifecycleGates: (e) => ({ visible: !e.hidden }),
    worldPresentation: { hasEntityFrame: (id) => fixed.has(id) },
    motion: { hasGait: () => false, hasExplicitAnimation: () => false },
    authority,
    scriptMotionSlots: new Map(),
    project: { assetResolver: {} },
    spriteCache: { get: () => ({ frames: [{}, {}] }) },
    resolveSpriteActionBinding,
  }
  const advance = new Function(
    'deps',
    ts.transpile(
      `const {${Object.keys(deps)}}=deps
       return (dt)=>{
         const sourceExitFadeOwner=sourceExit.owner
         const {hostileBusy,worldBattleEntry}=battle
         ${sources.get('battleOwnsScene')}
         ${sources.get('battlePresentationOwnsScene')}
         const advance=${sources.get('advance')}
         return advance(dt)
       }`,
      {
        target: ts.ScriptTarget.ES2022,
      },
    ),
  )(deps)
  const restoreNative = new Function(
    'deps',
    ts.transpile(
      `const {${Object.keys(deps).join(',')}}=deps; let sceneRuntimeStates={};${sources.get('prepare')};return {prepareSceneActions,load(payload){${sources.get('load')}},cached:()=>sceneRuntimeStates};`,
      { target: ts.ScriptTarget.ES2022 },
    ),
  )(deps)
  const scenes = { s009: deps.activeScene.scene }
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
    advanceEntityActions: advance,
    clearWorldTicks() {},
    presentBattle: () => false,
    routeInput() {},
    presentWorld: () => player.frame('e203'),
  }
  player.replaceScene([{ entity: 'e203', binding, action }])
  return {
    causes,
    errors,
    player,
    frames,
    ports,
    fixed,
    sceneEntrySession,
    sourceExit,
    scenes,
    definitions,
    binding,
    battle: deps.battle,
    restoreNative,
    setScene: (scene) => {
      observedScene = scene
    },
    draw: () => ({ scene: observedScene, sceneVisit: 1, order: order + 0.5 }),
  }
}

test('scene ownership pauses the page action before the battle host becomes active', async (t) => {
  const { battle, player, frames, ports, causes, errors, definitions, scenes } =
    await pageSession(t)
  await frames.tick(1000, ports)
  battle.hostileBusy = true
  await frames.tick(1020, ports)
  battle.hostileBusy = false
  battle.worldBattleEntry = {}
  await frames.tick(1040, ports)
  assert.equal(player.capture()[0].base.elapsedInStepMs, 0)
  battle.worldBattleEntry = undefined
  await frames.tick(1060, ports)
  assert.equal(player.capture()[0].base.elapsedInStepMs, 20)
  assert.deepEqual(errors, [])
  assert.deepEqual(
    causes.filter((e) => e.phase === 'action-gate').map((e) => [e.inputs.battle, e.paused]),
    [
      [true, true],
      [true, true],
      [false, false],
    ],
  )
  verifyEntityActionTimelines({ causes }, definitions, scenes)
})

test('a clock starting at zero still spends the next frame on the active page', async (t) => {
  const { player, frames, ports, causes, errors, definitions, scenes } = await pageSession(t)
  await frames.tick(0, ports)
  await frames.tick(60, ports)
  assert.equal(player.capture()[0].base.elapsedInStepMs, 60)
  assert.deepEqual(errors, [])
  verifyEntityActionTimelines({ causes }, definitions, scenes)
})

test('the recorded page action preserves declaration, pause, clock and restored phase', async (t) => {
  const {
    causes,
    errors,
    player,
    frames,
    ports,
    fixed,
    sceneEntrySession,
    sourceExit,
    scenes,
    definitions,
    binding,
    restoreNative,
    setScene,
    draw,
  } = await pageSession(t)
  await frames.tick(1000, ports)
  await frames.tick(1060, ports)
  assert.equal(player.frame('e203'), 0)
  const runner = {},
    signal = new AbortController().signal,
    effect = {},
    self = { scene: 's009', entity: 'e203' }
  globalThis.__openingCauseRun(runner, signal, { self, timing: 'interactive', stage: 'initial' })
  globalThis.__openingCauseStep(runner, {
    self,
    timing: 'interactive',
    path: ['initial', 0],
    command: {
      kind: 'leaf',
      command: {
        kind: 'loadScene',
        scene: 's010',
        transition: { kind: 'source', outMs: 20, inMs: 100, color: 'black' },
      },
    },
  })
  sourceExit.owner = effect
  globalThis.__openingCausePresentationStart({}, effect, signal, {
    kind: 'fade',
    from: 0,
    to: 1,
    start: frames.now,
    ms: 20,
  })
  await frames.tick(1080, ports)
  assert.equal(player.capture()[0].base.elapsedInStepMs, 60)
  globalThis.__openingCausePresentationEnd(effect, { value: 1, error: null })
  sourceExit.owner = undefined
  globalThis.__openingCauseLeafCompleted(runner)
  globalThis.__openingCauseEnded(runner, { aborted: false })
  sceneEntrySession.active = { targetSceneId: 's009' }
  await frames.tick(1100, ports)
  assert.equal(player.capture()[0].base.elapsedInStepMs, 60)
  sceneEntrySession.active = null
  fixed.add('e203')
  await frames.tick(1140, ports)
  assert.equal(player.capture()[0].base.elapsedInStepMs, 60)
  fixed.clear()
  await frames.tick(1240, ports)
  assert.equal(player.frame('e203'), 1)
  await frames.tick(1340, ports)
  assert.equal(player.capture()[0].base.stepIndex, 1)
  assert.equal(player.capture()[0].base.elapsedInStepMs, 0)
  const input = [
    {
      entity: 'e203',
      base: {
        binding,
        source: 'automatic',
        awaited: false,
        stepIndex: 0,
        elapsedInStepMs: 60,
        finished: false,
        pendingLoopStartAtMs: 40,
      },
    },
  ]
  const inputPayload = {
    sceneRuntime: { s009: { entities: {}, automatic: {}, chaseClaims: [], actions: input } },
  }
  setScene('s000')
  const commitRestore = restoreNative.prepareSceneActions(
    scenes.s009,
    new Map([['e203', definitions[0]]]),
    inputPayload.sceneRuntime.s009,
  )
  restoreNative.load(inputPayload)
  setScene('s009')
  commitRestore()
  await frames.tick(1440, ports)
  assert.equal(player.capture()[0].base.elapsedInStepMs, 100)
  // A subsequent first visit consumes the clone installed by the earlier load,
  // not the payload object used by preflight preparation.
  const cached = restoreNative.cached().s009
  assert.notEqual(cached, inputPayload.sceneRuntime.s009)
  restoreNative.prepareSceneActions(scenes.s009, new Map([['e203', definitions[0]]]), cached)()
  await frames.tick(1540, ports)
  assert.equal(player.capture()[0].base.elapsedInStepMs, 100)
  // Exercise fractional clock inputs after a clamped frame. Subtracting the
  // accumulated gameplayNow is not the inverse of its IEEE-754 addition.
  await frames.tick(8225.8, ports)
  await frames.tick(8242.5, ports)
  assert.deepEqual(errors, [])
  const restoreCommits = [
    { loadId: globalThis.__openingCauseRuntimeLoadId(inputPayload), inputPayload },
  ]
  const trace = {
    causes,
    restoreCommits,
    worldRenders: [draw()],
  }
  const proof = verifyEntityActionTimelines(trace, definitions, scenes)
  assert.equal(proof.tracks.size, 3)
  const cut = causes.findIndex((row) => row.phase === 'clock' && row.clock.frameId === 2)
  assert(cut > 0)
  const history = causes.slice(0, cut).map((row, index) => ({
    ...row,
    order: index - cut,
    sceneVisit: 9,
  }))
  const firstEnd = causes.slice(cut).find((row) => row.phase === 'action-frame-end')
  const firstDraw = { scene: 's009', sceneVisit: 1, order: firstEnd.order + 0.5 }
  const continuous = {
    ...trace,
    runtimeHistory: history,
    causes: causes.slice(cut),
    worldRenders: [firstDraw, ...trace.worldRenders],
  }
  const inherited = verifyEntityActionTimelines(continuous, definitions, scenes)
  assert.equal(inherited.frames[0].frames.e203, 0)
  assert(
    inherited.outputs.some((row) => row.entity === 'e203' && row.state?.elapsedInStepMs === 60),
  )
  assert.deepEqual(
    inherited.outputs,
    proof.outputs.filter((row) => row.order >= causes[cut].order),
  )
  assert.throws(
    () =>
      verifyEntityActionTimelines(
        { ...continuous, runtimeHistory: history.filter((row) => row.phase !== 'action-track') },
        definitions,
        scenes,
      ),
    /installed base lacks actual creation/,
  )
  assert.throws(
    () =>
      verifyEntityActionTimelines(
        { ...continuous, worldRenders: [{ ...firstDraw, sceneVisit: 9 }] },
        definitions,
        scenes,
      ),
    /rendered scene missing page-action installation evidence/,
  )
  const withoutSourceFade = causes.filter((event) => event.phase !== 'presentation-start')
  assert.throws(
    () => verifyEntityActionTimelines({ ...trace, causes: withoutSourceFade }, definitions, scenes),
    /page action pause has no same-visit native source fade/,
  )
  for (const [name, corrupt, reason] of [
    [
      'game clock drift',
      (events) => {
        events.filter((e) => e.phase === 'clock').at(-1).now += 0.001
      },
      /gameplay clock differs/,
    ],
    [
      'wrong frame delta',
      (events) => {
        events.filter((e) => e.phase === 'action-frame-start').at(-1).dtMs += 0.001
      },
      /frame input does not match gameplay dt/,
    ],
    [
      'wrong step time',
      (events) => {
        events.find((e) => e.phase === 'action-advance-end').state.elapsedInStepMs++
      },
      /phase does not follow exact elapsed time/,
    ],
    [
      'ignored fixed frame',
      (events) => {
        events.find((e) => e.phase === 'action-gate' && e.inputs.fixed).paused = false
      },
      /pause differs/,
    ],
    [
      'missing entry hold',
      (events) => {
        delete events.find((e) => e.phase === 'action-gate' && e.inputs.entryHeld).inputs.entryHeld
      },
      /pause differs/,
    ],
    [
      'missing advance end',
      (events) => {
        const at = events.findIndex((e) => e.phase === 'action-advance-end')
        events.splice(at, 1)
      },
      /installed phase differs/,
    ],
    [
      'restored phase drift',
      (events) => {
        events.find((e) => e.phase === 'action-track' && e.origin.kind === 'restored').state
          .elapsedInStepMs++
      },
      /restore changed input phase/,
    ],
    [
      'missing frame',
      (events) => {
        for (let i = events.length - 1; i >= 0; i--)
          if (events[i].phase.startsWith('action-') && events[i].clock?.frameId === 2)
            events.splice(i, 1)
      },
      /lost entire gameplay frame/,
    ],
    [
      'unknown selected track',
      (events) => {
        events.find((e) => e.phase === 'action-selected' && e.trackId).trackId = 999
      },
      /selected before observed origin/,
    ],
    [
      'the preflight install borrows the equal cached clone',
      (events) => {
        const [input, cached] = events.filter(
          (e) => e.phase === 'action-installed' && e.reason === 'restored',
        )
        assert.notEqual(input.preparation.snapshotId, cached.preparation.snapshotId)
        assert.deepEqual(input.installed[0].base.state, cached.installed[0].base.state)
        input.preparation = cached.preparation
      },
      /installation does not match prepared track/,
    ],
    [
      'missing snapshot identities agree only by absence',
      (events) => {
        const initial = events.find((e) => e.phase === 'action-preparing')
        const savedId = initial.snapshotId
        assert(Number.isSafeInteger(savedId))
        for (const row of events) {
          if (row.phase === 'runtime-loaded' && row.inputSnapshotId === savedId)
            delete row.inputSnapshotId
          if (row.phase === 'action-track' && row.origin.preparation?.snapshotId === savedId)
            delete row.origin.preparation.snapshotId
          if (row.phase === 'action-installed' && row.preparation?.snapshotId === savedId)
            delete row.preparation.snapshotId
        }
        delete initial.snapshotId
      },
      /action restoration has no actual preparation identity/,
    ],
    [
      'completion for another entity',
      (events) => {
        events.find((e) => e.phase === 'action-advance-end').entity = 'e204'
      },
      /completion changed entity/,
    ],
    [
      'gate moved together with the advance',
      (events) => {
        const gate = events.find((e) => e.phase === 'action-gate' && !e.paused)
        gate.inputs.entity = 'e204'
        for (const row of events.filter(
          (e) =>
            e.clock?.frameId === gate.clock.frameId &&
            ['action-gate', 'action-advance-start', 'action-advance-end'].includes(e.phase),
        ))
          row.entity = 'e204'
      },
      /gate does not belong to installed entity/,
    ],
    [
      'base selected as override',
      (events) => {
        events.find((e) => e.phase === 'action-selected' && e.trackId).slot = 'override'
      },
      /selected slot differs/,
    ],
    [
      'another player completes the frame',
      (events) => {
        events.find((e) => e.phase === 'action-frame-end').playerId++
      },
      /frame changed player/,
    ],
    [
      'unbound frame player',
      (events) => {
        for (const e of events.filter(
          (e) => e.phase === 'action-frame-start' || e.phase === 'action-frame-end',
        ))
          e.playerId++
      },
      /frame lacks installed player/,
    ],
  ]) {
    await t.test(name, () => {
      const events = structuredClone(causes)
      corrupt(events)
      assert.throws(
        () => verifyEntityActionTimelines({ ...trace, causes: events }, definitions, scenes),
        reason,
      )
    })
  }
  assert.throws(
    () =>
      verifyEntityActionTimelines(
        { ...trace, causes: causes.filter((e) => !e.phase.startsWith('action-')) },
        definitions,
        scenes,
      ),
    /missing page-action installation/,
  )
  await t.test('a cached relocation may clear gait only for its target after the load', () => {
    const changed = structuredClone(trace)
    // Use the real load and cached re-entry snapshots. setEntityPos clears a
    // cached gait in refreshRuntimeProjection; the page track remains intact.
    const loaded = changed.causes.find((e) => e.phase === 'runtime-loaded')
    const revisit = changed.causes.find(
      (e) => e.phase === 'action-preparing' && e.snapshotId === loaded.snapshotId,
    )
    assert(loaded.order < revisit.order)
    const saved = changed.restoreCommits[0].inputPayload.sceneRuntime.s009
    const gait = { phase: 2, source: 'script' }
    for (const snapshot of [
      saved,
      loaded.input,
      loaded.saved,
      changed.causes.find((e) => e.phase === 'action-preparing').saved,
    ]) {
      snapshot.entities.e203 = { motion: { gait } }
    }
    revisit.saved.entities.e203 = { motion: {} }
    const target = { scene: 's009', entity: 'e203' }
    const command = { kind: 'setEntityPos', target, pos: { col: 1, row: 2, height: 0 } }
    const move = {
      engine: 'reforge',
      phase: 'command',
      order: revisit.order - 0.5,
      scene: 's000',
      occurrence: { timing: 'interactive', command: { kind: 'leaf', command } },
    }
    changed.causes.splice(changed.causes.indexOf(revisit), 0, move)
    const check = () => verifyEntityActionTimelines(changed, definitions, scenes)
    assert.deepEqual(check().outputs, proof.outputs)
    target.entity = 'e204'
    assert.throws(check, /action preparation changed unowned entity e203/)
    target.entity = 'e203'
    changed.causes.splice(changed.causes.indexOf(move), 1)
    move.order = loaded.order - 0.5
    changed.causes.splice(changed.causes.indexOf(loaded), 0, move)
    assert.throws(check, /without a scene mutation/)
  })
  const wrongBinding = structuredClone(trace)
  const rebind = (value) => {
    if (!value || typeof value !== 'object') return
    if (value.sprite === 'sprite-test' && value.action === 'cycle') value.action = 'other'
    for (const item of Object.values(value)) rebind(item)
  }
  rebind(wrongBinding)
  assert.throws(
    () => verifyEntityActionTimelines(wrongBinding, definitions, scenes),
    /entity page action binding differs/,
  )
  const future = structuredClone(trace)
  const restored = future.causes.find(
    (e) => e.phase === 'action-track' && e.origin.kind === 'restored',
  )
  future.restoreCommits = []
  future.causes.push({
    engine: 'reforge',
    phase: 'runtime-captured',
    order: draw().order + 100,
    snapshotId: restored.origin.preparation.snapshotId,
    saved: inputPayload.sceneRuntime.s009,
  })
  assert.throws(
    () => verifyEntityActionTimelines(future, definitions, scenes),
    /earlier capture or identity-bound load/,
  )
  const wrongOwner = structuredClone(trace)
  const reown = (value) => {
    if (!value || typeof value !== 'object') return
    if (value.source === 'automatic') value.source = 'script'
    for (const item of Object.values(value)) reown(item)
  }
  reown(wrongOwner)
  assert.throws(
    () => verifyEntityActionTimelines(wrongOwner, definitions, scenes),
    /page base must use automatic/,
  )
  player.clearScene()
  await frames.tick(8260, ports)
  assert.deepEqual(errors, [])
  assert.throws(
    () =>
      verifyEntityActionTimelines(
        {
          causes,
          restoreCommits,
          worldRenders: [...trace.worldRenders, draw()],
        },
        definitions,
        scenes,
      ),
    /world draw lost canonical page actions/,
  )
})

test('fractional elapsed time survives a frozen frame without subtracting accumulated gameplay times', async (t) => {
  const { frames, ports, causes, errors, definitions, scenes } = await pageSession(t)
  await frames.tick(8175.7, ports)
  await frames.tick(8225.8, { ...ports, gameplayFrozen: () => true })
  await frames.tick(8242.5, ports)
  assert.deepEqual(errors, [])
  const fractional = { causes }
  verifyEntityActionTimelines(fractional, definitions, scenes)
  const fractionalClocks = fractional.causes.filter((event) => event.phase === 'clock'),
    inverseDt = fractionalClocks[2].now - fractionalClocks[1].now,
    corruptedClock = structuredClone(fractional),
    lastActionFrame = corruptedClock.causes
      .filter((event) => event.phase === 'action-frame-start')
      .at(-1)
  assert.notEqual(
    inverseDt,
    lastActionFrame.dtMs,
    'native example must expose non-invertible clock addition',
  )
  lastActionFrame.dtMs = inverseDt
  assert.throws(
    () => verifyEntityActionTimelines(corruptedClock, definitions, scenes),
    /gameplay dt/,
  )
})
