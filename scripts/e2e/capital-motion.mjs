import assert from 'node:assert/strict'
import { cycle } from './suzhou-party-clock.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { changeRows, directions, pixel } from './suzhou-world-draws.mjs'

// One authored pose can occupy many browser paints. Require every paint,
// including off-camera candidates, to consume exactly the same ordered path.
// Game omits the sprite frame outside its drawing rectangle.
export function poses(room, game, id, plan) {
  let cursor = -1
  const heads = []
  const same = (v, want) => {
    const state = v.pass.actors.get(id)
    if (!state?.visible || !want) return false
    const [x, y, d, f] = want
    const p = pixel(state.position, game)
    const frame = state.frame ?? state.viewportCull?.frame
    return (
      x === p[0] &&
      y === p[1] &&
      directions[d] === state.facing &&
      ((game && state.frame == null) || frame === f)
    )
  }
  for (const v of room) {
    if (!v.pass.actors.get(id)?.visible) continue
    if (!same(v, plan[cursor])) {
      cursor++
      heads.push(v.row)
    }
    const item = plan[cursor]
    assert(item, `extra pose ${id} at ${v.row.id}`)
    checkPose(v, game, id, item.slice(0, 2), item[2], item[3])
  }
  assert.equal(heads.length, plan.length, `incomplete ${id}`)
  return heads
}
export function walkPoses(n, x, y, dx, dy, d, start = 0) {
  return Array.from({ length: n }, (_, i) => [
    x + (i + 1) * dx,
    y + (i + 1) * dy,
    d,
    3 * d + cycle[(start + i + 1) % 4],
  ])
}
export function beat(rows, start, end, period = 100) {
  const origin = rows[start]
  assert(origin && rows[end])
  for (let i = start + 1; i <= end; i++) {
    const dt = rows[i].atMs - origin.atMs
    assert(
      Math.abs(dt - (i - start) * period) < 90,
      `beat at ${rows[i].id} after ${origin.id} took ${dt}ms`,
    )
  }
}
export function timedPath(frames, pick, expected, period = 100) {
  const all = changeRows(frames, pick)
  assert.deepEqual(all.map(pick), expected)
  beat(all, 0, all.length - 1, period)
  return all
}
