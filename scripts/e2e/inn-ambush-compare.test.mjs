import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { INN_AMBUSH_WAITING, innAmbushPageKey, waitForAftermath } from './inn-ambush-battle.mjs'
import {
  bindInnAmbushBattleMenu,
  inspectInnAmbushBedroomFadeClock,
  inspectInnAmbushDialogue,
  inspectInnAmbushEffects,
  inspectInnAmbushPalmWindup,
  inspectInnAmbushPartyWalks,
  inspectInnAmbushReveal,
  proveInnAmbushAuntFirstBeat,
  proveInnAmbushCountercastSteps,
  proveInnAmbushEscortHit,
} from './inn-ambush-compare.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'

const { segments } = JSON.parse(
  readFileSync(new URL('../../data/extracted/events/all.json', import.meta.url)),
)
const { commands } = segments.find(({ name }) => name === 'all')

test('post-battle wait wakes only on a complete page or upstairs control', async () => {
  const page = { id: 19, page: 0, text: '又怎么啦！　发生什么事了？', phase: 'waiting-input' }
  const frames = [
    { scene: 's003', ready: true },
    { scene: 's003', box: { ...page, phase: 'typing' } },
    { scene: 's003', box: page },
    { scene: 's001', ready: false },
    { scene: 's001', ready: true },
  ]
  const watch = { waiting: [...INN_AMBUSH_WAITING], destination: 's001' }
  let samples = 0
  const wait = runInNewContext(`(${waitForAftermath})`, {
    window: {
      __defeat: { read: () => ({ state: frames[samples++], overflow: samples > frames.length }) },
    },
    performance: { now: () => samples * 16 },
    requestAnimationFrame: (resume) => resume(),
  })
  const shown = await wait(watch)
  assert.equal(innAmbushPageKey(shown.box), innAmbushPageKey(page))
  assert.equal(samples, 3)
  assert.equal((await wait(watch)).scene, 's001')
  assert.equal(samples, 5)
  await assert.rejects(wait(watch), /observation overflow/)
})

test('022 classifies the last clearing frame and the first menu frame by their actual submissions', () => {
  const composites = [
    { id: 4337, atMs: 74729.5 },
    { id: 4338, atMs: 74745.8 },
    { id: 4339, atMs: 74766.9 },
  ]
  const menu = bindInnAmbushBattleMenu({ atMs: 74764.2 }, composites)
  const lastClearFighter = { atMs: 74742.2, frame: 0 }
  const firstMenuFighter = { atMs: 74760.9, frame: 1 }
  assert.equal(menu.frame.id, 4339)
  assert.equal(menu.draw(firstMenuFighter.atMs).id, menu.frame.id)
  assert.deepEqual([lastClearFighter, firstMenuFighter].filter(menu.beforeMenu), [lastClearFighter])
  // An idle step in the separately presented clearing frame must still compare.
  const earlyFighter = { ...firstMenuFighter, atMs: 74743.5 }
  assert.deepEqual([lastClearFighter, earlyFighter].filter(menu.beforeMenu), [
    lastClearFighter,
    earlyFighter,
  ])
  assert.throws(() => bindInnAmbushBattleMenu({ atMs: 74767 }, composites), /never composited/u)
})

