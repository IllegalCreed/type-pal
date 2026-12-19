import assert from 'node:assert/strict'
import { unitCommand } from './inn-ambush-compare.mjs'
import {
  bindBattleSounds,
  partyStats,
  stock,
  verifyEntryBands,
  verifyEntryClear,
} from './suzhou-battle-contract.mjs'
import { proveRescueHits } from './suzhou-rescue-hits.mjs'

const party = ['li-xiaoyao', 'zhao-linger']
const enemies = ['enemy-454', 'enemy-443']
const where = [91, 36, 0]
const ordered = (...events) =>
  assert(
    events.every((e, i) => e && (!i || e.order > events[i - 1].order)),
    'rescue battle event order',
  )

function opening(report, { commands, groups, body }, of, one, game) {
  const triggers = of('trigger')
  assert.deepEqual(
    triggers.map((t) => [t.scene, t.owner, t.position]),
    [
      ['s021', 'e403', [92, 33, 0]],
      ['s021', 'e403', [90, 30, 0]],
    ],
  )
  const ops = of('script-op')
  const calls = ops.filter((t) => (game ? t.opcode === 7 : t.op === 'startBattle'))
  assert.equal(calls.length, 1)
  const [call] = calls
  const prepared = one('prepared'),
    menu = one('command-menu-drawn'),
    won = one('battle-finished')
  const source = verifyEntryBands(of, one, menu)
  ordered(
    ...triggers,
    call,
    prepared,
    menu,
    of('command')[0],
    of('action').at(-1),
    one('victory-summary-drawn'),
    won,
  )
  assert.deepEqual(
    [
      prepared.boss,
      prepared.auto,
      menu.turn,
      game ? prepared.field : one('field').fieldId,
      prepared.music,
    ],
    [true, false, 1, 7, game ? 37 : 'music.pal.037'],
  )
  assert.deepEqual(commands[5950].operands, [22, 41075, 0])
  assert.equal(won.result, game ? 'won' : 'victory')
  const invocation = body.findIndex((c) => c.kind === 'startBattle')
  const path = ['initial', invocation]
  if (game) {
    assert.deepEqual(
      triggers.map((t) => t.ip),
      [5818, 5948],
    )
    assert.deepEqual(
      [call.ip, call.operands, one('battle-caller').enemyTeamId],
      [5950, commands[5950].operands, 22],
    )
    assert.deepEqual(
      prepared.slots,
      enemies.map((id) => ({ id, hp: 420 })),
    )
    assert.deepEqual(
      [prepared.resume, won.continuation, won.gameOver],
      [{ lost: 41075, won: 5951 }, 5951, false],
    )
    assert.equal(ops.find((t) => t.order > won.order)?.ip, 5951)
  } else {
    assert.deepEqual([call.path, prepared.team, won.slots], [path, 'team-22', enemies])
    const result = one('script-result')
    assert.deepEqual([result.path, result.arm], [path, 'none'])
    ordered(
      won,
      result,
      ops.find((t) => t.order > result.order),
    )
  }
  const groupsInBattle = groups[1]
  assert.deepEqual(
    groupsInBattle.map((g) => [g.slot, g.portrait, g.speaker, g.rows.map((t) => t.id)]),
    [
      ['bottom', 9, null, ['dlg.13139', 'dlg.13140']],
      ['top', 11, null, ['dlg.13141', 'dlg.13142']],
      ['bottom', 1, null, ['dlg.13143']],
      ['top', 17, null, ['dlg.13144']],
    ],
  )
  // The four pages are encounter-only and must complete before the first command.
  assert.equal(report.battlePages.length, 4)
  let previous = one('entry-complete').atMs
  for (const [i, page] of report.battlePages.entries()) {
    const { rows } = groupsInBattle[i]
    assert.deepEqual([page.text, page.speaker], [rows.map((t) => t.text).join('\n'), null])
    if (!game)
      assert.deepEqual(
        page.ids,
        rows.map((t) => t.id),
      )
    assert(previous < page.atMs && page.atMs < menu.atMs, 'rescue dialogue outside opening')
    previous = page.atMs
  }
  return { menu, won, prepared, source, path }
}

