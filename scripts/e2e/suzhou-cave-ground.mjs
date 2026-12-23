import assert from 'node:assert/strict'

// Both engines query the staggered diamond. Only the Game monster
// rebases to its centre when the projected next tile is obstructed.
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

export function pursuitFoot(blocked, game, from, dir, { speed, floating }) {
  const [x, y] = from,
    sx = dir < 2 ? -2 : 2,
    sy = dir === 0 || dir === 3 ? 1 : -1
  const target = [x + speed * sx, y + speed * sy]
  if (floating) return target
  if (!game) {
    // Dynamic non-solid motion sweeps each quarter tile up to the endpoint.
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
