import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'
import { sha256 } from './browser-journey.mjs'
import { installCommittedRoutePlayback } from './committed-route.mjs'
import {
  assertErrandCollector,
  assertErrandRestored,
  assertErrandSaved,
  errandTraceArtifact,
} from './errand-contract.mjs'
import {
  errandCausalObserverScript,
  readErrandGame,
  readErrandReforge,
} from './errand-observer.mjs'
import { ERRAND_TRACE_TARGETS, instrumentErrandTrace } from './errand-trace-plugin.mjs'

test('005 snapshot stays bounded while routeActors include all current blocking NPCs', () => {
  const gs = {
    wNumScene: 6,
    party: { x: 0, y: 0 },
    allEventObjects: Array.from({ length: 6000 }, (_, id) => ({ id })),
    npcs: [
      { id: 500, sState: 2, x: 32, y: 16 },
      { id: 124, sState: 2, x: 16, y: 8 },
      { id: 999, sState: 0, x: 0, y: 0 },
    ],
  }
  const state = vm.runInNewContext(`(${readErrandGame.toString()})()`, { window: { __tpgs: gs } })
  assert.equal(Object.keys(state.actors).length, 12)
  assert.equal(state.routeActors.length, 2)
  assert(JSON.stringify(state).length < 3000)
})
test('005 rendered observer captures Xianglan position on the submitted news page', () => {
  const context = vm.createContext({
    structuredClone,
    performance,
    TextEncoder,
    addEventListener() {},
  })
  vm.runInContext(errandCausalObserverScript(), context)
  vm.runInContext(
    `__errandPoint('commit:test',{scene:'s004',actors:{e83:{position:[1700,1300]}},money:550});
    __openingCauseDialog('open',null,{phase:'typing',cueIndex:0,pageIndex:0});
    __errandRendered({phase:'waiting-input',dialogueId:'news',cueIndex:0,pageIndex:0,pageStartedAtMs:1,pageText:'不好了！',speaker:'香兰'});`,
    context,
  )
  const trace = context.__readErrandEvidence()
  assert.deepEqual(trace.pages[0].actors.e83.position, [1700, 1300])
  assert.deepEqual(trace.errors, [])
})