function inspectRoundInputs(r, of, game) {
  const commands = of('command').map((t) => unitCommand(t.turn, t.slot, t.action, game))
  // Both roles choose a spell. The sixth round ends before Li can cast.
  const plan = Array.from({ length: 12 }, (_, i) => ({
    turn: 1 + Math.floor(i / 2),
    actorId: party[i % 2],
    kind: 'cast',
    itemId: null,
    skillId: i % 2 ? '327' : '345',
    target: i < 6 ? 0 : 1,
  }))
  assert.deepEqual(commands, plan)
  assert.deepEqual(
    r.battlePlan,
    plan.map(({ turn, actorId, kind, skillId, target }) => ({
      turn,
      actorId,
      kind,
      skillId,
      targetSide: 'enemy',
      targetId: `${enemies[target]}@${target}`,
    })),
  )
  return commands
}

function inspectActions(of, game, initial) {
  const actions = of('action').map(({ turn, actor, action, slots, party: players }) => {
    assert.deepEqual(
      slots.filter(Boolean).map((s) => s.id),
      enemies,
    )
    assert.deepEqual(
      players.map((p) => p.id),
      party,
    )
    const side = game ? (actor.isEnemy ? 'enemy' : 'player') : action.side
    const skill =
      action.type === 'attack' || action.kind === 'attack'
        ? 'attack'
        : String(action.skillId ?? action.actionId)
    return {
      turn,
      side,
      index: game ? actor.idx : action.idx,
      skill,
      target: action.target ?? action.targetEnemyIdx ?? action.targetPlayerIdx,
      hp: slots.slice(0, 2).map((e) => e.hp),
      party: players.map(({ hp, mp }, i) => [hp - initial[i][1], mp - initial[i][2]]),
    }
  })
  assert.equal(actions.length, 23)
  const spells = actions.filter((t) => t.side === 'player')
  assert.deepEqual(
    spells.map((t) => [t.turn, t.index, t.skill, t.target]),
    Array.from({ length: 11 }, (_, i) => [
      1 + Math.floor(i / 2),
      1 - (i % 2),
      i % 2 ? '345' : '327',
      i < 6 ? 0 : 1,
    ]),
  )
  return actions
}

function inspectReferenceHp(aligned) {
  assert.deepEqual(
    aligned.filter((action) => action.side === 'player').map((t) => t.hp),
    [
      [338, 420],
      [256, 420],
      [174, 420],
      [93, 420],
      [10, 420],
      [0, 420],
      [0, 299],
      [0, 218],
      [0, 97],
      [0, 17],
      [0, 0],
    ],
  )
}

function savedParty(save) {
  if (save.world)
    return save.world.party.map(({ id, hp, mp, maxHP, maxMP, level, exp, equipment }) => ({
      id,
      hp,
      mp,
      maxHP,
      maxMP,
      level,
      exp,
      weapon: equipment.weapon,
    }))
  const { PlayerRolesRuntime: p, Exp, partyMembers } = save.gs
  assert.deepEqual(partyMembers, [0, 1])
  return party.map((id, i) => ({
    id,
    hp: p.rgwHP[i],
    mp: p.rgwMP[i],
    maxHP: p.rgwMaxHP[i],
    maxMP: p.rgwMaxMP[i],
    level: p.rgwLevel[i],
    exp: Exp.rgPrimaryExp[i].wExp,
    weapon: String(p.rgwEquipment[3][i]),
  }))
}

const spellBook = (save) =>
  save.world
    ? party.map((id) => save.world.learnedSkills[id])
    : party.map((_, i) =>
        save.gs.PlayerRolesRuntime.rgwMagic
          .map((x) => x[i])
          .filter(Boolean)
          .map(String),
      )
