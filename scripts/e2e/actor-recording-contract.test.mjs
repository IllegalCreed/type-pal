import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'
import { readOwnEntry } from '../../packages/reforge/src/scene-entity-values.ts'
import { assertActorRecording } from './actor-recording-contract.mjs'
import { evidenceObserverScript } from './evidence-recorder.mjs'
import { installInnObserver } from './inn-observer.mjs'
import { instrumentInnTrace } from './inn-trace-plugin.mjs'
import { installOpeningMatrix } from './opening-matrix-observer.mjs'
import { instrumentOpeningTrace } from './opening-trace-plugin.mjs'
import { createScriptCausalObserver } from './script-causal-observer.mjs'
import { storyRuntime } from './story-runtime-test-fixture.mjs'

test('001/002 actual projection commit captures each real selection immediately, with detached native state and scene identity', async (t) => {
  const server = await storyRuntime(t),
    api = await server.ssrLoadModule('/src/script-world.ts'),
    { emptyWorldScriptState } = await server.ssrLoadModule('/../content/src/author-script-core.ts'),
    file = 'packages/reforge/src/main.ts',
    raw = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'),
    flow = { kind: 'stages', initial: 'a', stages: [{ id: 'a', body: [] }] }
  for (const [instrument, install, read] of [
    [instrumentOpeningTrace, installOpeningMatrix, '__readOpeningMatrix'],
    [instrumentInnTrace, installInnObserver, '__readInnEvidence'],
  ]) {
    const host = {},
      world = { party: [], script: emptyWorldScriptState() },
      entities = ['e3', 'e8', 'e10', 'e11', 'e25'].map((id) => ({
        id,
        pos: { col: 0, row: 0, height: 0 },
        initialPage: 'home',
        pages: [{ id: 'home', trigger: 'a' }, { id: 'away' }],
        behaviors: {
          trigger: { a: { label: 'A', order: 0, flow }, b: { label: 'B', order: 1, flow } },
        },
      })),
      activeScene = { scene: { id: 's001', entities } },
      target = { scene: 's001', entity: 'e10' }
    new Function('globalThis', evidenceObserverScript(install, createScriptCausalObserver))(host)
    const transformed = instrument(raw, file).code,
      ast = ts.createSourceFile(file, transformed, ts.ScriptTarget.Latest, true),
      parts = []
    const visit = (node) => {
      if (ts.isFunctionDeclaration(node) && node.name?.text === '__openingPoint')
        parts.push(node.getText(ast))
      if (ts.isVariableDeclaration(node) && node.name.getText(ast) === 'refreshRuntimeProjection')
        parts.push(`const refreshRuntimeProjection = ${node.initializer.getText(ast)};`)
      ts.forEachChild(node, visit)
    }
    visit(ast)
    assert.equal(parts.filter((text) => text.startsWith('function __openingPoint(')).length, 1)
    assert.equal(
      parts.filter((text) => text.startsWith('const refreshRuntimeProjection =')).length,
      1,
    )
    const sceneRuntimeStates = {}
    const scope = {
      globalThis: host,
      world,
      activeScene,
      player: { pos: { col: 0, row: 0, height: 0 } },
      facing: 'down',
      motion: {
        worldTick: 1,
        gaitPhase: () => undefined,
        explicitAnimation: () => undefined,
        gaitOwner: () => undefined,
        gaitActivationOwner: () => undefined,
        lastMovedWorldTick: () => undefined,
      },
      motionRuntime: { authority: new Map() },
      autoMotionSlots: new Map(),
      scriptMotionSlots: new Map(),
      autoActivationBySignal: new WeakMap(),
      currentMotionSceneSessionId: () => 1,
      host: { getEntityState: () => 2 },
      worldPresentation: { renderedEntityFrame: () => 0, entityFrame: () => 0 },
      entityActions: { frame: () => 0 },
      runner: null,
      dialogBox: { active: false, observe: () => null },
      presentation: { busy: () => false },
      frames: { now: 0 },
      sceneRuntimeStates,
      savedSceneRuntime: readOwnEntry.bind(null, sceneRuntimeStates),
      syncRuntimeScriptScratch() {},
      isLifecycleRuntimeCommand: () => false,
      bumpEntityTriggerRevision() {},
      refreshCurrentCanonicalBindings() {},
      restartAutoRunner() {},
    }
    if (instrument === instrumentInnTrace) {
      const { WorldMotionRuntime } = await server.ssrLoadModule('/src/world-motion-runtime.ts')
      const { WorldScenePresentation } = await server.ssrLoadModule(
        '/src/world-scene-presentation.ts',
      )
      scope.motion = new WorldMotionRuntime(100)
      scope.motionRuntime = scope.motion.coordinator
      scope.autoMotionSlots = scope.motion.coordinator.autoSlots
      scope.scriptMotionSlots = scope.motion.coordinator.scriptSlots
      scope.worldPresentation = new WorldScenePresentation({})
      scope.worldPresentation.setEntityFrame('e10', 1)
      scope.motion.setExplicitAnimation('e10', 2)
    }
    const commit = new Function(
      'scope',
      `with(scope) { ${ts.transpile(parts.join('\n'), { target: ts.ScriptTarget.ES2022 })}; return refreshRuntimeProjection; }`,
    )(scope)
    const signal = new AbortController().signal
    const actorEvents = () =>
      (host[read]().actors ?? host[read]().events).filter(
        (e) => e.kind === 'actor' && e.id === 'e10',
      )
    for (const selection of [
      { kind: 'use', value: 'a' },
      { kind: 'use', value: 'b' },
      { kind: 'inherit' },
    ]) {
      api.selectEntityBehavior(world.script, entities[2], target, 'trigger', selection)
      commit(
        { kind: 'selectEntityBehavior', target, channel: 'trigger', selection },
        undefined,
        signal,
      )
      assert.deepEqual(
        actorEvents().at(-1).state.behavior?.trigger?.selection ?? null,
        selection.kind === 'inherit' ? null : selection,
      )
    }
    const activation = {
      kind: 'use',
      value: { on: 'touch', range: 2 },
    }
    const activate = () => {
      api.setEntityTriggerActivation(world.script, entities[2], target, activation)
      commit(
        { kind: 'setEntityTriggerActivation', target, selection: activation },
        undefined,
        signal,
      )
    }
    activate()
    const page = { kind: 'use', value: 'away' }
    api.selectBaseEntityPage(world.script, entities[2], target, page)
    commit({ kind: 'selectEntityPage', target, selection: page }, undefined, signal)
    const events = actorEvents(),
      last = events.at(-1)
    assert.deepEqual(
      events.map((e) => e.state.behavior?.trigger?.selection ?? null),
      [{ kind: 'use', value: 'a' }, { kind: 'use', value: 'b' }, null, null, null],
    )
    assert.deepEqual(events.at(-2).state.behavior.triggerActivation, activation)
    assert.equal(last.state.behavior.page, 'away')
    assert.equal(last.state.behavior.triggerActivation, undefined)
    assert.equal(last.state.behavior.auto?.selection, undefined)
    assert(
      events.every((e) => e.source === 'commit:refreshRuntimeProjection' && e.sceneVisit === 1),
    )
    assert(events.every((e, i) => i === 0 || e.order > events[i - 1].order))
    assertActorRecording(host[read](), 'reforge')
    assert(
      (host[read]().actors ?? host[read]().events).some(
        (event) => event.kind === 'actor' && event.id === 'e25',
      ),
      'the actual projection commit must retain the bedroom attendant snapshot',
    )
    if (instrument === instrumentInnTrace)
      assert.deepEqual(
        last.state.frameDebug,
        {
          override: 1,
          gait: null,
          gaitOwner: null,
          gaitActivationOwner: null,
          lastMovedWorldTick: null,
          explicit: 2,
          action: 0,
          authority: 'world',
          autoSlot: null,
          scriptSlot: null,
        },
        '002 actual instrumented commit must record independent frame inputs',
      )
    if (instrument === instrumentInnTrace) {
      scope.worldPresentation.clearEntityFrame('e10')
      scope.motion.markGait('e10', 'auto', 17)
      scope.motion.coordinator.setAuthority('e10', { kind: 'script' })
      activate()
      const actual = actorEvents().at(-1).state.frameDebug
      assert.deepEqual(
        [actual.override, actual.gait, actual.gaitOwner, actual.explicit, actual.authority],
        [null, 3, { source: 'auto', epoch: 17 }, null, 'script'],
        '002 records retained automatic inputs even while authority hides their draw',
      )
      assert.equal(last.state.frameDebug.override, 1, 'collector snapshot remains detached')
    }
    const missing = host[read](),
      list = missing.actors ?? missing.events
    delete list.find((e) => e.kind === 'actor' && e.id === 'e10').state.behavior
    assert.throws(() => assertActorRecording(missing, 'reforge'), /missing actor behavior/)
  }
})

