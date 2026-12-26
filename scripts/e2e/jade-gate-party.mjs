import assert from 'node:assert/strict'
import { sprite } from './story-world-frames.mjs'
import { directions, pixel } from './suzhou-world-draws.mjs'

const members = ['party', 'party-member-1', 'party-member-2']
const vector = (dir) => [dir < 2 ? -16 : 16, dir === 0 || dir === 3 ? 8 : -8]
const offset = ([x, y], [dx, dy], scale = 1) => [x + dx * scale, y + dy * scale]
function placement(position, dir) {
  return [position, offset(position, vector(dir), -1), offset(position, vector(dir), -2)]
}
export function formation(history, terrain, pass, game, events) {
  const lead = history.at(-1)
  const base = history.at(-3) ?? history[0]
  const dir = history.at(-2).dir
  const side = dir === 1 || dir === 3 ? [-16, 8] : [16, 8]
  const offsets = [vector(dir).map((x) => -x), side]
  const positions = offsets.map((delta) => {
    const point = offset(base.pos, delta)
    const [x, y] = point
    const cell = terrain.cells[Math.floor(y / 16)]?.[Math.floor(x / 32)]
    const blocked = !cell || (y % 16 ? cell.upper : cell.lower) & 0x2000
    const occupied = [...pass.actors].some(([id, a]) => {
      if (!a.visible || members.includes(id) || !a.position) return false
      const [ax, ay] = pixel(a.position, game)
      return (
        Math.abs(ax - x) + 2 * Math.abs(ay - y) < 16 &&
        events.get(id)?.findLast((e) => e.order < pass.order)?.state?.state >= 2
      )
    })
    return blocked || occupied ? base.pos : point
  })
  return [[lead.pos, ...positions], base.dir]
}

// The movement validator already binds the leader's foot to the native
// clock. Check both followers, including stopped holds and obstacle fallback.
export function gateParty(ctx, source, stage) {
  const game = ctx.r.engine === 'game'
  let dir = 2
  const path = []
  const events = Map.groupBy(
    ctx.story.events.filter((e) => e.kind === 'actor'),
    (e) => e.id,
  )
  const legs = [[0], [1], [2, 3], [4], [5, 6]]
  let frozen
  for (const [index, room] of stage.rooms.entries()) {
    const scene = room[0].pass.scene
    const terrain = source.terrain[source.scenes[scene].mapNum]
    const route = legs[index].flatMap((i) => ctx.steps.walks[i])
    const origin = pixel(route[0].from, game)
    const history = [{ pos: origin, dir }]
    let positions = placement(origin, dir),
      rear = dir
    let at = 0
    for (const { row, pass } of room) {
      const key = `formation ${scene} frame ${row.id}`
      if (route[at]?.order <= pass.order) {
        const step = route[at++]
        dir = directions.indexOf(step.key.slice(5).toLowerCase())
        history.push({ pos: pixel(step.to, game), dir })
        ;[positions, rear] = formation(history, terrain, pass, game, events)
        path.push([positions, dir, rear])
      }
      const crew = members.map((id) => sprite(row, id))
      assert.deepEqual(
        crew.map((a) => [a?.asset, a?.position]),
        positions.map((p, i) => [[2, 3, 7][i], p]),
        key,
      )
      const foot = crew[0].frame % 3
      if (index === 4 && at === route.length && !foot) {
        frozen = positions
        continue
      }
      const lead = index === 0 && !at ? 0 : dir
      assert.deepEqual(
        crew.map((a) => a.frame),
        [lead, rear, rear].map((h) => 3 * h + foot),
        key,
      )
    }
    assert.equal(at, route.length, scene)
  }
  assert.equal(path.length, 457)
  assert.deepEqual(frozen, [
    [1040, 1128],
    [992, 1152],
    [1024, 1152],
  ])
  for (const { row, pass } of ctx.fresh ? stage.restoredRooms[0] : []) {
    const step = ctx.steps.walks.at(-1)[0]
    const moved = pass.order >= step.order
    const foot = sprite(row).frame % 3
    assert.deepEqual(
      members.map((id) => sprite(row, id)).map((a) => [a.asset, a.position, a.frame]),
      frozen.map((p, i) => [[2, 3, 7][i], moved ? offset(p, vector(2)) : p, 6 + foot]),
      `restored party ${row.id}`,
    )
  }
  return path
}
