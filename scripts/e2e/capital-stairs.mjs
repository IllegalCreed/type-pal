import assert from 'node:assert/strict'
import { caveTransfers } from './suzhou-cave-stage.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { changeRows, leader } from './suzhou-world-draws.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'

// Both stair events are uninterrupted scene changes, not portals with a
// fade. The follower's trail is already aligned on the first 10px nudge.
export function estateStairs(view, up = false) {
  const [from, to, x, y, dir, s] = up
    ? ['s122', 's123', 640, 544, 'up', 1]
    : ['s123', 's122', 720, 456, 'down', -1]
  const i = view.rooms.findIndex((room) => room[0].pass.scene === from)
  const room = view.rooms[i],
    next = view.rooms[i + 1]
  assert.equal(next[0].pass.scene, to)
  const path = stairSteps(room, x, y, dir, s, 12, [7, 2])
  // L36392 and L36420 return directly to the map change. Retain both
  // feet from the final stair nudge even if that pose is mid-stride.
  const arrival = path.at(-1)
  const end = changeRows(room, (v) => leader(v.row).position).at(-1)
  const feet = (v) => v.row.cast.filter((a) => a.id.startsWith('party')).map((a) => a.frame)
  for (const v of room.slice(room.indexOf(end))) {
    assert.deepEqual(partyAt(v.row, [7, 2]), arrival)
    assert.deepEqual(feet(v), feet(end))
  }
  assert.deepEqual(partyAt(next[0].row, [7, 2]), arrival)
  assert.deepEqual(feet(next[0]), feet(end), 'stair pose on the first draw after the map change')
  return path
}

// L36365 and L36411 walk inside the original room before a normal
// scene fade. The downward route starts just after a turn and ends
// against the door, shortening the follower's last step.
export function chamberSteps(view, up) {
  const room = view.rooms[up ? 2 : 0]
  assert.equal(room[0].pass.scene, up ? 's118' : 's119')
  return up
    ? stairSteps(room, 1024, 400, 'up', 1, 12, [2, 7])
    : stairSteps(room, 688, 520, 'down', -1, 4, [2, 7])
}
function stairSteps(room, x, y, dir, s, count, assets) {
  const strides = changeRows(room, (v) => leader(v.row).position)
  const walk = strides.slice(-count - 1)
  const first = walk[0].row.atMs
  assert.deepEqual(leader(walk[0].row).position, [x, y])
  // Follow the last two incoming feet. The first 10px nudge can also
  // be a planted frame when the preceding free walk ended mid-stride.
  const lift = leader(walk[0].row).frame % 3
  const before = leader(strides.at(-count - 2).row).frame % 3
  const phase = lift ? cycle.indexOf(lift) : (cycle.indexOf(before) + 1) % 4
  assert.deepEqual([before, lift], [cycle[(phase + 3) % 4], cycle[phase]])
  const path = walk.slice(1).map(({ row }, j) => {
    const n = j + 1,
      d = Math.floor(n / 2) * 16 + (n % 2) * 10,
      px = x + d * s,
      py = y - d * s
    const pair = partyAt(row, assets)
    const rear =
      j === 0 && assets[0] === 2
        ? [x - 32 * s, y + 16 * s]
        : j === 0
          ? [x - 16 * s, y + 8 * s]
          : [px - 32 * s, py + 24 * s]
    if (count === 4 && n === 4) rear.splice(0, 2, 672, 536)
    assert.deepEqual(pair, [
      [px, py, dir],
      [...rear, count === 4 && n === 1 ? 'left' : dir],
    ])
    for (const a of row.cast.filter((a) => a.id.startsWith('party')))
      assert.equal(a.frame % 3, cycle[(phase + n) % 4])
    const elapsed = row.atMs - first
    assert(Math.abs(elapsed - 100 * (n + 1)) < 95, `stair beat ${n} at ${elapsed} ms`)
    return pair
  })
  return path
}

// Game keeps the last paint for one world tick while loading the second
// half of the staircase. A fade, a blank field or a repainted scene is a
// different transition, even with the same party position afterwards.
export function stairHold(rows, masked, up) {
  const [from, to] = up ? ['s122', 's123'] : ['s123', 's122']
  const i = rows.findIndex(
    (q, j) => j > 0 && q.world?.scene === to && rows[j - 1].world?.scene === from,
  )
  assert(i >= 2)
  const [last, hold, first] = rows.slice(i - 2, i + 1)
  assert(last.lit && hold.effects.held && !hold.painted && !hold.black && first.lit)
  assert.deepEqual(
    [hold.world, hold.image.luma, hold.slots, hold.marks, hold.effects.paletteFade],
    [last.world, last.image.luma, [], [], null],
  )
  assert(Math.abs(first.atMs - last.atMs - 200) < 90)
  masked.add(hold)
}

// The stair flight is continuous. The two adjacent fades are ordinary
// transfers, with no onEnter walk on the second trip through s123.
export function descend(cfg, rows, scenes, ports) {
  const split = rows.findIndex((q) => q.world?.scene === 's122')
  assert(split > 0)
  const a = caveTransfers(cfg, rows.slice(0, split), scenes.slice(0, 2), ports.slice(0, 1))
  const b = caveTransfers(cfg, rows.slice(split), scenes.slice(2), ports.slice(1))
  const masked = new Set([...a.masked, ...b.masked])
  if (cfg.game) stairHold(rows, masked, false)
  return { fades: [...a.fades, ...b.fades], masked }
}