test('001 actual Game snapshot preserves equal-visibility state and script changes; state-only overflow fails the producer gate', () => {
  const host = { __e2eGameLeaderSprite: () => 21 }
  new Function(
    'globalThis',
    evidenceObserverScript(installOpeningMatrix, createScriptCausalObserver),
  )(host)
  const gs = {
    wNumScene: 2,
    frameNum: 1,
    party: { x: 0, y: 0, facing: 'down' },
    PlayerRolesRuntime: { rgwSpriteNum: [21] },
    partyMembers: [0],
    partyScriptedFrame: [],
    npcs: [3, 8, 10, 11].map((id) => ({
      id,
      x: 0,
      y: 0,
      facing: 'down',
      sState: 1,
      spriteNum: 21,
      triggerMode: 0,
    })),
  }
  gs.allEventObjects = gs.npcs
  for (const state of [1, 2, 1]) {
    gs.npcs[2].sState = state
    host.__openingMatrixGame(gs, 'commit:applyRawOpcode')
  }
  let trace = host.__readOpeningMatrix(),
    events = trace.actors.filter((e) => e.kind === 'actor' && e.id === 'e10')
  assert.deepEqual(trace.errors, [])
  assert.deepEqual(
    events.map((e) => e.state.state),
    [1, 2, 1],
  )
  assert(events.every((e) => e.state.visible))
  assertActorRecording(trace, 'game')
  // Keep the producer's other fields intact. A different actor may share this
  // sample, but never its commit order.
  const [first, second] = trace.actors.filter(
    (event) => event.kind === 'actor' && event.id !== 'party',
  )
  for (const change of [
    { id: '' },
    { id: undefined },
    { scene: '' },
    { order: -1 },
    { order: first.order },
    { order: Number.MAX_SAFE_INTEGER + 1 },
    { source: {} },
    { sceneVisit: '1' },
    { sceneVisit: 0.5 },
  ]) {
    const actors = trace.actors.with(trace.actors.indexOf(second), { ...second, ...change })
    assert.throws(
      () => assertActorRecording({ ...trace, actors }, 'game'),
      /actor recording identity/u,
      JSON.stringify(change),
    )
  }
  gs.npcs[2].triggerResume = 7
  host.__openingMatrixGame(gs, 'commit:applyRawOpcode')
  assert.equal(
    host
      .__readOpeningMatrix()
      .actors.filter((e) => e.id === 'e10')
      .at(-1).state.resume,
    7,
  )
  delete events[0].state.state
  assert.throws(() => assertActorRecording(trace, 'game'), /missing numeric state/)
  for (let n = 0; n < 2401; n++) {
    gs.npcs[2].sState = (n % 2) + 1
    host.__openingMatrixGame(gs, 'commit:applyRawOpcode')
  }
  trace = host.__readOpeningMatrix()
  assert.throws(() => assertActorRecording(trace, 'game'), /overflow/)
})