test('022 requires the aunt’s opening pose and first step on the compositions bound to the authored wait', () => {
  const owner = { runId: 78, sceneVisit: 5, scene: 's003' }
  const path = ['initial', 0, 'call:yuhang-inn-miao-ambush']
  const target = { scene: 's003', entity: 'e56' }
  const event = (phase, order, atMs, indices, command) => ({
    ...owner,
    phase,
    order,
    atMs,
    occurrence: {
      id: indices.at(-1),
      path: [...path, ...indices],
      command: { kind: 'leaf', command },
    },
  })
  const waitStart = {
    ...event('wait-start', 12584, 41161, [21, 'body', 0], { kind: 'wait', ms: 100 }),
    clock: { now: 41113 },
    ms: 100,
    waitId: 52,
  }
  const causes = [
    event('leaf-completed', 12574, 41139.4, [20], { kind: 'setEntityFrame', target, frame: 0 }),
    waitStart,
    {
      ...waitStart,
      phase: 'wait-end',
      order: 12618,
      atMs: 41215.1,
      clock: { now: 41213 },
      reason: 'deadline',
    },
    event('leaf-completed', 12633, 41217.2, [21, 'body', 2], {
      kind: 'nudgeEntity',
      target,
      dx: 6,
      dy: -3,
    }),
  ]
  const [prior, first, beforeStep, second] = [
    { id: 2314, atMs: 41118.9 },
    { id: 2315, atMs: 41160.4 },
    { id: 2318, atMs: 41213.4 },
    { id: 2319, atMs: 41231.1 },
  ].map((row) => ({ ...row, lit: true, world: { scene: owner.scene } }))
  const rows = [prior, first, beforeStep, second]
  const worldRenders = [
    { order: 12580, atMs: 41155 },
    { order: 12635, atMs: 41227 },
  ].map((draw) => ({ ...draw, scene: owner.scene, sceneVisit: owner.sceneVisit }))
  const story = { causes, worldRenders }
  assert.deepEqual(proveInnAmbushAuntFirstBeat(rows, story, owner, first, second), {
    placements: [12574, 12633],
    submissions: [2315, 2319],
    draws: [12580, 12635],
    visibleStartAtMs: 41160.4,
    timerStartAtMs: 41161,
    waitId: 52,
    start: 12584,
    end: 12618,
    nativeMs: 100,
  })
  const earlyEnd = causes.map((cause) =>
    cause.phase === 'wait-end' ? { ...cause, clock: { now: 41180 } } : cause,
  )
  assert.equal(
    proveInnAmbushAuntFirstBeat(rows, { ...story, causes: earlyEnd }, owner, first, second),
    null,
  )
  const premature = causes.map((cause) =>
    cause.phase === 'wait-start' ? { ...cause, atMs: 41139.5, order: 12577 } : cause,
  )
  assert.equal(
    proveInnAmbushAuntFirstBeat(rows, { ...story, causes: premature }, owner, first, second),
    null,
  )
  assert.equal(
    proveInnAmbushAuntFirstBeat(
      rows,
      { ...story, worldRenders: worldRenders.slice(1) },
      owner,
      first,
      second,
    ),
    null,
  )
  assert.equal(proveInnAmbushAuntFirstBeat(rows, story, owner, beforeStep, second), null)
  const shortPose = { ...first, atMs: 41165.5 }
  assert.equal(
    proveInnAmbushAuntFirstBeat(
      [prior, shortPose, beforeStep, second],
      story,
      owner,
      shortPose,
      second,
    ),
    null,
  )
})

test('022 binds both visible cloud palm windup beats to the triggering leader’s two native waits', () => {
  const owner = { runId: 78, sceneVisit: 5, scene: 's003' }
  const rows = [
    [103802, 0, 0, true],
    [103819, 0, 0, false],
    [103920, 0, 0, false],
    [103941, 1, 0, false],
    [104020, 1, 0, false],
    [104039, 1, 1, false],
  ].map(([atMs, aunt, leader, ink], id) => ({
    id,
    atMs,
    lit: true,
    world: { scene: 's003' },
    slots: [],
    marks: ink ? [['text', 'test marker']] : [],
    cast: [
      { id: 'e57', frame: aunt },
      { id: 'e58', frame: leader },
    ],
  }))
  const causes = [
    [62, 103809, 103806, 103929, 103922.6],
    [66, 103930, 103922.6, 104027, 104022.6],
  ].flatMap(([index, start, startClock, end, endClock], i) => {
    const binding = {
      ...owner,
      waitId: i,
      occurrence: {
        id: i,
        path: ['initial', 0, 'call:yuhang-inn-miao-ambush', index],
        command: { kind: 'leaf', command: { kind: 'wait', ms: 100 } },
      },
    }
    return [
      {
        ...binding,
        phase: 'wait-start',
        order: 2 * i,
        atMs: start,
        clock: { now: startClock },
        ms: 100,
      },
      {
        ...binding,
        phase: 'wait-end',
        order: 2 * i + 1,
        atMs: end,
        clock: { now: endClock },
        reason: 'deadline',
      },
    ]
  })
  function review(draws, trace) {
    const findings = []
    const proof = inspectInnAmbushPalmWindup(
      draws,
      {
        pressed: 103791,
        stance: draws[3],
        launched: draws[5],
        engine: 'reforge',
        causes: trace,
        owner,
      },
      (name, row) => findings.push([name, row?.id]),
    )
    return { findings, proof }
  }
  const correct = review(rows, causes)
  assert.deepEqual(correct.findings, [])
  assert.deepEqual(
    [correct.proof.cleared, correct.proof.stance, correct.proof.launched, correct.proof.durations],
    [1, 3, 5, [122, 98]],
  )
  const wrongOwner = causes.map((event) => ({ ...event, runId: owner.runId + 1 }))
  assert.deepEqual(review(rows, wrongOwner).findings, [['wrong-cloud-palm-clearance-or-windup', 1]])
  const undrawnBeat = rows.map((row, index) =>
    index === 3 ? { ...row, cast: [row.cast[0], { id: 'e58', frame: 1 }] } : row,
  )
  assert.deepEqual(review(undrawnBeat, causes).findings, [
    ['wrong-cloud-palm-clearance-or-windup', 3],
  ])
  const retainedCaption = rows.map((row, index) =>
    index === 3 ? { ...row, marks: rows[0].marks } : row,
  )
  assert.deepEqual(review(retainedCaption, causes).findings, [
    ['wrong-cloud-palm-clearance-or-windup', 3],
  ])
  const premature = causes.map((event, index) =>
    index === 1 ? { ...event, clock: { now: 103876 } } : event,
  )
  assert.deepEqual(review(rows, premature).findings, [['wrong-cloud-palm-clearance-or-windup', 1]])
})

