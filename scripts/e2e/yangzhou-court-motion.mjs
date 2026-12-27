import assert from 'node:assert/strict'
import { sprite } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { changeRows } from './suzhou-world-draws.mjs'

// Each call to the bailiffs replaces three automatic programs together.
// Count their visible ticks, including the last incomplete cycle. Otherwise
// a fourth swing during Li's "等等" can slip past an exact sound count.
function program(op, first, stop) {
  for (const [i, ip] of [15011, 15020, 15024].entries()) {
    const actor = [1540, 1541, 1539][i]
    assert.deepEqual(op(first + i, 36), [actor, ip, 0])
    assert.deepEqual(op(stop + i, 36), [actor, 0, 0])
    assert.deepEqual(op(stop + 3 + i, 22), [actor, 0, 0])
  }
  const waits = first === 14426 ? [14429, 14431, 14433, 14435, 14437] : [14468, 14470, 14472, 14474]
  const end = waits.reduce((t, ip) => t + op(ip, 9)[0], 0)
  const cycle = (start, period, changes) => {
    const result = []
    for (let tick = start; tick < end; tick += period)
      for (const [offset, frame] of changes)
        if (tick + offset < end) result.push([tick + offset, frame])
    return result
  }
  const arm = (start) => [
    [0, 1],
    ...cycle(start, 10, [
      [0, 2],
      [5, 3],
    ]),
  ]
  return {
    e1538: cycle(op(15024, 9)[0], 5, [
      [0, 1],
      [2, 2],
      [3, 0],
    ]),
    e1539: arm(1 + op(15012, 9)[0]),
    e1540: arm(2 + op(15021, 9)[0]),
  }
}

function beat(at, event, ticks, role) {
  const ms = Math.round(event.atMs - at.atMs)
  assert(Math.abs(ms - 100 * ticks) < 85, `${role} expected ${ticks} ticks, observed ${ms} ms`)
}

export function courtMotion(ctx, source, room, pages) {
  const op = script(source.commands)
  const turns = [program(op, 14426, 14441), program(op, 14465, 14475)]
  const rows = room.map((q) => q.row)
  const pose = (q, id) => {
    const a = sprite(q, id)
    assert(a, `${id} absent at ${q.id}`)
    if (id.startsWith('e153') || id === 'e1540') assert.equal(a.facing, 'down')
    return a.frame
  }
  const origins = changeRows(rows, (q) => pose(q, 'e1539')).filter((q) => pose(q, 'e1539') === 1)
  assert.equal(origins.length, 2)
  for (const id of Object.keys(turns[0])) {
    const draws = changeRows(rows, (q) => pose(q, id))
    const frames = turns.flatMap((t) => [...t[id].map(([, f]) => f), 0])
    assert.deepEqual(
      draws.map((q) => pose(q, id)),
      [0, ...frames],
      id,
    )
    let index = 1
    for (const [i, turn] of turns.entries()) {
      for (const [tick] of turn[id]) beat(origins[i], draws[index++], tick, id)
      index++
    }
  }
  const pause = rows.find((q) => q.id === pages[19].frame)
  assert.deepEqual(
    ['party', 'e1538', 'e1539', 'e1540'].map((id) => pose(pause, id)),
    [0, 1, 2, 3],
  )
  const clerk = changeRows(rows, (q) => pose(q, 'e1519'))
  assert.deepEqual(
    clerk.map((q) => pose(q, 'e1519')),
    [0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
  )
  beat(origins[1], clerk[5], 17, 'clerk')
  beat(origins[1], clerk[6], 37, 'clerk')
  const { requests, sounds } = bindBattleSounds(ctx.recording.events)
  assert.deepEqual(
    sounds.map((s) => s.asset),
    [op(14347, 71)[0], ...Array(13).fill(op(15016, 71)[0])],
  )
  assert.equal(requests.length, sounds.length)
  const lead = rows[0].atMs - sounds[0].atMs
  assert(lead >= -30 && lead < 200, 'court entry sound')
  let cue = 1
  for (const [i, turn] of turns.entries()) {
    const hits = [...turn.e1539, ...turn.e1540]
      .filter(([, f]) => f === 3)
      .map(([t]) => t + 1)
      .sort((a, b) => a - b)
    for (const t of hits) beat(origins[i], sounds[cue++], t, 'stroke')
  }
  assert.equal(cue, sounds.length)
  return origins.map((q) => q.id)
}