test('005 actual save/restore collector binds input bytes, not just final report labels', () => {
  const context = vm.createContext({
    structuredClone,
    performance,
    TextEncoder,
    addEventListener() {},
  })
  vm.runInContext(errandCausalObserverScript(), context)
  const gs = {
    wNumScene: 5,
    dwCash: 500,
    party: { x: 1, y: 2 },
    partyMembers: [0],
    PlayerRolesRuntime: {},
    inventory: [],
    rgScene: [],
    rgObject: [],
    rgEventObject: [],
    allEventObjects: [],
  }
  const initial = { format: 'type-pal-save', gs: structuredClone(gs) }
  context.__errandGameSaved(context.__errandGameSaving(1, gs))
  context.__errandGameRestored(gs)
  gs.dwCash = 550
  const payload = { format: 'type-pal-save', gs: structuredClone(gs) }
  context.__errandGameSaved(context.__errandGameSaving(1, gs))
  const trace = context.__readErrandEvidence()
  const receipt = {
    order: trace.saveCaptures[1].order,
    acknowledgementOrder: trace.saveCompletions[1].order,
  }
  assertErrandRestored(trace, initial, 'game')
  assertErrandSaved(trace, payload, receipt)
  const changedSave = structuredClone(trace)
  changedSave.saveCaptures[1].payload.gs.dwCash = 551
  assert.throws(() => assertErrandSaved(changedSave, payload, receipt), /synchronous actual input/)
  const changedRestore = structuredClone(trace)
  changedRestore.gameRestores[0].payload.gs.dwCash = 501
  assert.throws(
    () => assertErrandRestored(changedRestore, initial, 'game'),
    /restored full persistent/,
  )
})
test('005 isolated instrumentation parses every actual hook target without production edits', () => {
  for (const file of ERRAND_TRACE_TARGETS) {
    const source = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
    const result = instrumentErrandTrace(source, file)
    assert.equal(
      ts.createSourceFile(file, result.code, ts.ScriptTarget.Latest, true).parseDiagnostics.length,
      0,
    )
    assert(!result.code.includes('globalThis.__meal'))
  }
})
test('005 hot-path progress excludes full-world resume tapes but keeps relevant behavior identities', () => {
  const file = 'packages/reforge/src/main.ts',
    code = instrumentErrandTrace(
      readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'),
      file,
    ).code
  const ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
  let hook
  const visit = (node) => {
    if (ts.isFunctionDeclaration(node) && node.name?.text === '__openingPoint')
      hook = node.getText(ast)
    ts.forEachChild(node, visit)
  }
  visit(ast)
  assert(hook)
  let observed
  const resume = { giantTape: 'x'.repeat(100000) }
  const bindings = {
    s004: {},
    s005: {
      e123: {
        trigger: {
          selection: { kind: 'use', value: 'legacy-001' },
          cursor: { at: { kind: 'stage', stage: 'initial' } },
          resume,
        },
      },
    },
    unrelated: Object.fromEntries(
      Array.from({ length: 200 }, (_, id) => [id, { auto: { resume } }]),
    ),
  }
  const context = {
    activeScene: {
      scene: {
        id: 's004',
        entities: [{ id: 'e83', pos: { col: 139.5, row: 34, height: 0 }, facing: 'up' }],
      },
    },
    world: {
      money: 550,
      party: [],
      script: {
        behaviors: {
          entities: bindings,
          scenes: {
            s004: { onEnter: { selection: { kind: 'use', value: 'legacy-003' }, resume } },
          },
        },
      },
    },
    player: { pos: { col: 141, row: 34, height: 0 } },
    facing: 'down',
    walking: false,
    host: { getEntityState: () => 2 },
    worldPresentation: { entityFrame: () => undefined, renderedEntityFrame: () => undefined },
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
    entityActions: { frame: () => 0 },
    runner: null,
    hostileBusy: false,
    dialogBox: { active: false },
    presentation: { busy: () => false },
    __errandPoint: (_source, state) => {
      observed = state
    },
    __errandError: (error) => {
      throw new Error(error)
    },
  }
  vm.runInNewContext(`${hook};__openingPoint('commit:test')`, context)
  assert.equal(observed.control, true)
  context.hostileBusy = true
  vm.runInNewContext(`${hook};__openingPoint('commit:test')`, context)
  assert.equal(observed.control, false)
  context.hostileBusy = false
  assert.equal(observed.persistent.s005.e123.trigger.selection.value, 'legacy-001')
  assert.equal(observed.hooks.s004.onEnter.selection.value, 'legacy-003')
  assert.equal(observed.persistent.unrelated, undefined)
  assert.equal(observed.persistent.s005.e123.trigger.resume, undefined)
  assert(JSON.stringify(observed).length < 3000, 'hot DTO scaled with the world continuation tape')
  context.activeScene.scene.entities = ['constructor', '__proto__'].map((id) => ({
    id,
    pos: { col: 138, row: 34, height: 0 },
  }))
  vm.runInNewContext(`${hook};__openingPoint('commit:test')`, context)
  assert.deepEqual(
    {
      behavior: observed.actors.constructor.behavior,
      actor: Object.hasOwn(observed.actors, '__proto__'),
      frame: Object.hasOwn(context.__tpEntityFrames, '__proto__'),
    },
    { behavior: null, actor: true, frame: true },
  )
})
test('005 byte budgets reject runaway tape and keep atomic snapshot accounting separate', async () => {
  const artifact = errandTraceArtifact({ example: '香兰', causes: [], events: [] })
  assert.equal(artifact.byteLength, Buffer.byteLength(artifact.bytes))
  assert.equal(artifact.sha256, sha256(artifact.bytes))
  const context = vm.createContext({
    structuredClone,
    performance,
    TextEncoder,
    addEventListener() {},
    setTimeout,
    clearTimeout,
  })
  vm.runInContext(errandCausalObserverScript(), context)
  vm.runInContext(`(${installCommittedRoutePlayback})()`, context)
  const request = { kind: 'end', target: { scene: 's004', position: [8, 3, 0], mode: 'ready' } }
  context.__routeArm(request)
  const waiting = context.__routeWait()
  vm.runInContext(
    `__errandGameSaving(1,{completePersistentData:'x'.repeat(5*1024*1024)});
    for(let i=0;i<25;i++)
      __errandPoint('commit:state',{scene:'s004',actors:{party:{position:[8,4,0],facing:'up'}},routeReady:true,money:550,persistent:{text:'x'.repeat(3*1024*1024)+i}});`,
    context,
  )
  const outcome = await Promise.race([
    waiting,
    new Promise((resolve) => setImmediate(resolve, null)),
  ])
  context.__routeCancel()
  assert.match(outcome?.error ?? '', /route recorder overflow.*events/)
  assert.throws(() => context.__routeArm(request), /route recorder overflow/)
  const trace = context.__readErrandEvidence()
  assert.equal(
    trace.saveCaptures.length,
    1,
    'full atomic snapshot must not share ordinary event budget',
  )
  assert(trace.byteSizes.atomicSnapshots > 5 * 1024 * 1024)
  assert(
    trace.byteSizes.events > 4 * 1024 * 1024,
    'long-story budget must exceed the old short-story ceiling',
  )
  assert(trace.byteSizes.events <= 64 * 1024 * 1024)
  assert.equal(trace.overflow, true)
  assert.throws(() => assertErrandCollector(trace), /overflow/)
  assert.throws(() => assertErrandCollector(trace, '006'), /006 collector overflow/)
})

