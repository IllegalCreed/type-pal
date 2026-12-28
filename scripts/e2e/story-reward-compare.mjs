import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { sha256 } from './browser-journey.mjs'
import { confirm, travel } from './mountain-dialogue.mjs'
import { verifyEntryBands } from './story-battle-entry.mjs'
import { bindBattleMenu } from './story-battle-menu.mjs'
import { presses } from './story-dialogue-paint.mjs'
import { asset, compact } from './story-world-frames.mjs'
import { battleEvents, stock } from './suzhou-battle-contract.mjs'
import { applyExp, heroes, teach } from './suzhou-cave-gains.mjs'
import { askKey } from './yangzhou-visits.mjs'

// Golden toad and black spider have separate encounters and party order.
// Both use a first-menu victory followed by the mandatory L42828 drop.
const reward = 'confirm drawn boss settlement'
const order = (...events) => {
  for (let i = 1; i < events.length; i++)
    assert(events[i - 1].order < events[i].order && events[i - 1].atMs <= events[i].atMs)
}
function dimensions(file) {
  const bytes = readFileSync(file)
  const frame = gunzipSync(bytes)
  let offset = frame.readUInt16LE(0) * 2
  if (frame.readUInt32LE(offset) === 2) offset += 4
  return {
    sha: sha256(bytes),
    width: frame.readUInt16LE(offset),
    height: frame.readUInt16LE(offset + 2),
  }
}

function fighters(ctx, source, of, menu, applied, summary, { ids, files, indices }) {
  const plan = indices.map((role, i) => [
    'player',
    i,
    ...(i ? [256, 152] : [200, 176]),
    ...(role === 0 ? [57, 66] : [61, 61]),
  ])
  for (const [i, { x, y }] of source.positions.layouts[ids.length - 1].entries()) {
    const { sha, width, height } = dimensions(files[i])
    assert.equal(sha, ctx.r.hashes[files[i]])
    const member = source.enemies.find((a) => a.id === ids[i])
    plan.push(['enemy', i, x, y + member.yPosOffset, width, height])
  }
  const draws = of('fighter-drawn')
  let seen = 0
  for (const [side, slot, ...geometry] of plan) {
    const sequence = draws.filter((a) => a.side === side && a.slot === slot)
    seen += sequence.length
    assert(sequence[0]?.order < menu.order)
    assert.deepEqual(
      compact(sequence.map((a) => a.fading)),
      side === 'player' ? [false] : [false, true],
    )
    for (const a of sequence) {
      assert.deepEqual([a.x, a.y, ...a.size, a.frame], [...geometry, 0])
      if (side === 'player') {
        const sprite = indices[slot] === 0 ? 0 : 6
        assert.equal(a.asset, ctx.r.engine === 'game' ? sprite : `player-fighter-${sprite}`)
      }
      if (a.fading) order(applied, a, summary)
    }
  }
  assert.equal(seen, draws.length)
  return plan
}

function assertDrop(one, game, summary, won, start, end, message, { ids, dropSlot }) {
  const begin = one('defeated-script-start'),
    granted = one('defeated-script-end'),
    note = one('defeated-note-drawn')
  assert.deepEqual(
    [begin.id, begin.slot, granted.id, granted.slot, note.text],
    [ids[dropSlot], game ? dropSlot : 0, ids[dropSlot], game ? dropSlot : 0, message],
  )
  order(summary, begin, note)
  if (game) order(granted, won)
  else order(won, begin)
  assert.deepEqual(stock({ world: { inventory: granted.inventory } }), stock(end))
  assert.deepEqual(won.inventory, stock(game ? end : start))
  return note
}
function settlement(ctx, source, of, summary, won, { id, indices, roles, exp, cash }) {
  const { r, rows, save, steps } = ctx
  const game = r.engine === 'game'
  const start = JSON.parse(ctx.original)
  const team = heroes(start, roles, indices)
  const draws = of('rng'),
    learned = []
  let index = 0
  const roll = () => draws[index++].value
  const upgrades = team.flatMap((p, i) =>
    applyExp(p, i, teach(source, p.id, i, indices), exp, source, roll, game, learned, indices),
  )
  assert.equal(index, draws.length)
  const first = game
    ? { kind: 'exp-cash', expGained: exp, cashGained: cash, isBoss: true }
    : { kind: 'exp-cash', exp, cash }
  assert.deepEqual(
    r.settlement.map((q) => q.screen),
    [first, ...upgrades],
  )
  const keys = presses(r, steps.delivered, reward)
  assert.equal(keys.length, r.settlement.length)
  const witnesses = r.settlement.map((screen, i) => {
    assert.equal(screen.index, i)
    assert(summary.atMs <= screen.atMs && screen.atMs <= keys[i].atMs && keys[i].atMs < won.atMs)
    const draw =
      rows.findLast(
        (q) => q.atMs < keys[i].atMs && q.atMs >= screen.atMs && q.effects.battle && !q.black,
      ) ?? rows.findLast((q) => q.atMs <= screen.atMs && q.effects.battle && !q.black)
    assert(draw && draw.atMs >= (keys[i - 1]?.atMs ?? summary.atMs))
    return { id: `${id}-reward-${i}`, frame: draw.id }
  })
  for (const p of team) {
    p.hp += Math.floor((p.maxHP - p.hp) / 2)
    p.mp += Math.floor((p.maxMP - p.mp) / 2)
  }
  assert.deepEqual(heroes(save, roles, indices), team)
  const state = travel(ctx, cash, '152', indices[0] === 2)
  assert.equal(won.cash, state.money)
  return {
    state: { ...state, learned, growth: team.map((p) => [p.id, p.level, p.exp]) },
    witnesses,
  }
}

