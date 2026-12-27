import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { compareSide } from './baihe-side-evidence.mjs'
import { sha256 } from './browser-journey.mjs'
import { fieldSounds } from './mountain-audio.mjs'
import {
  confirm,
  formation,
  objectState,
  plainPages,
  releasedStride,
  result,
  runOrder,
  travel,
} from './mountain-dialogue.mjs'
import { toadFiles, toadRoles, toadRoster, toadSource } from './mountain-toad-battle.mjs'
import { verifyEntryBands } from './story-battle-entry.mjs'
import { bindBattleMenu } from './story-battle-menu.mjs'
import { presses } from './story-dialogue-paint.mjs'
import { asset, compact, sprite } from './story-world-frames.mjs'
import { battleEvents, stock } from './suzhou-battle-contract.mjs'
import { applyExp, heroes, teach } from './suzhou-cave-gains.mjs'
import { restoreMusicEvents } from './suzhou-recording.mjs'
import { readyForToad } from './yangzhou-cave-compare.mjs'
import { toad } from './yangzhou-toad.mjs'
import { askKey } from './yangzhou-visits.mjs'

const reward = 'confirm drawn boss settlement'
const order = (...events) => {
  for (let i = 1; i < events.length; i++)
    assert(events[i - 1].order < events[i].order && events[i - 1].atMs <= events[i].atMs)
}
const ids = ['enemy-500', 'enemy-465']
const indices = [0, 2]
export function toadDimensions(i) {
  const bytes = readFileSync(toadFiles[i])
  const frame = gunzipSync(bytes)
  let offset = frame.readUInt16LE(0) * 2
  if (frame.readUInt32LE(offset) === 2) offset += 4
  return {
    sha: sha256(bytes),
    width: frame.readUInt16LE(offset),
    height: frame.readUInt16LE(offset + 2),
  }
}

function fighters(ctx, source, of, menu, applied, summary) {
  const plan = [
    ['player', 0, 200, 176, 57, 66],
    ['player', 1, 256, 152, 61, 61],
  ]
  for (const [i, { x, y }] of source.positions.layouts[1].entries()) {
    const { sha, width, height } = toadDimensions(i)
    assert.equal(sha, ctx.r.hashes[toadFiles[i]])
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
      if (a.fading) order(applied, a, summary)
    }
  }
  assert.equal(seen, draws.length)
  return plan
}

export function assertToadDrop(one, game, summary, won, start, end, message) {
  const begin = one('defeated-script-start'),
    granted = one('defeated-script-end'),
    note = one('defeated-note-drawn')
  assert.deepEqual(
    [begin.id, begin.slot, granted.id, granted.slot, note.text],
    ['enemy-465', game ? 1 : 0, 'enemy-465', game ? 1 : 0, message],
  )
  order(summary, begin, note)
  if (game) order(granted, won)
  else order(won, begin)
  assert.deepEqual(stock({ world: { inventory: granted.inventory } }), stock(end))
  assert.deepEqual(won.inventory, stock(game ? end : start))
  return note
}
function settlement(ctx, source, of, summary, won) {
  const { r, rows, save, steps } = ctx
  const game = r.engine === 'game'
  const start = JSON.parse(ctx.original)
  const team = heroes(start)
  const draws = of('rng'),
    learned = []
  let index = 0
  const roll = () => draws[index++].value
  const upgrades = team.flatMap((p, i) =>
    applyExp(p, i, teach(source, p.id, i, indices), 1480, source, roll, game, learned, indices),
  )
  assert.equal(index, draws.length)
  const first = game
    ? { kind: 'exp-cash', expGained: 1480, cashGained: 3400, isBoss: true }
    : { kind: 'exp-cash', exp: 1480, cash: 3400 }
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
    return { id: `toad-reward-${i}`, frame: draw.id }
  })
  for (const p of team) {
    p.hp += Math.floor((p.maxHP - p.hp) / 2)
    p.mp += Math.floor((p.maxMP - p.mp) / 2)
  }
  assert.deepEqual(heroes(save), team)
  const state = travel(ctx, 3400, '152')
  assert.equal(won.cash, state.money)
  return {
    state: { ...state, learned, growth: team.map((p) => [p.id, p.level, p.exp]) },
    witnesses,
  }
}

