import assert from 'node:assert/strict'
import { unitCommand } from './inn-ambush-compare.mjs'
import {
  bindBattleSounds,
  partyStats,
  stock,
  verifyEntryBands,
  verifyEntryClear,
} from './suzhou-battle-contract.mjs'
import { START } from './suzhou-encounter-route.mjs'

const { scene } = START
const partyIds = ['li-xiaoyao', 'zhao-linger']
const ending = [
  ['e395', 0, 93, 36],
  ['e397', 0, 93, 34.5],
  ['e400', 0, 94, 33],
  ['e401', 0, 103, 36],
  ['e402', 0, 103, 37],
  ['e403', 2, 93, 33],
  ['e404', 1, 67, -19],
]

// Equal-time cues keep author track order and then the original command order.
function timelineCommands(command, path) {
  const scheduled = []
  for (const track of command.tracks) {
    for (const [cueIndex, cue] of track.cues.entries()) {
      const base = [...path, 'tracks', track.id, 'cues', cueIndex, 'body']
      for (let n = 0; n < (cue.repeat?.count ?? 1); n++) {
        const at = cue.atMs + n * (cue.repeat?.intervalMs ?? 0)
        for (const [j, step] of cue.body.entries())
          scheduled.push({ at, entry: [[...base, j], step.kind] })
      }
    }
  }

  return scheduled.sort((a, b) => a.at - b.at).map((s) => s.entry)
}

function verifyVictoryCommands(ops, game, { commands, body }) {
  if (game) {
    assert.equal(ops.length, 190)
    assert.deepEqual(
      ops.map((e) => e.ip).filter((ip, i, ips) => ip !== ips[i - 1]),
      Array.from({ length: 173 }, (_, i) => 5636 + i),
    )
    for (const e of ops) {
      const c = commands[e.ip]
      assert.equal(e.op, c.op)
      if (c.op === 'raw') assert.deepEqual([e.opcode, e.operands], [c.opcode, c.operands])
      if (c.op === 'showDialog') assert.deepEqual([e.message, e.text], [c.messageIndex, c.text])
    }
    return
  }
  // Expand this victory path from the authored repeat counts and timed
  // tracks. The loss branch is deliberately not part of this recording.
  const expected = []
  for (const [i, command] of body.entries()) {
    const path = ['initial', i]
    expected.push([path, command.kind])
    if (command.kind === 'repeat') {
      for (let n = 0; n < command.count; n++)
        for (const [j, step] of command.body.entries())
          expected.push([[...path, 'body', j], step.kind])
    } else if (command.kind === 'sceneTimeline') {
      expected.push(...timelineCommands(command, path))
    }
  }
  assert.deepEqual(
    ops.map((e) => [e.path, e.op]),
    expected,
  )
}

function verifyActions(of, game, dockStats) {
  const commands = of('command').map((t) => unitCommand(t.turn, t.slot, t.action, game))
  assert.deepEqual(
    commands,
    Array.from({ length: 8 }, (_, i) => ({
      turn: 1 + Math.floor(i / 2),
      actorId: partyIds[i % 2],
      kind: 'cast',
      itemId: null,
      skillId: i % 2 ? '327' : '345',
      target: 0,
    })),
  )
  const actions = of('action').map(({ turn, action, party, slots }) => {
    assert.deepEqual(
      slots.filter(Boolean).map((s) => s.id),
      ['enemy-480'],
    )
    return [
      turn,
      Number(action.skillId ?? action.actionId),
      slots[0].hp,
      action.target ?? action.targetEnemyIdx ?? action.targetPlayerIdx,
      party.map(({ id, hp, mp }, i) => [id, hp - dockStats[i][1], mp - dockStats[i][2]]),
    ]
  })
  assert.deepEqual(
    actions.map((a) => a[1]),
    [360, 360, 327, 345, 327, 360, 360, 345, 360, 327, 360, 345, 327],
  )
  assert.deepEqual(
    actions.map((a) => a[2]),
    [600, 600, 500, 421, 320, 320, 320, 241, 241, 144, 144, 65, 0],
  )

  return { commands, actions }
}

function verifyReward(settlement, won, control, dock, save, finalStats, inherited) {
  assert.deepEqual(
    settlement.map((t) => (t.kind === 'hidden-exp-up' ? 'hidden-up' : t.kind)),
    ['exp-cash', 'level-up', 'hidden-up', 'hidden-up', 'level-up', 'hidden-up'],
  )
  assert.deepEqual(won.party, control.party)
  assert.deepEqual(won.inventory, control.inventory)
  assert.deepEqual(won.inventory, stock(dock))
  assert.deepEqual(won.inventory, stock(save))
  // Native drop in 017 is recorded in the live encounter, not awarded here.
  const hive = won.inventory.filter((p) => p.itemId === '115')
  assert.deepEqual(hive, inherited?.hive ? [{ itemId: '115', count: 1 }] : [])
  assert.deepEqual([control.position, won.cash, control.cash], [[93, 35, 0], 1988, 1988])
  assert.deepEqual(
    control.party.map((p) => [p.id, p.level, p.exp, p.hp, p.maxHP, p.mp, p.maxMP, p.weapon]),
    [
      [
        partyIds[0],
        5,
        124,
        finalStats[0][1],
        finalStats[0][1],
        finalStats[0][2],
        finalStats[0][2],
        '168',
      ],
      [partyIds[1], 6, 149, 251, 251, 253, 253, '170'],
    ],
  )

  return hive
}

