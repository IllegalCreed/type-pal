import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { hikeSprites, sceneryFrames } from './guiyin-hike-cast.mjs'
import { destination, quadrant } from './suzhou-city-paths.mjs'
import {
  blackoutWindows,
  compact,
  directions,
  member,
  pixel,
  renderPasses,
  sceneActors,
} from './suzhou-world-draws.mjs'

// Only merge paints with identical feet, roles and headings. The stride
// auditors bind the alternating animation phase to each engine's own clock.
export function partyAt(row, assets = [2, 7]) {
  const party = row.cast.filter((a) => member(a.id)).sort((a, b) => a.id.localeCompare(b.id))
  assert.equal(party.length, assets.length, `party count at ${row.id}`)
  return party.map(({ id, position, facing, frame, asset }, i) => {
    assert.deepEqual(
      [id, asset, Math.floor(frame / 3)],
      [i ? 'party-member-1' : 'party', assets[i], directions.indexOf(facing)],
      `party frame ${row.id}`,
    )
    return [...position, facing]
  })
}

export function actorDraws(room, id) {
  return compact(
    room.flatMap(({ row }) => row.cast.filter((a) => a.id === id)),
    (a) => [...a.position, a.facing, a.frame],
  )
}

// Patrols run while the player crosses the town. Bind movement to the
// source waypoints, including every partial stride, even outside the camera.
function patrolTrack(actor, commands) {
  const first = Number(actor.autoLabel.slice(2))
  const ends = new Map([
    [13272, 13276],
    [13274, 13276],
    [13278, 13292],
    [13294, 13309],
    [13311, 13323],
    [13325, 13337],
    [13339, 13355],
  ])
  const last = ends.get(first)
  assert(last)
  const route = []
  for (let ip = first; ip < last; ip++) {
    const q = commands[ip]
    if (q.opcode === 16 || q.opcode === 17)
      route.push([destination(q.operands), q.opcode === 16 ? 6 : 4])
  }
  if (first === 13274)
    for (const ip of [13272, 13273]) route.push([destination(commands[ip].operands), 6])
  return route
}

function patrolsLoop(id, route) {
  return id === 1553 ? [...route, ...route] : route
}

function patrol(room, actor, commands, game, returning) {
  const key = `e${actor.id}`
  const route = patrolTrack(actor, commands)
  const points = compact(room, ({ pass }) => pixel(pass.actors.get(key).position, game))
  const moves = []
  let p = [actor.x, actor.y]
  let loop = 0
  for (const [goal, speed] of patrolsLoop(actor.id, route)) {
    if (moves.length && same(p, route.at(-1)[0])) loop = moves.length
    for (let n = 0; !same(p, goal); n++) {
      assert(n < 512, key)
      const dx = goal[0] - p[0],
        dy = goal[1] - p[1]
      assert.equal(Math.abs(dx), Math.abs(2 * dy), key)
      const step = Math.abs(dx) < 2 * speed ? Math.abs(dx) : speed
      const pos = [p[0] + Math.sign(dx) * step, p[1] + (Math.sign(dy) * step) / 2]
      moves.push([p, pos, directions[quadrant(dx, dy)]])
      p = pos
    }
  }
  let possible = moves.flatMap(([from], i) => (same(points[0], from) ? [i] : []))
  if (!returning) assert(same(points[0], [actor.x, actor.y]) || same(points[0], moves[0][1]), key)
  let before = points[0]
  for (const { row, pass } of room) {
    const s = pass.actors.get(key),
      after = pixel(s.position, game)
    if (!same(after, before)) {
      possible = possible.flatMap((i) => {
        const current = moves[i < moves.length ? i : loop + ((i - loop) % (moves.length - loop))]
        return same([before, after, s.facing], current) ? [i + 1] : []
      })
      assert(
        possible.length,
        `${key} invalid stride ${before} to ${after} ${s.facing} frame ${row.id}`,
      )
    }
    before = after
    const paint = row.cast.find((a) => a.id === key)
    if (paint)
      assert.deepEqual(
        [paint.facing, Math.floor(paint.frame / 3)],
        [s.facing, directions.indexOf(s.facing)],
      )
  }
  if (room.at(-1).pass.tick - room[0].pass.tick > 10) assert(points.length > 1, `frozen ${key}`)
  return points.length
}

const patrols = new Set([1553, 1554, 1555, 1558, 1559, 1560, 1561])
const animated = new Map([
  [1557, [0, 1]],
  [1568, [0, 1, 0, 2, 0, 3, 0, 2]],
  [1569, [0, 1]],
  [1745, [0, 1]],
])

export function fieldCast(views, actors, source, game, acting = new Set()) {
  const audit = []
  for (const [index, view] of views.entries()) {
    for (const [part, room] of view.rooms.entries()) {
      const scene = room[0].pass.scene
      const moving = {}
      for (const [id, actor] of actors.get(scene)) {
        if (acting.has(id) || actor.sState <= 0) continue
        if (patrols.has(actor.id)) {
          moving[id] = patrol(
            room,
            actor,
            source.commands,
            game,
            index > 0 || (part > 0 && source.spec.fragment !== '066'),
          )
          continue
        }
        const start = source.commands[Number(actor.autoLabel?.slice(2))]
        const dir = start?.opcode === 15 ? start.operands[0] : actor.direction
        const at = [actor.x, actor.y, directions[dir]]
        for (const { pass } of room) {
          const state = pass.actors.get(id)
          assert.deepEqual(
            [...pixel(state.position, game), state.facing],
            at,
            `fixed resident ${id} ${pass.renderId}`,
          )
        }
        const frames = actorDraws(room, id).map((x) => x[3])
        if (!frames.length) continue
        const cycle = animated.get(actor.id)
        if (cycle) {
          assert(
            cycle.some((_, k) => frames.every((v, i) => v === cycle[(k + i) % cycle.length])),
            `${id} poses ${frames}`,
          )
          moving[id] = frames
        } else assert.deepEqual(frames, [dir * actor.nSpriteFrames + actor.currentFrameNum], id)
      }
      audit.push({ scene, moving })
    }
  }
  return audit
}