test('006 compact progress storage restores every unchanged and changed field without raising the byte cap', () => {
  const context = vm.createContext({
    structuredClone,
    performance,
    TextEncoder,
    addEventListener() {},
  })
  vm.runInContext(errandCausalObserverScript(), context)
  const expected = []
  for (let index = 0; index < 40; index++) {
    const state = {
      money: index === 0 ? 500 : 550,
      persistent: {
        e116: { position: [index, 0], frame: index % 4 },
        stationary: { text: 'x'.repeat(100000) },
      },
      hooks: index < 20 ? { 5: 903 } : {},
    }
    if (index === 39) delete state.persistent.stationary
    expected.push({ before: index ? expected[index - 1].state : null, state })
    context.__errandPoint('commit:npcWalkTo', { scene: 's005', actors: {}, ...state })
  }
  const trace = context.__readErrandEvidence()
  assert.equal(trace.overflow, false)
  assert.deepEqual(trace.errors, [])
  assertErrandCollector(trace, '006')
  const lost = structuredClone(trace)
  lost.events.splice(1, 1)
  assert.throws(() => assertErrandCollector(lost, '006'), /sequence|global event gap/)
  assert.deepEqual(
    trace.events
      .filter((e) => e.kind === 'progress')
      .map(({ before, state }) => ({ before, state })),
    expected,
  )
  assert(trace.byteSizes.events < 150000, 'unchanged actors must not be serialized on every step')
  assert(
    Buffer.byteLength(JSON.stringify(trace)) > 4 * 1024 * 1024,
    'the full exported evidence is retained',
  )
})

test('005 RF snapshot keeps projected touch position, missing activation and frame zero', () => {
  const state = vm.runInNewContext(`(${readErrandReforge.toString()})()`, {
    window: {
      __tpObserve: {
        readRuntime: () => ({ sceneId: 's005', position: { col: 119, row: 57, height: 0 } }),
      },
      __rfWorld: {
        money: 550,
        script: { behaviors: { entities: { s003: { e73: { page: 'open' } } } } },
      },
      __tpEntityFrames: { e123: 0 },
      __rfScene: {
        id: 's005',
        entities: [
          {
            id: 'e123',
            pos: { col: 116, row: 56, height: 0 },
            pages: [{ trigger: { on: 'touch', range: 2, stages: [] } }],
          },
          { id: 'constructor', pos: { col: 2, row: 1, height: 0 } },
          { id: 'e73', pos: { col: 1, row: 1, height: 0 }, pages: [{ animation: {} }] },
        ],
      },
    },
  })
  assert.equal(state.actors.e123.frame, 0)
  assert.equal(state.actors.constructor.frame, null)
  assert.equal(state.actors.e123.activation.on, 'touch')
  assert.equal(state.actors.e123.activation.range, 2)
  assert.equal(state.actors.e73.activation, null)
  assert.deepEqual([...state.actors.e123.position], [116, 56, 0])
})
