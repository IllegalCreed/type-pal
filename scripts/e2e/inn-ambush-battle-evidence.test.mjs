import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  inspectInnAmbushEffects,
  proveInnAmbushCountercastSteps,
  proveInnAmbushEscortHit,
} from './inn-ambush-battle-evidence.mjs'
import { bindBattleMenu } from './story-battle-menu.mjs'

test('022 classifies the last clearing frame and the first menu frame by their actual submissions', () => {
  const composites = [
    { id: 4337, atMs: 74729.5 },
    { id: 4338, atMs: 74745.8 },
    { id: 4339, atMs: 74766.9 },
  ]
  const menu = bindBattleMenu({ atMs: 74764.2 }, composites)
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
  assert.throws(() => bindBattleMenu({ atMs: 74767 }, composites), /never composited/u)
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
})

test('022 the two countercast steps precede the sound cue and keep the same idle frame', () => {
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
              { id: 'zhao-linger', hp: 240, mp: 240 },
            ],
          },
        }
    const player = { id, hp, mp: 123, defending: false }
    // The second player throws first, then enemy 1 targets her twice before the escort hit.
    const companion = { id: 'zhao-linger', hp: 240, mp: 240 }
    const wounded = { ...companion, hp: 203 }
    const enemySlots = [{ id: enemy.id }, { id: 'enemy-485' }, { id: enemy.id }]
    function action(order, side, slot, command, target, itemId) {
      return {
        kind: 'action',
        order,
        atMs: order * 100,
        turn: 1,
        slots: enemySlots,
        party: [player, order >= 3 ? wounded : companion],
        actor: { idx: slot, isEnemy: side === 'enemy' },
        action: game
          ? {
              type: command === 'throw' ? 'throw-item' : command,
              target: target ?? -1,
              actionId: itemId == null ? undefined : Number(itemId),
            }
          : { kind: command, side, idx: slot, itemId, targetPlayerIdx: target ?? undefined },
      }
    }
    const hit = action(10, 'enemy', 0, 'attack', 0)
    hit.before = [player, wounded]
    hit.party = [{ ...player, hp: hp - lostHp }, wounded]
    if (!game) Object.assign(hit.action, { blocked: false, damage: lostHp })
    const draws = [
      0.4713440854102373, 0.34795377077534795, 0.788090466754511, 0.26931215287186205,
      0.7522085881792009,
    ]
    const events = [
      { kind: 'prepared', players: [{ id, hp, defense: base + 9 }, companion], order: 0 },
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
  assert.throws(() => proveInnAmbushEscortHit(input('game', 13)), /must lose 12 at defense 47/u)
  assert.throws(() => proveInnAmbushEscortHit(input('reforge', 12)), /must lose 13 at defense 46/u)
})
