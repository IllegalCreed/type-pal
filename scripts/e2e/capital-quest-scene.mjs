import assert from 'node:assert/strict'
import { cameraAt } from './story-world-frames.mjs'
import { destination } from './suzhou-city-paths.mjs'
import { inspectCurtain } from './suzhou-curtain.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { blackoutWindows, changeRows, compact, leader } from './suzhou-world-draws.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'

const corners = new Map([
  [15753, [816, 920]],
  [15749, [704, 1024]],
])
// L17583 and L17584 are consecutive slow walks. The corner is consumed
// by the next walk in the same tick. The second move is visible at first light.
function heading(commands, origin) {
  const a = destination(commands[17583].operands),
    b = destination(commands[17584].operands)
  assert.deepEqual(
    [origin, a, b],
    [
      [288, 784],
      [304, 792],
      [272, 808],
    ],
  )
  const points = []
  for (const [i, [x, y]] of [origin, a].entries()) {
    const n = i ? 8 : 4
    for (let k = 1; k <= n; k++)
      if (i || k < n) points.push([x + (i ? -4 : 4) * k, y + 2 * k, i ? 'down' : 'right'])
  }
  return points
}
function corner(rows, cut, commands, origin) {
  const expected = heading(commands, origin)
  const light = rows.slice(cut.end + 1, cut.to + 2)
  const steps = changeRows(light, (q) => leader(q).position)
  assert(steps.length === 6 || steps.length === 7)
  const cameras = new Map()
  let n = 0
  for (const row of light) {
    if (row === steps[n + 1]) n++
    const [x, y, dir] = expected[n + 1]
    assert(Math.abs(steps[n].atMs - light[0].atMs - n * 100) < 85)
    assert(row.atMs - light[0].atMs - n * 100 < 145)
    assert.deepEqual(partyAt(row, [2]), [[x, y, dir]])
    cameras.set(row.id, cameraAt([x, y]))
  }
  return cameras
}
export function questCuts({ game, commands }, rows, scenes, ports) {
  const cuts = blackoutWindows(rows),
    masked = new Set()
  assert.equal(cuts.length, ports.length)
  const fades = cuts.map((cut, i) => {
    const [ip, foot] = ports[i],
      next = scenes[i + 1],
      landing = corners.get(ip)
    const at = landing ?? foot
    assert.equal(commands[ip - 1].sceneId, Number(next.slice(1)) + 1)
    // L15956 fades before the scene change. The next room is positioned
    // by its on-enter handler rather than a trailing teleport.
    const paid = ip === 15958
    if (paid) {
      assert.equal(commands[15956].opcode, 80)
      assert.equal(commands[16048].opcode, 70)
    } else {
      assert.equal(commands[ip].opcode, landing ? 80 : 70)
      if (!landing) assert.equal(commands[ip + 1].opcode, 80)
    }
    const origin = landing ?? destination(commands[paid ? 16048 : ip].operands)
    return inspectCurtain({
      game,
      rows,
      cut,
      ip,
      masked,
      scenes: [scenes[i], next],
      departing: cameraAt(at),
      incoming: cameraAt(origin),
      hold: paid,
      moving: ip === 15816 ? corner(rows, cut, commands, origin) : undefined,
    })
  })
  return { fades, masked }
}
const solo = (row) => !row.cast.some((q) => q.id === 'party-member-1')
export function guestParty(views, first) {
  const all = views[0].rooms.flat().map((q) => q.row)
  const swaps = changeRows(all, solo)
  assert.deepEqual(swaps.map(solo), first ? [false, true] : [true, false, true])
  if (!first) {
    const returning = all[all.indexOf(swaps[1]) - 1]
    const turn = all.find((q) => q.cast.some((a) => a.id === 'e1823' && a.facing === 'right'))
    assert(turn && solo(returning) && Math.abs(swaps[1].atMs - turn.atMs - 100) < 80)
    assert.deepEqual([swaps[1].world.scene, leader(swaps[1]).position], ['s100', [960, 1024]])
  }
  assert.equal(swaps.at(-1).world.scene, first ? 's100' : 's130')
  assert(views[1].rooms[0].every((q) => solo(q.row)))
  return views.map((view) =>
    view.rooms.map((room) => compact(room, ({ row }) => partyAt(row, solo(row) ? [2] : [7, 2]))),
  )
}
export function stairs(rooms) {
  return rooms.flatMap((room, i) => {
    const next = rooms[i + 1],
      scene = room[0].pass.scene
    const up = scene === 's130' && next?.[0].pass.scene === 's131'
    if (!up && !(scene === 's131' && next?.[0].pass.scene === 's130')) return []
    const steps = changeRows(room, (q) => leader(q.row).position).slice(-13)
    const [x, y, sign, dir] = up ? [720, 1016, 1, 'up'] : [800, 928, -1, 'down']
    assert.deepEqual(leader(steps[0].row).position, [x, y])
    const phase = cycle.findIndex((_, k) =>
      [1, 2].every((n) => cycle[(k + n) % 4] === leader(steps[n].row).frame % 3),
    )
    assert(phase >= 0)
    const path = steps.slice(1).map(({ row }, j) => {
      const n = j + 1,
        d = sign * (Math.floor(n / 2) * 16 + (n % 2) * 10)
      const pose = partyAt(row, [2])
      assert.deepEqual(pose, [[x + d, y - d, dir]])
      assert.equal(leader(row).frame % 3, cycle[(phase + n) % 4])
      assert(
        Math.abs(row.atMs - steps[0].row.atMs - 100 * (n + 1)) < 95,
        `corridor stair beat ${n}`,
      )
      return pose
    })
    assert.deepEqual(partyAt(next[0].row, [2]), path.at(-1))
    return [path]
  })
}
