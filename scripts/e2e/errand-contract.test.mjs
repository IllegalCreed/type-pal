import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'
import locale from '../../projects/pal/content/locale.json' with { type: 'json' }
import docks from '../../projects/pal/content/scenes/s005.json' with { type: 'json' }
import { sha256 } from './browser-journey.mjs'
import {
  assertErrandBackground,
  assertErrandCaseReport,
  assertErrandCollector,
  assertErrandDockDialogue,
  assertErrandRestored,
  assertErrandSaved,
  assertErrandStory,
  assertErrandSuite,
  ERRAND_GUARD_ROWS,
  ERRAND_PHASE_ROWS,
  errandArguments,
  errandCaseRows,
  errandReforgeTouchDestination,
  errandScene,
  errandTraceArtifact,
  validateErrandPredecessor,
} from './errand-contract.mjs'
import {
  errandCausalObserverScript,
  readErrandGame,
  readErrandReforge,
} from './errand-observer.mjs'
import { ERRAND_TRACE_TARGETS, instrumentErrandTrace } from './errand-trace-plugin.mjs'
import { assertMealDialogue } from './meal-contract.mjs'

test('005 scene identity covers both village and docks, not kitchen two-scene fallback', () => {
  for (const sid of ['s001', 's003', 's004', 's005']) {
    assert(errandScene({ scene: Number(sid.slice(1)) + 1 }, 'game', sid))
    assert(errandScene({ scene: sid }, 'reforge', sid))
  }
  assert.equal(errandScene({ scene: 4 }, 'game', 's005'), false)
})
test('005 requires explicit genuine predecessor and separates specialist cases', () => {
  assert.equal(errandArguments(['--from', '/report']).case, 'story')
  for (const args of [
    [],
    ['--from'],
    ['--from', 'a', '--capture'],
    ['--from', 'a', '--case', 'bogus'],
    ['--from', 'a', '--headed', '--headless'],
  ])
    assert.throws(() => errandArguments(args))
  for (const caseName of ['story', 'items'])
    assert.throws(
      () => validateErrandPredecessor({ case: caseName }, {}, 'game', '{}'),
      /004 saves/,
    )
  assert.throws(
    () => validateErrandPredecessor({ case: 'saves', profile: 'capture' }, {}, 'game', '{}'),
    /capture/,
  )
  assert.throws(
    () => validateErrandPredecessor({ case: 'saves', engine: 'reforge' }, {}, 'game', '{}'),
    /wrong engine/,
  )
})
test('005 original closure includes shrimp reminder, no later ZhangSi repeat in normal story', () => {
  assert(ERRAND_PHASE_ROWS.aunt.includes(223))
  assert.deepEqual(ERRAND_PHASE_ROWS.zhang, [515, 516, 517, 518, 519, 521, 522])
  assert.deepEqual(ERRAND_PHASE_ROWS.news, [282, 283, 284, 286, 288, 289, 290, 292, 293])
})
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
test('005 rendered observer captures Xianglan position on every shown row', () => {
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
test('005 full dialogue checker rejects missing, repeated and wrong-speaker pages', () => {
  const contract = {
    rows: [
      { id: 'dlg.1', text: '一', speaker: '甲' },
      { id: 'dlg.2', text: '二', speaker: '乙' },
    ],
    locale: {},
  }
  const page = (id, title, line) => ({
    engine: 'game',
    order: id,
    page: { instance: id, title, lines: [line] },
  })
  const valid = { pages: [page(1, '甲', '一'), page(2, '乙', '二')] }
  assertMealDialogue(valid, 'game', contract)
  for (const pages of [
    [page(2, '乙', '二')],
    [page(1, '乙', '一')],
    [...valid.pages, page(3, '乙', '二')],
  ])
    assert.throws(() => assertMealDialogue({ pages }, 'game', contract))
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
  assert.equal(observed.persistent.s005.e123.trigger.selection.value, 'legacy-001')
  assert.equal(observed.hooks.s004.onEnter.selection.value, 'legacy-003')
  assert.equal(observed.persistent.unrelated, undefined)
  assert.equal(observed.persistent.s005.e123.trigger.resume, undefined)
  assert(JSON.stringify(observed).length < 3000, 'hot DTO scaled with the world continuation tape')
})
test('005 byte budgets reject runaway tape and keep atomic snapshot accounting separate', () => {
  const artifact = errandTraceArtifact({ example: '香兰', causes: [], events: [] })
  assert.equal(artifact.byteLength, Buffer.byteLength(artifact.bytes))
  assert.equal(artifact.sha256, sha256(artifact.bytes))
  const context = vm.createContext({
    structuredClone,
    performance,
    TextEncoder,
    addEventListener() {},
  })
  vm.runInContext(errandCausalObserverScript(), context)
  vm.runInContext(
    `__errandGameSaving(1,{completePersistentData:'x'.repeat(5*1024*1024)});
    for(let i=0;i<25;i++)
      __errandPoint('commit:state',{scene:'s004',actors:{},money:550,persistent:{text:'x'.repeat(3*1024*1024)+i}});`,
    context,
  )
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

function appendDockFrames(append, engine) {
  const scene = 's005',
    sceneVisit = 3
  let renderId = 0
  for (const [actor, entry, heading, finish, rows, bodyIndex, waitPhase, result] of [
    [127, 1606, 1606, 1611, [603, 604, 605, 606], 2, 'waiting-end-key', 'dialog-end'],
    [124, 1528, 1530, 1535, [552, 553, 554, 555], 3, 'waiting-page-key', 'page-advance'],
  ]) {
    const runId = actor,
      instance = actor + 1,
      entity = `e${actor}`
    const rowIds = rows.map((id) => `dlg.${id}`)
    const lines = rowIds.map((id) => locale[id])
    const cause = (value) => append('causes', { scene, sceneVisit, engine, runId, ...value })
    const paint = (slot) => {
      append('worldRenders', { scene, sceneVisit, renderId: ++renderId })
      const fish = actor === 127,
        original = engine === 'game',
        sprite = fish ? 51 : 41,
        position = original
          ? fish
            ? [752, 1448]
            : [1040, 1432]
          : fish
            ? [114, 67, 0]
            : [122, 57, 0]
      append('events', {
        kind: 'actor-render',
        scene,
        sceneVisit,
        renderId,
        id: entity,
        source: 'render:world',
        state: {
          position,
          facing: fish ? 'down' : 'left',
          frame: fish ? 0 : 1,
          visible: true,
          frameSource: 'drawn',
          drawStatus: 'drawn',
          frameResourceId: renderId + 50,
          assetId: original ? sprite : `sprite-${sprite}`,
          resourceAssetId: original ? null : `sprite.pal.${String(sprite).padStart(3, '0')}`,
        },
      })
      cause({ phase: 'dialogue-presentation', source: 'draw', renderId, slots: [slot] })
    }
    if (engine === 'game') {
      const occurrence = { id: heading, ip: heading }
      const command = (ip, details, dialogue) =>
        cause({
          phase: 'command',
          channel: 'trigger',
          actor,
          ip,
          command: details,
          occurrence: { id: ip, ip },
          dialogue,
        })
      if (entry !== heading) command(entry, { op: 'raw', opcode: 5 }, null)
      command(heading, { op: 'showDialog', messageIndex: rows[0] - 1 }, null)
      for (const [index, messageIndex] of rows.entries()) {
        command(
          heading + index + 1,
          { op: 'showDialog', messageIndex, text: lines[index] },
          { instance },
        )
        paint({
          slot: 'top',
          active: true,
          instance,
          owner: { runId, occurrence },
          visibleText: lines.slice(0, index + 1).join('\n'),
          phase: index === rows.length - 1 ? waitPhase : 'typing',
        })
      }
      cause({ phase: 'dialog-input', result, occurrence: { id: finish, ip: finish } })
    } else {
      const author = {
        kind: 'entity-behavior',
        scene,
        entity,
        channel: 'trigger',
        behavior: 'default',
      }
      cause({ phase: 'run-started', parentRunId: null, author, stage: 'initial' })
      const occurrence = {
        id: entry,
        self: { scene, entity },
        timing: 'interactive',
        path: ['initial', bodyIndex],
        command: {
          kind: 'leaf',
          command: { kind: 'dialog', cue: { rows: rowIds.map((text) => ({ text })) } },
        },
      }
      const page = { dialogueInstance: instance, pageTextIds: rowIds }
      const painted = {
        ...page,
        slot: 'top',
        active: true,
        presentationId: instance,
        owner: { runId, occurrence },
      }
      cause({ phase: 'command', occurrence })
      cause({ phase: 'dialogue', occurrence, source: 'open', after: { ...page, phase: 'typing' } })
      paint({ ...painted, visibleText: lines[0].slice(0, 3), phase: 'typing' })
      paint({ ...painted, visibleText: lines.join('\n'), phase: 'waiting-input' })
      cause({
        phase: 'dialogue',
        occurrence,
        source: 'advance',
        after: null,
        before: { ...page, phase: 'waiting-input' },
      })
      if (actor === 124) {
        const next = { id: finish + 1, path: ['initial', bodyIndex + 1] }
        cause({
          phase: 'dialogue',
          occurrence: next,
          source: 'open',
          after: { dialogueInstance: instance + 1, phase: 'typing' },
        })
        paint({
          ...painted,
          owner: { runId, occurrence: next },
          presentationId: instance + 1,
          slot: 'bottom',
          pageTextIds: ['dlg.557', 'dlg.558'],
          visibleText: locale['dlg.557'],
          phase: 'typing',
        })
      }
    }
  }
}

test('005 requires the same native page, upper slot, and complete text until confirmation', () => {
  let order = 0
  const trace = { causes: [], worldRenders: [], events: [] }
  appendDockFrames((list, value) => trace[list].push({ ...value, order: order++ }), 'reforge')
  assert.deepEqual(
    assertErrandDockDialogue(trace, 'reforge').map(({ entity, draws, slot }) => [
      entity,
      draws,
      slot,
    ]),
    [
      ['e127', 2, 'top'],
      ['e124', 2, 'top'],
    ],
  )
  const counters = [
    [
      0,
      (event) => {
        event.slots[0].slot = 'bottom'
      },
      /s005\/e127: wrong drawn slot/,
    ],
    [
      0,
      (event) => {
        event.slots[0].visibleText = '错字'
      },
      /s005\/e127: wrong drawn message/,
    ],
    [
      1,
      (event) => {
        event.slots[0].visibleText = locale['dlg.603']
      },
      /s005\/e127: whole message never drawn/,
    ],
    [
      1,
      (event) => {
        event.slots[0].owner.runId++
      },
      /s005\/e127: expected one active drawn page/,
    ],
    [
      2,
      (event) => {
        event.phase = 'unrecorded'
      },
      /s005\/e124: missing or misbound dialogue draw/,
    ],
  ]
  for (const [index, mutate, expected] of counters) {
    const bad = structuredClone(trace)
    mutate(bad.causes.filter((event) => event.phase === 'dialogue-presentation')[index])
    assert.throws(() => assertErrandDockDialogue(bad, 'reforge'), expected)
  }
  const bad = structuredClone(trace)
  const fishAtConfirmation = bad.events.filter(({ id }) => id === 'e127').at(-1)
  fishAtConfirmation.state.facing = 'left'
  fishAtConfirmation.state.frame = 1
  assert.throws(() => assertErrandDockDialogue(bad, 'reforge'), /s005\/e127: wrong actor pose/)
})

test('005 fish dialogue holds its actor through the upper page and releases on clear', () => {
  const body = docks.entities
    .find(({ id }) => id === 'e127')
    .behaviors.trigger.default.flow.stages.find(({ id }) => id === 'initial').body
  assert.deepEqual(
    body.map(({ kind, target }) => [kind, target]),
    [
      ['takeEntity', { scene: 's005', entity: 'e127' }],
      ['faceEntityToParty', { scene: 's005', entity: 'e127' }],
      ['dialog', undefined],
      ['clearDialog', undefined],
      ['releaseEntity', { scene: 's005', entity: 'e127' }],
    ],
  )
  for (const [entityId, bodyIndex, id] of [
    ['e127', 2, 'dlg.603'],
    ['e124', 3, 'dlg.552'],
  ]) {
    const initial = docks.entities
      .find(({ id }) => id === entityId)
      .behaviors.trigger.default.flow.stages.find(({ id }) => id === 'initial')
    assert.equal(initial.body[bodyIndex].cue.rows[0].text, id)
    assert.equal(initial.body[bodyIndex].cue.slot, 'top')
  }
})

const storyTrace = () => {
  const trace = {
    causes: [],
    worldRenders: [],
    events: [],
    pages: [],
    restoreCommits: [],
    gameRestores: [],
    saveCaptures: [],
    saveCompletions: [],
    inputs: [],
    errors: [],
    overflow: false,
  }
  let order = 0
  const append = (list, value) => {
    const event = { seq: trace[list].length, order: order++, atMs: order, ...value }
    trace[list].push(event)
    return event
  }
  const shown = new Map()
  const page = (id) => {
    const p = append('pages', {
      scene: id < 300 ? 's004' : 's005',
      engine: 'game',
      page: { lines: [String(id)] },
      actors: { e83: { position: [1688, 1388], facing: 'up' } },
    })
    shown.set(`dlg.${id}`, p.order)
  }
  let state = { money: 500, persistent: {}, hooks: {} }
  const progress = (update) => {
    const before = structuredClone(state)
    state = { ...state, ...update }
    append('events', {
      kind: 'progress',
      source: 'commit:test',
      before,
      state: structuredClone(state),
    })
  }
  progress({})
  // Non-news scene on the first reward page; only report pages carry s004.
  page(215)
  trace.pages.at(-1).scene = 's001'
  progress({ money: 550 })
  appendDockFrames(append, 'game')
  for (let n = 0; n < 2; n++)
    append('events', {
      kind: 'actor',
      id: 'e83',
      scene: 's004',
      source: 'commit:npcWalkTo',
      phase: 'earlier-patrol',
      before: { position: [n, 0] },
      state: { position: [n + 1, 0] },
    })
  page(565)
  progress({ persistent: { e123: { trigger: 'L_1436' } } })
  page(515)
  page(522)
  progress({ hooks: { 5: 903 } })
  append('events', {
    kind: 'actor',
    id: 'e83',
    scene: 's004',
    source: 'commit:npcWalkTo',
    before: { position: [0, 0] },
    state: { position: [1, 1] },
  })
  append('events', {
    kind: 'actor',
    id: 'e83',
    scene: 's004',
    source: 'commit:npcWalkTo',
    before: { position: [1, 1] },
    state: { position: [1688, 1388] },
  })
  page(282)
  page(293)
  return { trace, shown }
}
test('005 causality rejects early report arming, duplicate rewards, absent approach and walking during speech', () => {
  const valid = storyTrace()
  assertErrandStory(valid.trace, 'game', valid.shown)
  for (const mutate of [
    (t) => {
      t.events[0].state.hooks = { 5: 903 }
    },
    (t) => {
      t.events[0].before.money = 450
    },
    (t) => {
      t.events.filter((e) => e.kind === 'actor').at(-2).state.position = [0, 0]
    },
    (t) => {
      t.pages.at(-1).actors.e83.position = [10, 10]
    },
  ]) {
    const bad = structuredClone(valid.trace)
    mutate(bad)
    assert.throws(() => assertErrandStory(bad, 'game', valid.shown))
  }
})
test('005 earlier village patrol or a placement cannot stand in for the post-arming report approach', () => {
  const { trace } = storyTrace(),
    armOrder = trace.events.find((e) => e.state.hooks?.[5] === 903).order
  trace.events = trace.events.filter((e) => e.kind !== 'actor' || e.order < armOrder)
  const lists = [
    trace.causes,
    trace.worldRenders,
    trace.events,
    trace.pages,
    trace.restoreCommits,
    trace.gameRestores,
    trace.saveCaptures,
    trace.saveCompletions,
    trace.inputs,
  ]
  for (const list of lists)
    list.forEach((e, seq) => {
      e.seq = seq
    })
  lists
    .flat()
    .sort((a, b) => a.order - b.order)
    .forEach((e, order) => {
      e.order = order
    })
  const shown = new Map(trace.pages.map((e) => [`dlg.${e.page.lines[0]}`, e.order]))
  assertErrandCollector(trace)
  assert.equal(trace.events.filter((e) => e.kind === 'actor').length, 2, 'earlier patrol preserved')
  assert.throws(() => assertErrandStory(trace, 'game', shown), /actual Xianglan approach/)
  const misplaced = storyTrace()
  for (const event of misplaced.trace.events.filter((e) => e.kind === 'actor'))
    event.source = 'commit:applyRawOpcode'
  assert.throws(
    () => assertErrandStory(misplaced.trace, 'game', misplaced.shown),
    /actual Xianglan approach/,
  )
})
test('005 touch routing consumes actual dynamically resolved activation, not the initial page', () => {
  const target = { visible: true, position: [116, 56, 0], activation: { on: 'touch', range: 2 } }
  const goal = errandReforgeTouchDestination(target)
  assert.equal(goal(119, 57), false)
  assert.equal(goal(118, 57), true)
  assert.throws(() =>
    errandReforgeTouchDestination({ ...target, activation: { on: 'interact', range: 3 } }),
  )
  assert.throws(() => errandReforgeTouchDestination({ ...target, activation: undefined }))
})
test('005 RF snapshot reads live projected trigger bindings without canonical page lookup', () => {
  const state = vm.runInNewContext(`(${readErrandReforge.toString()})()`, {
    window: {
      __tpObserve: {
        readRuntime: () => ({ sceneId: 's005', position: { col: 119, row: 57, height: 0 } }),
      },
      __rfWorld: {
        money: 550,
        script: { behaviors: { entities: { s003: { e73: { page: 'open' } } } } },
      },
      __rfScene: {
        id: 's005',
        entities: [
          {
            id: 'e123',
            pos: { col: 116, row: 56, height: 0 },
            pages: [{ trigger: { on: 'touch', range: 2, stages: [] } }],
          },
          { id: 'e73', pos: { col: 1, row: 1, height: 0 }, pages: [{ animation: {} }] },
        ],
      },
    },
  })
  assert.equal(state.actors.e123.activation.on, 'touch')
  assert.equal(state.actors.e123.activation.range, 2)
  assert.equal(state.actors.e73.activation, null)
  assert.equal(errandReforgeTouchDestination(state.actors.e123)(119, 57), false)
})
test('005 background continuation requires actual post-restore walk commits and free control', () => {
  const trace = {
    worldRenders: [],
    events: [
      {
        seq: 0,
        order: 1,
        atMs: 2,
        kind: 'actor',
        id: 'e83',
        scene: 's004',
        source: 'commit:npcWalkTo',
        before: { position: [1, 1] },
        state: { position: [2, 2] },
      },
    ],
    pages: [],
    gameRestores: [{ seq: 0, order: 0, atMs: 1 }],
    restoreCommits: [],
    saveCaptures: [],
    saveCompletions: [],
    inputs: [],
    errors: [],
    overflow: false,
    final: { control: true },
  }
  const continuation = { from: [1, 1], to: [2, 2] }
  assertErrandBackground(trace, 'game', continuation)
  for (const mutate of [
    (t) => {
      t.events[0].source = 'commit:applyRawOpcode'
    },
    (t) => {
      t.final.control = false
    },
    (t) => {
      t.events[0].before.position = [2, 2]
    },
  ]) {
    const bad = structuredClone(trace)
    mutate(bad)
    assert.throws(() => assertErrandBackground(bad, 'game', continuation))
  }
  assert.throws(() => assertErrandBackground(trace, 'game', { from: [0, 0], to: [2, 2] }))
})
test('005 evidence requires contiguous sequence and successful atomic restore, never a passed label', () => {
  const { trace } = storyTrace()
  assertErrandCollector(trace)
  const dropped = structuredClone(trace)
  dropped.pages.shift()
  assert.throws(() => assertErrandCollector(dropped))
  assert.throws(() => assertErrandRestored(trace, {}, 'game'), /restore commit/)
  assert.throws(() => assertErrandSuite([]), /six independent/)
  const payload = {
    version: 12,
    contentVersion: 23,
    projectId: 'pal',
    position: { sceneId: 's004' },
    world: { party: [], script: { auto: { e83: { continuation: 'test' } } } },
  }
  const restored = {
    worldRenders: [],
    events: [],
    pages: [],
    restoreCommits: [{ seq: 0, order: 0, atMs: 1, source: 'commit:restorePayload', payload }],
    gameRestores: [],
    saveCaptures: [],
    saveCompletions: [],
    inputs: [],
    errors: [],
    overflow: false,
  }
  assertErrandRestored(restored, payload, 'reforge')
  const missing = structuredClone(restored)
  delete missing.restoreCommits[0].payload.world.script.auto
  assert.throws(() => assertErrandRestored(missing, payload, 'reforge'), /persistent state/)
  const money = structuredClone(restored)
  money.restoreCommits[0].payload.world.money = 600
  assert.throws(() => assertErrandRestored(money, payload, 'reforge'), /persistent state/)
  const echo = structuredClone(restored)
  echo.restoreCommits[0].source = 'requested:load'
  assert.throws(() => assertErrandRestored(echo, payload, 'reforge'))
})

const caseReceipt = (engine, caseName) => {
  const world =
    engine === 'game'
      ? {
          scene: 5,
          cash: 550,
          actors: [
            { id: 83, triggerLabel: 'L_955' },
            { id: 19, sState: 0 },
          ],
        }
      : {
          position: { sceneId: 's004' },
          world: {
            money: 550,
            script: {
              entityState: { s001: { e19: 0 } },
              behaviors: {
                entities: {
                  s004: {
                    e83: {
                      trigger: {
                        selection: { value: 'report-aunt-illness' },
                        cursor: { at: { stage: 'urge-return' } },
                      },
                      auto: { selection: { value: 'legacy-002' } },
                    },
                  },
                },
              },
            },
          },
        }
  const frame = { width: 320, height: 200, nonBlack: 40000, sha256: 'd'.repeat(64) }
  const contexts = Array.from({ length: caseName === 'saves' ? 2 : 1 }, () => ({
    initialDatabases: [],
  }))
  const checks = [
    ...Object.keys(ERRAND_PHASE_ROWS),
    'causality',
    'end',
    ...(caseName === 'guards' ? Object.keys(ERRAND_GUARD_ROWS) : []),
    ...(caseName === 'saves' ? ['endRestore', 'backgroundContinuation'] : []),
  ]
  return {
    engine,
    case: caseName,
    fragment: '005',
    kind: 'verify',
    profile: 'verify',
    name: `${engine}-005-${caseName}`,
    status: 'passed',
    sourceHashesStable: true,
    errors: [],
    revision: 'a'.repeat(40),
    predecessor: { sha256: 'b'.repeat(64) },
    core: {
      status: 'passed',
      sourceHashes: { 'fixture.js': 'c'.repeat(64) },
      rows: errandCaseRows(caseName),
    },
    route: { status: 'passed' },
    checks: Object.fromEntries(checks.map((key) => [key, 'passed'])),
    contexts,
    contextTraces: contexts.map(() => ({ sha256: 'e'.repeat(64), byteLength: 100 })),
    storyEndWorld: world,
    storyEndWorldHash: sha256(JSON.stringify(world)),
    endFrame: frame,
    ...(caseName === 'saves'
      ? {
          checkpoint: { path: '005.end.save.json', sha256: 'f'.repeat(64) },
          endWorld: world,
          endWorldHash: sha256(JSON.stringify(world)),
          restoredWorld: structuredClone(world),
          restoredWorldHash: sha256(JSON.stringify(world)),
          restoredFrame: frame,
          backgroundContinuation: { from: [1, 1], to: [2, 2] },
          frameContract: 'dynamic: no whole-canvas pixel equality',
        }
      : {}),
  }
}
test('005 suite refuses missing specialists, duplicate cases, stale revisions, partial rows and false save claims', () => {
  const reports = ['game', 'reforge'].flatMap((engine) =>
    ['story', 'guards', 'saves'].map((caseName) => caseReceipt(engine, caseName)),
  )
  assertErrandSuite(reports)
  for (const mutate of [
    (r) => {
      r.pop()
    },
    (r) => {
      r[1] = structuredClone(r[0])
    },
    (r) => {
      r[1].revision = 'b'.repeat(40)
    },
    (r) => {
      r[0].core.rows.pop()
    },
    (r) => {
      delete r[2].checks.endRestore
    },
    (r) => {
      r[0].checkpoint = { path: 'fake' }
    },
    (r) => {
      r[2].restoredWorld.cash = 600
    },
    (r) => {
      r[2].backgroundContinuation.to = [1, 1]
    },
    (r) => {
      r[0].storyEndWorld.scene = 2
      r[0].storyEndWorldHash = sha256(JSON.stringify(r[0].storyEndWorld))
    },
  ]) {
    const bad = structuredClone(reports)
    mutate(bad)
    assert.throws(() => assertErrandSuite(bad))
  }
  assertErrandCaseReport(reports[0])
})