function inspect(ctx, source) {
  const { r, recording, rows, save, original, steps } = ctx
  const game = r.engine === 'game'
  const { one, of } = battleEvents(recording, r.engine)
  const start = JSON.parse(original)
  readyForToad(start)
  runOrder(ctx, [['s103', 1908, 21515, 'legacy-001'], ...(game ? [['s103', 1908, 21550]] : [])])
  const trigger = one('trigger'),
    prep = one('prepared'),
    menu = one('command-menu-drawn')
  const request = one('story-victory-requested'),
    applied = one('story-victory-applied')
  const summary = one('victory-summary-drawn'),
    won = one('battle-finished')
  const entry = verifyEntryBands(of, one, menu)
  order(trigger, entry, prep, menu, request, applied, summary, won)
  assert.deepEqual([trigger.scene, trigger.owner, trigger.position], ['s103', 'e1908', [85, 28, 0]])
  assert.deepEqual(
    [prep.boss, prep.auto, asset(prep.music), menu.turn, won.result],
    [true, false, 45, 1, game ? 'won' : 'victory'],
  )
  assert.deepEqual(
    prep.players.map((p) => [p.id ?? p.roleId, p.hp, p.mp]),
    heroes(start).map((p) => [p.id, p.hp, p.mp]),
  )
  assert.deepEqual(
    prep.players.map((p) => p.id ?? p.roleId),
    toadRoles,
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
      [21515, 36, 36, true, 36, { lost: 41075, won: 21550 }, 21550],
    )
    assert.deepEqual(
      prep.slots.filter(Boolean).map((e) => [Number(e.id.slice(6)), e.hp]),
      toadRoster,
    )
  } else assert.deepEqual([prep.team, one('field').fieldId, won.slots], ['team-36', 36, ids])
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
    [36, 1, 36, 1, [2000, 3800], [0, 0], 3400, 1480],
  )
  assert.deepEqual(
    [r.battlePlan, r.battlePages, r.battle.team, r.battle.field, r.battle.settlement, r.outcome],
    [[], [], 'team-36', 36, r.settlement, 'victory'],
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
      ...Array(7).fill([askKey(r.engine), confirm]),
      ...r.settlement.map(() => [askKey(r.engine), reward]),
    ],
  )
  const note = assertToadDrop(one, game, summary, won, start, save, source.commands[42830].text)
  const { frame } = bindBattleMenu(menu, rows)
  assert(frame.effects.battle && !frame.black && frame.marks.length === 0)
  const cast = fighters(ctx, source, of, menu, applied, summary)
  const { state, witnesses } = settlement(ctx, source, of, summary, won)
  const field = rows.slice(
    0,
    rows.findIndex((q) => q.effects.battle),
  )
  const pages = plainPages(ctx, source, field)
  const luma = rows.find(
    (q) =>
      q.atMs >= note.atMs &&
      !q.black &&
      q.slots.some((s) => s.slot === 'narration' && s.lines.join('') === note.text),
  )
  assert(luma, 'L42830 missing submitted drop notice')
  witnesses.push({ id: 'toad-command-menu', frame: frame.id }, { id: 'toad-drop', frame: luma.id })
  assert.deepEqual([objectState(save, 's103', 1908, 1), objectState(save, 's103', 1909, 0)], [0, 2])
  for (let n = 1910; n <= 1917; n++) assert.equal(objectState(save, 's103', n, 0), 2)
  assert.deepEqual(
    [sprite(rows.at(-1), 'e1908'), sprite(rows.at(-1), 'e1909')?.frame],
    [undefined, 1],
  )
  const turn = compact(
    field.flatMap((q) => (q.lit && sprite(q, 'e1908') ? [sprite(q, 'e1908').frame] : [])),
  )
  assert(turn.includes(0) && turn.includes(9))
  const score = recording.events.filter((e) => e.kind.startsWith('music-'))
  const music = score.map((q) => [q.kind, q.track])
  assert(score.every((q) => q.context === 'running'))
  assert.deepEqual(music, [
    ...restoreMusicEvents(r, 36),
    ['music-stop', 36],
    ['music-start', 45],
    ['music-start', 2],
    ['music-start', 82],
  ])
  assert.equal(asset(rows.at(-1).effects.music), 82)
  const ambient = fieldSounds(ctx, source, [269, 181])
  const path = formation(ctx, toad, { track: null })
  return result(
    ctx,
    toad,
    pages,
    { formation: path, turn, cast, state, music: music.slice(restoreMusicEvents(r, 36).length) },
    { state, music, ambient, battle: { pages: [], cast, note: note.text } },
    witnesses,
  )
}
export async function compareToad(g, r) {
  return compareSide(
    g,
    r,
    await toadSource({ ...toad, projectEntryFrames: releasedStride }),
    inspect,
  )
}