function verifyPostBattleActors(actors, game, save) {
  if (game) {
    const { triggerLabel, triggerMode } = save.gs.allEventObjects[404]
    assert.deepEqual([triggerLabel, triggerMode], ['L_5844', 6])
  }
  for (const [id, state, col, row] of ending) {
    const t = actors.find((a) => a.id === id)
    assert.deepEqual([t.state, t.position], [state, [col, row, 0]], id)
    if (game) {
      const event = save.gs.allEventObjects[Number(id.slice(1))]
      assert.deepEqual(
        [event.sState, event.x, event.y],
        [state, 16 * (col - row), 8 * (col + row)],
        id,
      )
    } else assert.equal(save.world.script.entityState[scene][id], state, id)
  }
}

function inspectBattleSamples(of, game, events) {
  const music = of('music-start')
  assert.deepEqual(
    music.map((t) => t.track),
    game ? [4, 71, 37, 2, 71] : [71, 37, 2, 71],
  )
  const { requests, sounds } = bindBattleSounds(events)
  assert.deepEqual(
    sounds.map((t) => t.cue),
    requests.map((t) => t.cue),
  )
  assert(music.every((t) => t.context === 'running'))
  const point = (t) => [t.frame, t.x, t.y]
  const samples = {
    rng: of('rng').map((t) => t.value),
    effects: of('effect-drawn').map(point),
    boss: of('boss-frame').map(point),
    players: of('fighter-drawn')
      .filter((t) => t.side === 'player')
      .map((t) => [t.slot, ...point(t)]),
    sounds: sounds.map((t) => [t.asset, t.frames]),
  }
  const counts = Object.fromEntries(Object.entries(samples).map(([k, v]) => [k, v.length]))
  assert.deepEqual(counts, { rng: 72, effects: 230, boss: 90, players: 84, sounds: 27 })

  return { samples, counts }
}

export function verifyEncounterBattle({ r, recording, save, story, original }, facts, inherited) {
  const { engine } = r,
    game = engine === 'game'
  assert.deepEqual([recording.overflow, recording.errors], [false, []])
  const of = (k) => recording.events.filter((t) => t.kind === k)
  const one = (k) => {
    const a = of(k)
    assert.equal(a.length, 1, k)
    return a[0]
  }
  const first = one('scene-route-trigger'),
    second = one('trigger')
  for (const [event, id, ip] of [
    [first, 'e395', 5628],
    [second, 'e397', 5636],
  ]) {
    assert.deepEqual([event.scene, event.owner, event.position], [scene, id, [95, 36, 0]])
    if (game) assert.equal(event.ip, ip)
  }
  const gap = second.atMs - first.atMs
  assert(gap >= 900 && gap < 1250, 'the replacement actor must trigger once on the same landing')
  const ops = of('script-op')
  verifyVictoryCommands(ops, game, facts)
  const calls = ops.filter((t) => (game ? t.ip === 5721 : t.op === 'startBattle'))
  assert.equal(calls.length, 1)
  if (game) {
    assert.deepEqual(calls[0].operands, [21, 6186, 0])
    assert.deepEqual([ops[0].ip, ops.at(-1).ip, one('battle-caller').enemyTeamId], [5636, 5808, 21])
  } else {
    assert.deepEqual(calls[0].path, ['initial', 40])
    assert.deepEqual(
      ops.filter((t) => t.op === 'sceneTimeline').map((t) => t.path),
      [['initial', 85]],
    )
    assert.deepEqual(ops.at(-1).path, ['initial', 103])
  }
  const prepared = one('prepared'),
    menu = one('command-menu-drawn'),
    won = one('battle-finished'),
    control = one('world-control')
  const sequence = [
    first,
    second,
    calls[0],
    prepared,
    menu,
    one('victory-summary-drawn'),
    won,
    control,
  ]
  assert(sequence.every((t, i) => !i || sequence[i - 1].order < t.order))
  assert.deepEqual(
    [prepared.boss, prepared.auto, game ? prepared.field : one('field').fieldId, prepared.music],
    [true, false, 7, game ? 37 : 'music.pal.037'],
  )
  if (!game) assert.equal(prepared.team, 'team-21')
  const source = verifyEntryBands(of, one, menu)
  assert.equal(won.result, game ? 'won' : 'victory')
  if (game) assert.equal(won.continuation, 5722)
  const dock = JSON.parse(original)
  const dockStats = partyStats(dock)
  assert.deepEqual(dockStats, [
    inherited?.leader ??
      (game ? [4, 193, 129, 47, 33, 40, 35, 38] : [4, 195, 129, 48, 34, 40, 36, 38]),
    [5, 240, 240, 20, 64, 28, 55, 18],
  ])
  const finalStats = partyStats(save)
  const gains = finalStats.map((v, i) => v.map((n, j) => n - dockStats[i][j]))
  assert.deepEqual(gains, [
    [1, 13, 17, 5, 8, 3, 2, 2],
    [1, 11, 13, 5, 5, 2, 2, 2],
  ])
  assert.deepEqual(
    prepared.players.map((p) => [p.roleId ?? p.id, p.hp, p.mp]),
    [
      [partyIds[0], dockStats[0][1], dockStats[0][2]],
      [partyIds[1], 240, 240],
    ],
  )

  const { commands, actions } = verifyActions(of, game, dockStats)
  const hive = verifyReward(r.settlement, won, control, dock, save, finalStats, inherited)
  verifyPostBattleActors(of('paint').at(-1).actors, game, save)
  const { samples, counts } = inspectBattleSamples(of, game, recording.events)
  return {
    menu,
    won,
    entryClear: game
      ? undefined
      : verifyEntryClear(
          story.causes,
          source,
          ['initial', 40],
          [['bottom', 'retained', ['dlg.2020'], 'portrait.pal.018']],
        ),
    dockStats,
    finalStats,
    hive,
    gap,
    counts,
    commands,
    actions,
    shared: {
      ...samples,
      actions,
      gains,
      inventory: won.inventory.filter((p) => p.itemId !== '115'),
    },
  }
}