test('022 binds the leader’s countercast to its own action and rejects a stray or wrongly targeted effect', () => {
  const source = {
    throws: new Map([
      ['69', { chunk: 15, sound: 338 }],
      ['67', { chunk: 0, sound: 103 }],
    ]),
    effectSheets: new Map([
      [15, [[320, 200]]],
      [10, Array.from({ length: 10 }, () => [149, 102])],
      [0, [[50, 155]]],
    ]),
    leaderCast: {
      enemy: 'enemy-485',
      spell: '338',
      chunk: 10,
      sound: 483,
      suppressedSound: 126,
      anchor: [196, 170],
      frameMs: 50,
      windupMs: 160,
    },
  }
  const party = [
    { id: 'li-xiaoyao', hp: 168 },
    { id: 'zhao-linger', hp: 187 },
  ]
  const wounded = [
    { id: 'li-xiaoyao', hp: 140 },
    { id: 'zhao-linger', hp: 130 },
  ]
  const slots = [null, { id: 'enemy-485', hp: 21 }]
  function eventsFor(engine) {
    const game = engine === 'game'
    const events = []
    const push = (items) => events.push(...items)
    const cue = (asset, atMs) => [
      { kind: 'sfx-request', asset, cue: asset, atMs },
      { kind: 'sfx-start', asset, cue: asset, atMs, context: 'running' },
    ]
    const cast = {
      kind: 'action',
      turn: 2,
      slots,
      party: wounded,
      actor: { isEnemy: true, idx: 1, fIsSecond: true },
      action: game
        ? { type: 'magic', actionId: 338, target: 1 }
        : { kind: 'cast', idx: 1, side: 'enemy', skillId: '338', targetPlayerIdx: 1 },
    }
    const castDraws = Array.from({ length: 10 }, (_, frame) => ({
      kind: 'effect-drawn',
      frame,
      atMs: 660 + frame * 50,
      x: 196,
      y: 170,
      source: game ? 10 : null,
      size: [149, 102],
    }))
    const item = (id, turn, slot, atMs, previous) => ({
      kind: 'action',
      turn,
      atMs,
      party: previous,
      slots,
      actor: { isEnemy: false, idx: slot },
      action: game
        ? { type: 'throw-item', actionId: id, target: -1 }
        : { kind: 'throw', side: 'player', idx: slot, itemId: String(id) },
    })
    const itemDraw = (chunk, atMs, size) => ({
      kind: 'effect-drawn',
      atMs,
      x: 160,
      y: 200,
      frame: 0,
      source: game ? chunk : null,
      size,
    })
    if (!game) push([item(69, 2, 0, 90, party)])
    push([...cue(338, 100), itemDraw(15, 100, [320, 200])])
    if (game) push([item(69, 2, 0, 200, party)])
    push([
      {
        kind: 'action',
        turn: 2,
        atMs: 300,
        party,
        slots,
        actor: { isEnemy: true, idx: 1 },
        action: game
          ? { type: 'attack', target: 0 }
          : { kind: 'attack', side: 'enemy', idx: 1, targetPlayerIdx: 0 },
      },
    ])
    if (!game) push([{ ...cast, atMs: 450 }])
    push([...cue(483, 500), ...castDraws])
    if (game) push([{ ...cast, atMs: 1160 }])
    if (!game) push([item(67, 3, 1, 1220, wounded)])
    push([...cue(103, 1300), itemDraw(0, 1300, [50, 155])])
    if (game) push([item(67, 3, 1, 1400, wounded)])
    return events
  }
  function run(engine, events) {
    const findings = []
    const actual = inspectInnAmbushEffects(
      {
        engine,
        events: events.map((event, index) => ({ ...event, order: index + 1 })),
        source,
        menu: { order: 0 },
        reward: { order: events.length + 1 },
        rows: [],
      },
      (issue, _, info) => findings.push([issue, info.id]),
    )
    return { findings, actual }
  }
  for (const engine of ['game', 'reforge']) {
    const positive = run(engine, eventsFor(engine))
    assert.deepEqual(positive.findings, [])
    assert.deepEqual(
      positive.actual.map(({ id, frames }) => [id, frames.length]),
      [
        ['69', 1],
        ['enemy-1-cast-338', 10],
        ['67', 1],
      ],
    )
    const stray = eventsFor(engine)
    const attack = stray.findIndex(({ action }) => (action?.type ?? action?.kind) === 'attack')
    const position = engine === 'game' ? attack : attack + 1
    stray.splice(position, 0, {
      kind: 'effect-drawn',
      atMs: engine === 'game' ? 250 : 350,
      frame: 0,
      source: 10,
      x: 196,
      y: 170,
    })
    assert.deepEqual(run(engine, stray).findings, [['unattributed-drawn-battle-effect', undefined]])
  }
  const badTarget = eventsFor('reforge')
  badTarget.find(({ action }) => action?.kind === 'cast').action.targetPlayerIdx = 2
  assert.deepEqual(run('reforge', badTarget).findings, [
    ['enemy-countercast-not-bound-to-acting-fighter-and-real-targets', 'enemy-1-cast-338'],
  ])
  const badFrame = eventsFor('game')
  badFrame.find(
    ({ kind, source, frame }) => kind === 'effect-drawn' && source === 10 && frame === 4,
  ).x++
  assert.deepEqual(run('game', badFrame).findings, [
    ['wrong-enemy-countercast-frames-or-cadence', 'enemy-1-cast-338'],
  ])
  const cast = { from: 8, actionOrder: 8, cueRequest: { order: 11, atMs: 500 } }
  const approach = (frame) => [
    { order: 9, atMs: 420, x: 112, y: 132, frame, fading: false },
    { order: 10, atMs: 460, x: 116, y: 134, frame, fading: false },
  ]
  for (const frame of [0, 1])
    assert.equal(proveInnAmbushCountercastSteps(approach(frame), cast, 2).frame, frame)
  assert.equal(proveInnAmbushCountercastSteps(approach(2), cast, 2), null)
  const [first, second] = approach(0)
  assert.equal(proveInnAmbushCountercastSteps([first, { ...second, frame: 1 }], cast, 2), null)
  assert.equal(proveInnAmbushCountercastSteps([first, { ...second, x: 115 }], cast, 2), null)
  assert.equal(proveInnAmbushCountercastSteps([first, { ...second, atMs: 485 }], cast, 2), null)
  assert.equal(proveInnAmbushCountercastSteps([first, { ...second, order: 12 }], cast, 2), null)
})