const hiddenStats = [
  ['maxHP', 'rgHealthExp'],
  ['maxMP', 'rgMagicExp'],
  ['attack', 'rgAttackExp'],
  ['magicAttack', 'rgMagicPowerExp'],
  ['defense', 'rgDefenseExp'],
  ['speed', 'rgDexterityExp'],
  ['luck', 'rgFleeExp'],
]
function hiddenGrowth(save) {
  return party.map((_, i) =>
    hiddenStats.map(([stat, key]) => {
      if (save.world) {
        const { level, exp } = save.world.party[i].hiddenExp[stat]
        return [level, exp]
      }
      const { wLevel, wExp } = save.gs.Exp[key][i]
      return [wLevel, wExp]
    }),
  )
}

function inspectSettlement({ r, prior, save, game, initial, won, of, one, inherited }) {
  const reward = one('victory-summary-drawn')
  assert.deepEqual([reward.exp, reward.cash], [45, 95])
  assert.deepEqual(
    r.settlement.map(({ index, kind }) => [index, kind]),
    [
      [0, 'exp-cash'],
      [1, game ? 'hidden-exp-up' : 'hidden-up'],
    ],
  )
  const finalStats = partyStats(save)
  const gains = finalStats.map((v, i) => v.map((n, j) => n - initial[i][j]))
  assert.deepEqual(gains, [
    [0, 0, 2, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ])
  const hidden = hiddenGrowth(save)
  assert.deepEqual(
    hidden.map((h) => [h[1], h[3]]),
    [
      [
        [5, 42],
        [3, 79],
      ],
      [
        [6, 83],
        [5, 138],
      ],
    ],
  )
  const startParty = savedParty(prior)
  const healed = startParty.map((p, i) => ({
    ...p,
    exp: p.exp + reward.exp,
    maxMP: finalStats[i][2],
    mp: finalStats[i][2],
  }))
  assert.deepEqual(
    startParty.map((p) => [p.level, p.exp, p.weapon]),
    [
      [5, 124, '168'],
      [6, 149, '170'],
    ],
  )
  const equipment = (s) =>
    game ? s.gs.PlayerRolesRuntime.rgwEquipment : s.world.party.map((p) => p.equipment)
  assert.deepEqual(equipment(save), equipment(prior))
  const money = (s) => (game ? s.gs.dwCash : s.world.money)
  assert.deepEqual([money(prior), won.cash, money(save)], [1988, 2083, 2083])
  assert.deepEqual(won.inventory, stock(prior))
  assert.deepEqual(won.inventory, stock(save))
  const hive = won.inventory.filter((x) => x.itemId === '115')
  assert.deepEqual(hive, (inherited?.hive ?? !game) ? [{ itemId: '115', count: 1 }] : [])
  // Game samples victory after recovering half the deficit, Reforge just before.
  // Verify both boundaries and rejoin on the first post-battle world paint.
  const last = of('action').at(-1).party
  const spent = healed.map((p, i) => ({ ...p, hp: last[i].hp, mp: last[i].mp }))
  const rested = spent.map((p) => ({
    ...p,
    hp: p.hp + Math.floor((p.maxHP - p.hp) / 2),
    mp: p.mp + Math.floor((p.maxMP - p.mp) / 2),
  }))
  assert.deepEqual(won.party, game ? rested : spent)
  const first = of('paint').find((t) => t.order > won.order && t.surface === 'world')
  assert.deepEqual([first.position, first.party], [[90, 36, 0], [rested[0]]])
  const handoff = one('world-control')
  assert.deepEqual(
    [handoff.position, handoff.party, handoff.cash, handoff.inventory],
    [where, [rested[0]], won.cash, won.inventory],
  )
  // The observer's first 'ready' is a trigger handoff, not the end of the scene.
  const revival = of('scene-route-trigger').find((t) => t.owner === 'e396')
  const restored = of('paint').find((t) => t.order > won.order && t.ready && t.party.length === 2)
  ordered(won, first, handoff, revival, restored)
  const gates = of('scene-route-trigger').filter((t) => t.owner === 'e394')
  if (r.fragment === '026-revival') assert.deepEqual(gates, [])
  else {
    assert.equal(gates.length, 1)
    ordered(restored, gates[0])
  }
  assert.deepEqual([restored.position, restored.party], [where, healed])
  assert.deepEqual(savedParty(save), healed)
  const [li, zhao] = spellBook(prior)
  assert(!zhao.includes('301'))
  assert.deepEqual(spellBook(save), [li, [...zhao, '301']])
  if (game) assert.deepEqual(save.gs.rgObject[454].rgwData, [57, 0, 0, 0, 0, 0, 0])
  return { gains, hidden, hive, finalStats, firstReturn: first.order, restored: restored.order }
}

// Game publishes the action at completion, Reforge at dispatch. Attribute
// the actual blits to that occurrence before comparing their positions.
const casts = {
  327: { lead: 25, chunk: 7, frames: 16, size: [107, 160], sound: 115 },
  345: { lead: 15, chunk: 5, frames: 26, size: [149, 123], sound: 123 },
  388: { chunk: 47, frames: 10, size: [197, 135], sound: 151 },
}
function inspectEffects(raw, effects, sounds, game, actions) {
  for (const [i, a] of actions.entries()) {
    const within = (t) =>
      game
        ? t.order > (raw[i - 1]?.order ?? -1) && t.order < raw[i].order
        : t.order > raw[i].order && t.order < (raw[i + 1]?.order ?? Infinity)
    const draws = effects.filter(within)
    const { lead, chunk, frames, size, sound } = casts[a.skill] ?? {}
    if (a.skill === 'attack') {
      assert.equal(draws.length, 0)
      continue
    }
    const prefix = lead === undefined ? 0 : 10
    const label = `${game ? 'game' : 'reforge'} turn ${a.turn} action ${i + 1} skill ${a.skill}`
    for (let j = 0; j < prefix + frames; j++) {
      const t = draws[j]
      const expected = j < prefix ? lead + j : j - prefix
      assert(t, `${label} ended before effect frame ${expected}`)
      const prev = draws[j - 1]
      const gap = prev
        ? ` after #${prev.order} frame ${prev.frame} (+${(t.atMs - prev.atMs).toFixed(1)} ms)`
        : ''
      assert.equal(
        t.frame,
        expected,
        `${label} #${t.order} expected frame ${expected}, drew ${t.frame}${gap}`,
      )
      if (j < prefix) assert.equal(t.action, 'physical')
      else assert.deepEqual(game ? t.source : t.size, game ? chunk : size)
    }
    assert.equal(draws.length, prefix + frames, `${label} extra effect draws`)
    assert.equal(sounds.filter((t) => t.asset === sound && within(t)).length, 1)
  }
}

function inspectFighters(fighters, game) {
  const shape = (t) => [t.side, t.slot, t.frame, t.x, t.y, t.size]
  // One indexed dither in Game, a continuous opacity ramp in Reforge.
  for (const slot of [0, 1]) {
    const actor = fighters.filter((t) => t.side === 'enemy' && t.slot === slot)
    const fade = actor.filter((t) => t.fading)
    assert(fade.length > 0 && actor.indexOf(fade[0]) === actor.length - fade.length)
    for (const t of fade) assert.deepEqual(shape(t), shape(actor[0]))
    assert.equal(fade[0].alpha, null)
    if (game) assert.equal(fade.length, 1)
    else {
      const opacity = fade.map((t) => t.alpha ?? 1)
      assert(opacity.every((n, i) => n >= 0 && (!i || n < opacity[i - 1])))
      assert(opacity.at(-1) < 0.05 && Math.abs(fade.at(-1).atMs - fade[0].atMs - 1152) < 65)
    }
  }
  return fighters.filter((t) => !t.fading).map(shape)
}

function inspectPresentation(of, game, actions, beforeGate, { requests, sounds }) {
  const effects = of('effect-drawn')
  inspectEffects(of('action'), effects, sounds, game, actions)
  const fighters = inspectFighters(of('fighter-drawn'), game)
  const music = of('music-start')
  assert.deepEqual(
    music.map((t) => t.track),
    [...(game ? [4] : []), 71, 37, 2, 71, ...(beforeGate ? [] : [50])],
  )
  assert(music.every((t) => t.context === 'running'))
  assert.deepEqual(
    sounds.slice(-4).map((t) => t.asset),
    [43, 14, 93, 263],
  )
  // This route expects the second consecutive 409 request while the
  // previous clip is still playing. A late replay must remain a mismatch.
  assert.deepEqual(
    sounds.map((t) => t.cue),
    requests
      .filter((t, i) => !(t.asset === 409 && requests[i - 1]?.asset === 409))
      .map((t) => t.cue),
  )
  const point = (t) => [t.frame, t.x, t.y]
  const samples = {
    rng: of('rng').map((t) => t.value),
    effects: effects.map(point),
    boss: of('boss-frame').map((t) => [t.slot, ...point(t)]),
    fighters,
    sounds: sounds.map((t) => [t.asset, t.frames]),
    requested: requests.map((t) => t.asset),
  }
  const counts = Object.fromEntries(Object.entries(samples).map(([k, v]) => [k, v.length]))
  assert.deepEqual(counts, {
    rng: 95,
    effects: 346,
    boss: 188,
    fighters: 256,
    sounds: 42,
    requested: 46,
  })
  return { samples, counts }
}

export function verifyRescueBattle(r, recording, save, story, original, facts, inherited) {
  const game = r.engine === 'game'
  assert.deepEqual(
    [recording.engine, recording.seed, recording.overflow, recording.errors],
    [r.engine, 4, false, []],
  )
  const of = (kind) => recording.events.filter((t) => t.kind === kind)
  const one = (kind) => {
    const matches = of(kind)
    assert.equal(matches.length, 1, kind)
    return matches[0]
  }
  const { menu, won, prepared, source, path } = opening(r, facts, of, one, game)
  const entryClear = game
    ? undefined
    : verifyEntryClear(
        story.causes,
        source,
        path,
        [['top', 'retained', ['dlg.2103'], null]],
        ['initial', path[1] - 1],
      )
  const prior = JSON.parse(original)
  const initial = partyStats(prior)
  // The rebuilt native 025 checkpoint carries the actual level roll from 017.
  assert.deepEqual(initial, [
    inherited?.leader ?? [5, 206, game ? 146 : 147, game ? 52 : 53, 41, 43, 37, 40],
    [6, 251, 253, 25, 69, 30, 57, 20],
  ])
  assert.deepEqual(
    prepared.players.map((p) => [p.roleId ?? p.id, p.hp, p.mp]),
    initial.map((stats, i) => [party[i], stats[1], stats[2]]),
  )
  const commands = inspectRoundInputs(r, of, game)
  const actions = inspectActions(of, game, initial)
  const { hits, aligned } = proveRescueHits(of, prior, initial, actions)
  inspectReferenceHp(aligned)
  const { gains, hidden, ...settlement } = inspectSettlement({
    r,
    prior,
    save,
    game,
    initial,
    won,
    of,
    one,
    inherited,
  })
  const { counts, samples } = inspectPresentation(
    of,
    game,
    actions,
    r.fragment === '026-revival',
    bindBattleSounds(recording.events),
  )
  return {
    menu,
    won,
    entryClear,
    initial,
    counts,
    commands,
    actions,
    hits,
    ...settlement,
    shared: {
      ...samples,
      actions: aligned,
      gains,
      hidden,
      inventory: won.inventory.filter((p) => p.itemId !== '115'),
    },
  }
}
