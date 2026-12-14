import assert from 'node:assert/strict'
import test from 'node:test'
import locale from '../../projects/pal/content/locale.json' with { type: 'json' }
import docks from '../../projects/pal/content/scenes/s005.json' with { type: 'json' }
import {
  assertErrandCollector,
  assertErrandDockDialogue,
  assertErrandStory,
} from './errand-contract.mjs'
import { assertMealDialogue } from './meal-contract.mjs'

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
  for (const [pages, reason] of [
    [[page(2, '乙', '二')], /missing.*cue/],
    [[page(1, '乙', '一')], /wrong speaker/],
    [[...valid.pages, page(3, '乙', '二')], /replayed/],
  ])
    assert.throws(() => assertMealDialogue({ pages }, 'game', contract), reason)
})
test('rendered speaker uses only actual locale entries and preserves literal names', () => {
  const page = {
    dialogueId: 'news',
    cueIndex: 0,
    pageIndex: 0,
    pageStartedAtMs: 12,
    speaker: 'constructor',
    pageText: '消息',
  }
  const trace = { pages: [{ engine: 'reforge', order: 1, page }] }
  const verify = (locale, speaker) =>
    assertMealDialogue(trace, 'reforge', {
      rows: [{ id: 'dlg.1', text: '消息', speaker }],
      locale,
    })
  assert.equal(verify({}, 'constructor').get('dlg.1'), 1)
  assert.equal(verify({ constructor: '香兰' }, '香兰').get('dlg.1'), 1)
  assert.throws(() => verify({}, '香兰'), /wrong speaker/)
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
  const page = (id, scene) => {
    const p = append('pages', {
      scene,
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
  page(215, 's001')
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
  page(565, 's005')
  progress({ persistent: { e123: { trigger: 'L_1436' } } })
  page(515, 's005')
  page(522, 's005')
  progress({ hooks: { 5: 903 } })
  append('events', {
    kind: 'actor',
    id: 'e83',
    scene: 's004',
    source: 'commit:npcWalkTo',
    before: { position: [1680, 1392] },
    state: { position: [1684, 1390] },
  })
  append('events', {
    kind: 'actor',
    id: 'e83',
    scene: 's004',
    source: 'commit:npcWalkTo',
    before: { position: [1684, 1390] },
    state: { position: [1688, 1388] },
  })
  page(282, 's004')
  page(293, 's004')
  return { trace, shown }
}
test('005 causality rejects early report arming, duplicate rewards, absent approach and walking during speech', () => {
  const valid = storyTrace()
  assertErrandStory(valid.trace, 'game', valid.shown)
  const reasons = [/report armed/, /fifty exactly once/, /actual Xianglan approach/, /report stop/]
  for (const [index, mutate] of [
    (t) => {
      t.events[0].state.hooks = { 5: 903 }
    },
    (t) => {
      t.events[0].before.money = 450
    },
    (t) => {
      t.events.filter((e) => e.kind === 'actor').at(-2).state.position = [1680, 1392]
    },
    (t) => {
      t.pages.at(-1).actors.e83.position = [10, 10]
    },
  ].entries()) {
    const bad = structuredClone(valid.trace)
    mutate(bad)
    assert.throws(() => assertErrandStory(bad, 'game', valid.shown), reasons[index])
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
test('005 losing a page leaves a visible sequence gap', () => {
  const { trace } = storyTrace()
  assertErrandCollector(trace)
  const dropped = structuredClone(trace)
  dropped.pages.shift()
  assert.throws(() => assertErrandCollector(dropped), /lost pages sequence/)
})