test('022 requires the original confirmation-to-step timing and painted gait in both hall approaches', () => {
  const pages = [
    { ids: ['dlg.976'], confirmedAtMs: 1000 },
    { ids: ['dlg.979'], atMs: 1650 },
    { ids: ['dlg.990'], confirmedAtMs: 2000 },
    { ids: ['dlg.993'], atMs: 2550 },
  ]
  function line(atMs, position, frame, visible = false) {
    return {
      id: atMs,
      atMs,
      lit: true,
      effects: {},
      world: { scene: 's003', cover: [], camera: [position[0] - 160, position[1] - 112] },
      slots: [],
      marks: visible ? [['text', 'test marker']] : [],
      cast: [
        {
          id: 'party',
          asset: 2,
          facing: 'left',
          position,
          frame,
          rect: [position[0] - 11, position[1] - 46, 22, 50],
        },
      ],
    }
  }
  const frames = [
    line(1000, [1152, 1696], 3, true),
    line(1100, [1152, 1696], 3),
    ...[5, 3, 4, 3].map((frame, i) => line(1200 + 100 * i, [1144 - 8 * i, 1692 - 4 * i], frame)),
    line(1600, [1120, 1680], 3, true),
    line(2000, [1120, 1680], 3, true),
    ...[4, 3, 5, 3].map((frame, i) => line(2100 + 100 * i, [1112 - 8 * i, 1676 - 4 * i], frame)),
    line(2500, [1088, 1664], 3, true),
  ]
  function review(rows, native) {
    const findings = []
    const walks = inspectInnAmbushPartyWalks(
      rows,
      pages,
      (issue, _, info) => findings.push([issue, info.id]),
      native,
    )
    return { findings, gestures: walks.map(({ frameSequence }) => frameSequence) }
  }
  function opposite(row) {
    const { position, frame } = row.cast[0]
    return frame === 4 || frame === 5 ? line(row.atMs, position, 9 - frame) : row
  }
  assert.deepEqual(review(frames), {
    findings: [],
    gestures: [
      [5, 3, 4, 3],
      [4, 3, 5, 3],
    ],
  })
  assert.deepEqual(review(frames.map(opposite)), {
    findings: [],
    gestures: [
      [4, 3, 5, 3],
      [5, 3, 4, 3],
    ],
  })
  const latePaints = new Map([
    [1100, 1116],
    [1200, 1232],
    [1300, 1335],
    [1400, 1436],
    [1500, 1534],
  ])
  const delayed = frames.map((row) => ({ ...row, atMs: latePaints.get(row.id) ?? row.atMs }))
  assert.deepEqual(review(delayed), review(frames))
  const lateBoth = frames.map((row) => {
    if (row.id === 1100) return { ...row, atMs: 1127 }
    return row.id >= 1200 && row.id <= 1500 ? { ...row, atMs: row.atMs + 46 } : row
  })
  const owner = { runId: 78, scene: 's003', sceneVisit: 5 }
  const atCommand = (phase, order, index, atMs, command) => ({
    ...owner,
    phase,
    order,
    atMs,
    occurrence: {
      id: index,
      path: ['initial', 0, 'call:yuhang-inn-miao-ambush', index],
      command: { kind: 'leaf', command },
    },
  })
  const wait = (phase, order, index, atMs, now) => ({
    ...atCommand(phase, order, index, atMs, { kind: 'wait', ms: 100 }),
    ms: 100,
    waitId: index,
    clock: { now },
    reason: 'deadline',
  })
  const native = {
    owner,
    inputs: [{ key: 'Enter', type: 'keydown', atMs: 1012, order: 1 }],
    causes: [
      {
        ...atCommand('dialogue', 2, 43, 1016, {
          kind: 'dialog',
          cue: { rows: [{ text: 'dlg.976' }] },
        }),
        source: 'advance',
      },
      wait('wait-start', 3, 44, 1016, 1014),
      wait('wait-end', 4, 44, 1116, 1114),
      atCommand('leaf-completed', 5, 45, 1116, { kind: 'clearDialog' }),
      wait('wait-start', 6, 46, 1116, 1114),
      wait('wait-end', 7, 46, 1233, 1230.6),
      atCommand('leaf-completed', 8, 47, 1234, { kind: 'nudgeParty', dx: -8, dy: -4, layer: 0 }),
    ],
  }
  assert.deepEqual(review(lateBoth, native), review(frames))
  assert.deepEqual(review(lateBoth).findings, [
    ['wrong-xiaoyao-scripted-footfall-or-gait', '2755-1'],
  ])
  const skippedWait = { ...native, causes: native.causes.filter(({ order }) => order !== 7) }
  assert.deepEqual(review(lateBoth, skippedWait), review(lateBoth))
  const nextDraw = new Map([
    [2100, 2128],
    [2200, 2244],
    [2300, 2361],
    [2400, 2478],
  ])
  assert.deepEqual(
    review(frames.map((row) => ({ ...row, atMs: nextDraw.get(row.id) ?? row.atMs }))),
    review(frames),
  )
  const slowed = delayed.map((row) =>
    row.id >= 1300 && row.id <= 1500 ? { ...row, atMs: row.atMs + 40 } : row,
  )
  assert(
    review(slowed).findings.some(
      ([name, id]) => name === 'wrong-xiaoyao-neighboring-footfall-cadence' && id === 2755,
    ),
  )
  const same = frames.map((row) => (row.atMs > 2000 ? opposite(row) : row))
  assert.deepEqual(review(same).findings, [
    ['xiaoyao-walks-did-not-alternate-native-starting-foot', 2813],
  ])
  const repeatedFoot = frames.map((row) => (row.id === 1400 ? opposite(row) : row))
  assert.deepEqual(review(repeatedFoot).findings, [['wrong-xiaoyao-scripted-gait-phase', 2755]])
  const stood = frames.map((row) => (row.id === 1200 ? line(1200, [1144, 1692], 3) : row))
  assert.deepEqual(review(stood).findings, [['wrong-xiaoyao-scripted-gait-phase', 2755]])
  const skipped = frames.filter(({ id }) => id !== 1300)
  assert(
    review(skipped).findings.some(
      ([name, id]) => name === 'wrong-xiaoyao-scripted-footfall-or-gait' && id === '2755-2',
    ),
  )
  const early = frames.map((row) =>
    row.id >= 1100 && row.id <= 1500 ? { ...row, atMs: row.atMs - 80 } : row,
  )
  assert(
    review(early).findings.some(
      ([issue, id]) => issue === 'wrong-first-xiaoyao-clearance-pose-or-clock' && id === 2755,
    ),
  )
  const old = line(2016, [1120, 1680], 3)
  const wrong = frames.map((row) => (row.id === 2100 ? line(2032, [1112, 1676], 3) : row))
  wrong.splice(
    wrong.findIndex(({ id }) => id === 2032),
    0,
    old,
  )
  assert(
    review(wrong).findings.some(
      ([issue, id]) => issue === 'wrong-xiaoyao-scripted-footfall-or-gait' && id === '2813-1',
    ),
  )
})

