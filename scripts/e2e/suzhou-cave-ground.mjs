import assert from 'node:assert/strict'

// The original map selects a staggered diamond from world pixels.
// A blocked forward chase rebases to its centre, never to the probed cell.
function centre(x, y) {
  const u = x % 32,
    v = (y % 16) * 2
  const base = [x - u, y - v / 2]
  if (u + v < 16) return base
  if (u + v >= 48) return [base[0] + 32, base[1] + 16]
  if (32 - u + v < 16) return [base[0] + 32, base[1]]
  if (32 - u + v >= 48) return [base[0], base[1] + 16]
  return [base[0] + 16, base[1] + 8]
}

export function caveGround(source, terrain) {
  const cells = terrain[source.mapNum].cells
  const solid = source.eventObjects.filter((a) => a.sState >= 2)
  function blocked(x, y, objects = false) {
    const [u, v] = centre(x, y)
    const cell = cells[Math.floor(v / 16)]?.[Math.floor(u / 32)]
    const bits = v % 16 ? cell?.upper : cell?.lower
    assert(Number.isInteger(bits), 'outside cave terrain')
    if (bits & 0x2000) return true
    return objects && solid.some((a) => Math.abs(x - a.x) + 2 * Math.abs(y - a.y) < 16)
  }
  return blocked
}

export function projectedWall(blocked, [x, y], dir, { speed, floating }) {
  return (
    !floating &&
    speed < 8 &&
    blocked(x + (dir < 2 ? -16 : 16), y + (dir === 0 || dir === 3 ? 8 : -8))
  )
}

export function pursuitFoot(blocked, game, from, dir, chase, choice = 'primary') {
  const { speed, floating } = chase
  const [x, y] = from,
    sx = dir < 2 ? -2 : 2,
    sy = dir === 0 || dir === 3 ? 1 : -1
  const target = [x + speed * sx, y + speed * sy]
  if (floating) return target
  if (!game) {
    if (projectedWall(blocked, from, dir, chase)) {
      if (choice === 'side') return from
      const [u, v] = centre(x, y)
      if (x === u && y === v) return from
      // Sample the actual correction at quarter-cell intervals, including
      // the landing. Entity reservations use the corrected foot separately.
      const count = Math.ceil((Math.abs(u - x) + 2 * Math.abs(v - y)) / 8)
      for (let i = 1; i <= count; i++)
        if (blocked(x + ((u - x) * i) / count, y + ((v - y) * i) / count)) return from
      return [u, v]
    }
    for (let step = 2; step <= speed; step += 2)
      if (blocked(x + step * sx, y + step * sy)) return from
    return target
  }
  // 0x4c tests one full tile before the fractional step. Its offsets are
  // cumulative. Only the forward probe also sees solid event objects.
  const stop = blocked(x + 8 * sx, y + 8 * sy, true)
  const origin = centre(x, y)
  let [u, v] = stop ? origin : from
  for (const [a, b] of [
    [-4, 2],
    [-4, -2],
    [4, -2],
    [4, 2],
  ]) {
    u += a
    v += b
    if (blocked(u, v)) [u, v] = origin
  }
  return stop ? [u, v] : [u + speed * sx, v + speed * sy]
}