export function rewardEvidence(ctx, source, spec) {
  const {
    script,
    team,
    field,
    continuation,
    roles,
    indices,
    roster,
    contact,
    cash,
    exp,
    music,
    id,
    pages,
  } = spec
  const ids = roster.map(([i]) => `enemy-${i}`)
  const plan = { ...spec, ids }

  const { r, recording, rows, save, original, steps } = ctx
  const game = r.engine === 'game'
  const { one, of } = battleEvents(recording, r.engine)
  const start = JSON.parse(original)
  const trigger = one('trigger'),
    prep = one('prepared'),
    menu = one('command-menu-drawn')
  const request = one('story-victory-requested'),
    applied = one('story-victory-applied')
  const summary = one('victory-summary-drawn'),
    won = one('battle-finished')
  const entry = verifyEntryBands(of, one, menu)
  order(trigger, entry, prep, menu, request, applied, summary, won)
  assert.deepEqual([trigger.scene, trigger.owner, trigger.position], contact)
  assert.deepEqual(
    [prep.boss, prep.auto, asset(prep.music), menu.turn, won.result],
    [true, false, music, 1, game ? 'won' : 'victory'],
  )
  assert.deepEqual(
    prep.players.map((p) => [p.id ?? p.roleId, p.hp, p.mp]),
    heroes(start, roles, indices).map((p) => [p.id, p.hp, p.mp]),
  )
  assert.deepEqual(
    prep.players.map((p) => p.id ?? p.roleId),
    roles,
  )
  if (game) {
    const caller = one('battle-caller')
    assert.deepEqual(
      [
        trigger.ip,
        caller.enemyTeamId,
        caller.battleFieldId,
        caller.isBoss,
        prep.field,
        prep.resume,
        won.continuation,
      ],
      [script, team, field, true, field, { lost: 41075, won: continuation }, continuation],
    )
    assert.deepEqual(
      prep.slots.filter(Boolean).map((e) => [Number(e.id.slice(6)), e.hp]),
      roster,
    )
  } else
    assert.deepEqual([prep.team, one('field').fieldId, won.slots], [`team-${team}`, field, ids])
  assert.deepEqual(
    [
      request.team,
      request.turn,
      applied.team,
      applied.turn,
      applied.beforeHp,
      applied.afterHp,
      summary.cash,
      summary.exp,
    ],
    [team, 1, team, 1, roster.map(([, hp]) => hp), roster.map(() => 0), cash, exp],
  )
  assert.deepEqual(
    [r.battlePlan, r.battlePages, r.battle.team, r.battle.field, r.battle.settlement, r.outcome],
    [[], [], `team-${team}`, field, r.settlement, 'victory'],
  )
  const { requests, mode, ...receipt } = r.battle.victory
  assert.deepEqual([requests, mode], [[true, false], 'quick-victory'])
  for (const [k, v] of Object.entries(receipt)) assert.deepEqual(v, applied[k])
  assert(
    receipt.requestedAtMs === request.requestedAtMs && receipt.appliedAtMs >= receipt.requestedAtMs,
  )
  for (const k of ['action', 'command', 'effect-drawn', 'drop-sample']) assert.deepEqual(of(k), [])
  const keys = [...steps.delivered.keys()].filter((a) => a.phase !== 'terminal-save')
  assert.deepEqual(
    keys.map((a) => [a.key, a.reason]),
    [
      ...Array(pages).fill([askKey(r.engine), confirm]),
      ...r.settlement.map(() => [askKey(r.engine), reward]),
    ],
  )
  const note = assertDrop(one, game, summary, won, start, save, source.commands[42830].text, plan)
  const { frame } = bindBattleMenu(menu, rows)
  assert(frame.effects.battle && !frame.black && frame.marks.length === 0)
  const cast = fighters(ctx, source, of, menu, applied, summary, plan)
  const { state, witnesses } = settlement(ctx, source, of, summary, won, plan)
  const luma = rows.find(
    (q) =>
      q.atMs >= note.atMs &&
      !q.black &&
      q.slots.some((s) => s.slot === 'narration' && s.lines.join('') === note.text),
  )
  assert(luma, 'L42830 missing submitted drop notice')
  witnesses.push(
    { id: `${id}-command-menu`, frame: frame.id },
    { id: `${id}-drop`, frame: luma.id },
  )
  return { note, state, witnesses, cast, entry }
}