test('022 recomputes the escort hit from each save and rejects an incorrect recorded HP change', () => {
  const enemy = { id: 'enemy-495', level: 2, attackStrength: 0, equivalentItemRate: 0 }
  const ids = [196, 225, 208, 166, 235, 249]
  const bonuses = [1, 2, 3, 0, 1, 2]
  const itemDefense = new Map(ids.map((id, i) => [String(id), bonuses[i]]))
  function input(engine, lostHp) {
    const game = engine === 'game'
    const [base, hp, speed] = game ? [38, 180, 33] : [37, 178, 34]
    const id = 'li-xiaoyao'
    const prior = game
      ? {
          gs: {
            partyMembers: [0, 1],
            rgPlayerStatus: [Array(9).fill(0)],
            PlayerRolesRuntime: {
              rgwLevel: [3],
              rgwHP: [hp],
              rgwDefense: [base],
              rgwDexterity: [speed],
              rgwEquipment: ids.map((value) => [value]),
            },
            rgEquipmentEffect: [...bonuses, 0].map((value) => ({ rgwDefense: [value] })),
          },
        }
      : {
          world: {
            party: [
              {
                id,
                level: 3,
                hp,
                defense: base,
                speed,
                equipment: Object.fromEntries(
                  ['head', 'cloak', 'body', 'weapon', 'feet', 'accessory'].map((part, i) => [
                    part,
                    String(ids[i]),
                  ]),
                ),
              },
            ],
          },
        }
    const player = { id, hp, mp: 123, defending: false }
    const enemySlots = [{ id: enemy.id }]
    function action(order, side, slot, command, target, itemId) {
      return {
        kind: 'action',
        order,
        atMs: order * 100,
        turn: 1,
        slots: enemySlots,
        party: [player],
        actor: { idx: slot, isEnemy: side === 'enemy' },
        action: game
          ? {
              type: command === 'throw' ? 'throw-item' : command,
              target: target ?? -1,
              actionId: itemId,
            }
          : { kind: command, side, idx: slot, itemId, targetPlayerIdx: target ?? undefined },
      }
    }
    const hit = action(10, 'enemy', 0, 'attack', 0)
    hit.before = [player]
    hit.party = [{ ...player, hp: hp - lostHp }]
    if (!game) Object.assign(hit.action, { blocked: false, damage: lostHp })
    const draws = [
      0.4713440854102373, 0.34795377077534795, 0.788090466754511, 0.26931215287186205,
      0.7522085881792009,
    ]
    const events = [
      { kind: 'prepared', players: [{ id, hp, defense: base + 9 }], order: 0 },
      action(1, 'player', 1, 'throw', null, '71'),
      action(2, 'player', 0, 'throw', null, '70'),
      action(3, 'enemy', 1, 'attack', 1),
      action(4, 'enemy', 1, 'attack', 1),
      ...draws.map((value, i) => ({ kind: 'rng', order: 5 + i, value })),
      hit,
    ]
    return { prior, engine, events, enemy, itemDefense }
  }
  const game = proveInnAmbushEscortHit(input('game', 12))
  const reforge = proveInnAmbushEscortHit(input('reforge', 13))
  assert.deepEqual(
    [game.target.equipped, game.expected, game.beforeHp, game.afterHp],
    [47, 12, 180, 168],
  )
  assert.deepEqual(
    [reforge.target.equipped, reforge.expected, reforge.beforeHp, reforge.afterHp],
    [46, 13, 178, 165],
  )
  assert.throws(() => proveInnAmbushEscortHit(input('reforge', 12)), /must lose 13 at defense 46/u)
})