// The upper and lower stair landings share s092. A nearly opaque old
// frame may already quantize to black. Bind it to the departing cast
// only before the handoff; no returning to those coordinates is allowed.
// The well torches use independent 11 x 100 ms sprite loops. A
// compositor boundary can cross an animation beat under full black.
// Validate their submitted frame against the live action and resource
// and allow only the exact next loop step on the first light.
const torchStarts = new Map([
  ['e1718', 0],
  ['e1720', 2],
  ['e1721', 7],
])
function curtainCast(rows, story) {
  if (!story) return new Map()
  const next = renderPasses(story)
  const samples = new Map()
  for (const row of rows) {
    const pass = next(row)
    const cast = row.cast.map((a) => {
      if (!torchStarts.has(a.id)) return a
      const { frame, frameResourceId, ...rest } = a
      const witness = pass.actors.get(a.id)
      const current = story.events.findLast(
        (q) =>
          q.order <= pass.order &&
          q.sceneVisit === pass.sceneVisit &&
          q.kind === 'actor' &&
          q.id === a.id,
      )
      assert.deepEqual(
        [
          witness.frame,
          witness.frameResourceId,
          witness.drawStatus,
          witness.geometry.worldRect,
          current.state.frameDebug.action,
        ],
        [frame, frameResourceId, 'drawn', a.rect, frame],
      )
      assert.equal(a.asset, a.id === 'e1718' ? 618 : 617)
      assert(Number.isInteger(frame) && frame >= 0 && frame < 11)
      return rest
    })
    // Compare elapsed ticks, preserving the individual starting pictures.
    const phases = row.cast
      .filter((a) => torchStarts.has(a.id))
      .map(({ id, frame }) => (frame + 11 - torchStarts.get(id)) % 11)
    const visible = new Map([
      ['1440,960', ['e1720']],
      ['384,1584', ['e1721']],
      ['304,1656', []],
      ['1328,1080', ['e1718', 'e1720']],
    ])
    assert.deepEqual(
      row.cast
        .filter((a) => torchStarts.has(a.id))
        .map((a) => a.id)
        .sort(),
      visible.get(row.world.camera.join(',')),
    )
    if (phases.length) assert.deepEqual(phases, Array(phases.length).fill(phases[0]))
    const previous = samples.get(row.id - 1)
    if (phases.length && previous?.phases.length && phases[0] !== previous.phases[0]) {
      assert(row.atMs - previous.ms < 100)
      assert.equal(phases[0], (previous.phases[0] + 1) % 11)
    }
    samples.set(row.id, { phases, cast, ms: row.atMs })
  }
  return samples
}

export function stairCurtain(game, rows, index, from, to, story) {
  const outgoing = new Set()
  if (game) return outgoing
  const cuts = blackoutWindows(rows)
  assert.equal(cuts.length, index + 1)
  const { firstBlack, end } = cuts[index],
    before = rows[firstBlack - 1],
    after = rows[end + 1]
  assert.deepEqual([before.world.camera, after.world.camera], [from, to])
  const samples = curtainCast(rows.slice(firstBlack - 1, end + 2), story)
  const castOf = (q) => samples.get(q.id)?.cast ?? q.cast
  let arrived = false
  for (const row of rows.slice(firstBlack, end + 1)) {
    assert.equal(row.world?.scene, 's092')
    if (same(row.world.camera, to)) arrived = true
    const anchor = arrived ? after : before
    assert.deepEqual(
      [row.world.camera, castOf(row), row.slots, row.marks],
      [anchor.world.camera, castOf(anchor), [], []],
      `same-map curtain at ${row.id}`,
    )
    if (!arrived) outgoing.add(row)
  }
  return outgoing
}

// The live well can advance between the last parked picture and the
// first resumed submission. Project only the index of a verified strip.
// Movement, facing, geometry, visibility and depth still match the full cast.
export function wellBoundary(head, report, story, source, _pool, tail) {
  const rows = [...head, ...tail].filter((q) => q.world.scene === 's092')
  assert(rows.length)
  const actors = sceneActors(source.scenes)
  const visible = new Set(rows.flatMap((q) => q.cast.map((p) => p.id)))
  const strip = (id) => {
    const a = actors.get('s092').get(id)
    return visible.has(id) && a.autoLabel === 'L_35627' && [617, 618, 619].includes(a.spriteNum)
  }
  const projected = new Map(rows.map(({ id }) => [id, new Map()]))
  const pass = renderPasses(story)
  const config = {
    ...source,
    game: report.engine === 'game',
    onStripPose(index, id, frame) {
      const poses = projected.get(index)
      assert(!poses.has(id))
      poses.set(id, frame)
    },
  }
  sceneryFrames(
    config,
    [rows.map((row) => ({ row, pass: pass(row) }))],
    story,
    actors,
    hikeSprites({ r: report }),
    strip,
  )
  return projected
}