test('022 flags the first visible wrong bedroom, even if it is corrected on the next paint', () => {
  const target = { scene: 's001', position: [720, 328], facing: 'up', music: 24 }
  const scene = { scene: 's001', map: 'map-012', camera: [560, 216], cover: [] }
  function frame(id, properties) {
    return {
      id,
      atMs: 100 * id,
      effects: { music: 24 },
      slots: [],
      marks: [],
      cast: [],
      ...properties,
    }
  }
  const first = frame(1, {
    world: scene,
    black: false,
    lit: true,
    fading: true,
    cast: [
      {
        id: 'party',
        position: target.position,
        facing: 'up',
        rect: [709, 282, 22, 50],
        drawOrder: 0,
      },
    ],
  })
  const rows = [
    frame(0, { world: { scene: 's003', cover: [], camera: [992, 1584] }, black: true }),
    first,
    { ...first, id: 2, atMs: 200, fading: false },
  ]
  const findings = []
  const record = (issue, row) => findings.push([issue, row?.id])
  assert.equal(inspectInnAmbushReveal(rows, 0, 300, target, record).reveal.frame, 1)
  assert.deepEqual(findings, [])
  const earlier = {
    ...first,
    world: { ...scene, camera: [1040, 248] },
    cast: [{ ...first.cast[0], position: [1200, 360], facing: 'left' }],
    effects: { music: 30 },
  }
  inspectInnAmbushReveal([rows[0], earlier, rows[2]], 0, 300, target, record)
  assert.deepEqual(findings, [['wrong-first-visible-world-after-blackout', 1]])
})

test('022 measures the bedroom curtain from native scene preparation through actual painted frames', () => {
  const bedroom = { black: { frame: 0 }, settled: { frame: 9 } }
  const opensAt = 1000
  const wallOrigin = opensAt + 31000
  const nativeFrames = [33, 83, 166, 250, 333, 416, 500, 550, 616]
  const draws = nativeFrames.map((elapsed, index) => ({
    atMs: wallOrigin + elapsed + (index === 0 ? 54 : 7),
    renderId: index + 1,
    clock: { now: opensAt + elapsed },
  }))
  const rows = nativeFrames.map((elapsed, index) => {
    const level = Math.min(1, elapsed / 600)
    return {
      id: draws[index].renderId,
      atMs: draws[index].atMs + 2,
      world: { scene: 's001' },
      painted: true,
      fading: level < 1,
      image: { luma: Buffer.from([Math.round(255 * level)]) },
      effects: { paletteFade: 1 - level },
    }
  })
  const start = { order: 57, atMs: wallOrigin + 25, clock: { now: opensAt } }
  function review(frames, commit = start) {
    const findings = []
    const clock = inspectInnAmbushBedroomFadeClock(
      frames,
      bedroom,
      { engine: 'reforge', start: commit, draws },
      (issue) => findings.push(issue),
    )
    return { findings, clock }
  }
  const { findings, clock } = review(rows)
  assert.deepEqual(findings, [])
  assert.deepEqual(
    [clock.startOrder, clock.beganAt, clock.rampAt, clock.fullAt, clock.curtain.settledDraw],
    [57, 1000, 550, 616, 9],
  )
  assert.deepEqual(review(rows, null).findings, ['missing-upstairs-native-fade-clock'])
  const bleed = rows.map((row) =>
    row.id === 4 ? { ...row, image: { luma: Buffer.from([130]) } } : row,
  )
  // The pixels remain monotone, but they disagree with the active curtain.
  assert.deepEqual(review(bleed).findings, ['wrong-upstairs-composite-fade-cadence'])
  assert.deepEqual(review(rows.filter(({ id }) => id !== 4)).findings, [
    'wrong-upstairs-composite-fade-cadence',
  ])
})

test('022 rejects a retained dialogue that is still in state but loses the actual drawn slot for one frame', () => {
  const groups = sourceDialogueGroups(commands, [{ scene: 's003', first: 2829, last: 2836 }])
  const pages = groups.map((group, i) => ({
    atMs: 120 + i * 80,
    readyFrame: i * 2,
    sampledFrame: i * 2 + 1,
    text: group.rows.map(({ text }) => text).join('\n'),
    ids: group.rows.map(({ id }) => id),
    scene: 's003',
  }))
  const visual = (group) => {
    const top = group.slot === 'top'
    const [x, y, titleX, cx, cy] = top ? [96, 26, 80, 48, 55] : [20, 126, 4, 270, 144]
    const [w, h] = [80, 94]
    return [
      ['portrait', group.portrait, cx - w / 2, cy - h / 2, w, h],
      ['title', `${group.speaker}：`, titleX, y - 18],
      ...group.rows.map(({ text }, i) => ['text', text, x, y + i * 18]),
    ]
  }
  const slot = (group) => ({
    slot: group.slot,
    portrait: group.portrait,
    portraitLayout: true,
    speaker: group.speaker,
    lines: group.rows.map(({ text }) => text),
    ids: group.rows.map(({ id }) => id),
  })
  const [first, second] = groups
  const oldCursor = ['cursor', 0, 228, 144]
  const currentCursor = ['cursor', 0, 304, 44]
  const rows = [
    {
      id: 0,
      atMs: 100,
      dialogueWait: 'bottom',
      slots: [slot(first)],
      marks: [...visual(first), oldCursor],
    },
    {
      id: 1,
      atMs: 110,
      dialogueWait: 'bottom',
      slots: [slot(first)],
      marks: [...visual(first), oldCursor],
    },
    {
      id: 2,
      atMs: 150,
      dialogueWait: 'top',
      slots: [slot(first), slot(second)],
      marks: [...visual(first), ...visual(second), currentCursor],
    },
    {
      id: 3,
      atMs: 190,
      dialogueWait: 'top',
      slots: [slot(first), slot(second)],
      marks: [...visual(first), ...visual(second), currentCursor],
    },
  ]
  const confirmations = [
    { atMs: 121, key: 'Enter' },
    { atMs: 201, key: 'Enter' },
  ]
  const run = (recording, samples = pages) => {
    const findings = []
    inspectInnAmbushDialogue(
      recording.map((row) => ({
        ...row,
        cast: [],
        black: false,
        effects: {},
        backdropBlack: false,
        world: { scene: 's003', cover: [] },
      })),
      samples,
      groups,
      commands,
      confirmations,
      'reforge',
      {},
      (issue, row) => findings.push([issue, row?.id]),
    )
    return findings
  }
  assert.deepEqual(run(rows), [])
  assert.deepEqual(run(rows.with(2, { ...rows[2], marks: [...rows[2].marks, oldCursor] })), [
    ['wrong-painted-dialogue-layout', 2],
  ])
  assert.deepEqual(run(rows, [pages[0], { ...pages[1], sampledFrame: 2 }]), [
    ['dialogue-page-not-confirmed-once', 3],
  ])
  assert.deepEqual(run(rows, [{ ...pages[0], atMs: 111 }, pages[1]]), [
    ['dialogue-page-not-confirmed-once', 1],
  ])
  assert.deepEqual(run(rows.with(2, { ...rows[2], marks: visual(second) })), [
    ['wrong-retained-dialogue-slots', 2],
    ['wrong-painted-dialogue-layout', 2],
  ])
  const repaint = { ...rows[3], id: 4, atMs: 200.5 }
  assert.deepEqual(run([...rows, repaint]), [])
  assert.deepEqual(run([...rows, { ...repaint, marks: visual(first) }]), [
    ['wrong-painted-dialogue-layout', 4],
  ])
})

test('028 switching the fortune teller script clears the prior speaker even without a blank frame', () => {
  const groups = sourceDialogueGroups(commands, [{ scene: 's023', first: 6932, last: 6938 }])
  // Game submissions 417 and 422. No portrait, one line per page.
  const draws = [
    ['bottom', '李逍遥∶', '你不是说不灵免钱吗？', 126, 204],
    ['top', '算命仙∶', '唉～  贫道说的都是真话', 26, 220],
  ].map(([slot, speaker, text, y, x], i) => ({
    id: [417, 422][i],
    atMs: [100, 200][i],
    dialogueWait: slot,
    slots: [{ slot, speaker, portrait: null, portraitLayout: false, lines: [text] }],
    marks: [
      ['title', speaker, 12, y - 18],
      ['text', text, 44, y],
      ['cursor', 0, x, y],
    ],
    cast: [],
    effects: {},
    backdropBlack: false,
    world: { scene: 's023', cover: [] },
  }))
  const pages = draws.map(({ id, atMs, slots }) => ({
    atMs: atMs + 10,
    readyFrame: id,
    sampledFrame: id,
    text: slots[0].lines[0],
  }))
  function run(rows) {
    const found = []
    inspectInnAmbushDialogue(
      rows,
      pages,
      groups,
      commands,
      [{ atMs: 115 }, { atMs: 215 }],
      'game',
      {},
      (issue, row) => found.push([issue, row?.id]),
    )
    return found
  }
  assert.deepEqual(run(draws), [])
  const [prior, current] = draws
  assert.deepEqual(
    run([
      prior,
      {
        ...current,
        slots: [...prior.slots, ...current.slots],
        marks: [...prior.marks.slice(0, -1), ...current.marks],
      },
    ]),
    [
      ['wrong-retained-dialogue-slots', 422],
      ['wrong-painted-dialogue-layout', 422],
    ],
  )
})
