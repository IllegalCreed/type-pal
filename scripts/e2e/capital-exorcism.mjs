import assert from 'node:assert/strict'
import { beat, poses, walkPoses } from './capital-motion.mjs'
import { objectState } from './mountain-dialogue.mjs'
import { walkEvents } from './suzhou-city-paths.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { changeRows, compact, leader, pixel } from './suzhou-world-draws.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'

const tower = (pos, directions) => directions.map((d) => [...pos, d, d])
const range = (start, end) => Array.from({ length: end + 1 - start }, (_, i) => start + i)
function court(room, game, pages) {
  for (const [n, ...p] of [
    [2174, 480, 608, 0, 0],
    [2177, 544, 624, 0, 0],
    [2178, 576, 640, 0, 0],
    [2179, 432, 632, 2, 6],
    [2180, 448, 656, 2, 2],
  ])
    poses(room, game, `e${n}`, [p])
  const frames = poses(room, game, 'e2181', tower([480, 624], [2, 0, 3, 0]))
  beat(frames, 1, 2, 600)
  const answers = pages.slice(9, 22).map((p) => frames.findLastIndex((q) => q.id <= p.frame))
  assert.deepEqual(answers, [0, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3])
  assert.deepEqual(
    compact(room, ({ row }) => partyAt(row, [7])),
    [[[512, 640, 'left']]],
  )
  return answers
}
function camera(room) {
  const frames = changeRows(room, (q) => q.row.world.camera).map((v) => v.row)
  assert.deepEqual(
    frames.map((q) => q.world.camera),
    [
      ...range(0, 10).map((i) => [656 + 4 * i, 440 + 2 * i]),
      ...range(1, 20).map((i) => [696 - 2 * i, 460 - i]),
    ],
  )
  beat(frames, 1, 10)
  beat(frames, 11, 30)
  return frames
}
function spells(room, game, pages) {
  const shaman = poses(room, game, 'e2218', tower([848, 584], [2, 3, 0, 3, 0, 3]))
  beat(shaman, 1, 2, 600)
  beat(shaman, 3, 4, 600)
  beat(shaman, 4, 5, 500)
  const magic = [
    0,
    1,
    2,
    ...range(3, 12),
    0,
    13,
    14,
    13,
    14,
    15,
    16,
    17,
    18,
    ...range(3, 12),
    0,
    ...range(19, 35),
  ]
  const ritual = poses(
    room,
    game,
    'e2219',
    magic.map((f) => [848, 584, 0, f]),
  )
  for (const i of [3, 22]) {
    beat(ritual, i, i + 2)
    beat(ritual, i + 2, i + 3, 200)
    beat(ritual, i + 3, i + 9)
  }
  beat(ritual, 14, 19, 200)
  beat(ritual, 32, 33)
  beat(ritual, 33, 34, 200)
  beat(ritual, 34, 35, 400)
  beat(ritual, 35, 36, 200)
  beat(ritual, 37, 43)
  beat(ritual, 44, 48)
  beat(ritual, 48, 49, 200)
  const prompts = pages.slice(22).map((p) => {
    const v = room.find((v) => v.row.id === p.frame)
    const s = v.row.cast.find((a) => a.id === 'e2219' || a.id === 'e2218')
    return !s ? null : s.id === 'e2219' ? s.frame : s.facing
  })
  assert.deepEqual(prompts, [
    'down',
    'down',
    0,
    1,
    1,
    2,
    12,
    12,
    0,
    16,
    17,
    'right',
    'right',
    22,
    22,
    29,
    null,
    null,
    null,
    null,
    null,
  ])
  return { ritual, shaman, prompts }
}
// L19658–59 keeps nudging forever, well beyond the camera. Follow every
// native write. Reforge retires the runner four steps beyond the last
// admitted sprite instead of waking an invisible auto on every field tick.
function burning(ctx, room, game, ritual) {
  const id = 'e2220'
  const moves = walkEvents(ctx.story, id)
  if (game) assert(moves.length > 20)
  else assert.equal(moves.length, 20)
  const point = (i) => [848 - 10 * i, 584 + 5 * i]
  for (const [i, m] of moves.entries())
    assert.deepEqual(
      [pixel(m.before.position, game), pixel(m.state.position, game)],
      [point(i), point(i + 1)],
      `burning path ${i}`,
    )
  const live = room.filter((v) => v.pass.actors.get(id).visible)
  const steps = changeRows(live, (v) => v.pass.actors.get(id).position)
  const first = steps[0].row
  assert.equal(first.id, ritual[42].id)
  assert.equal(steps[1].row.id, ritual[43].id)
  assert.equal(steps[2].row.id, ritual[44].id)
  beat(
    steps.slice(2, 21).map((v) => v.row),
    0,
    18,
  )
  let k = 0,
    last = -1
  for (const v of live) {
    while (moves[k]?.order < v.pass.order) k++
    if (checkPose(v, game, id, point(k), 0, (k + 1) % 4)) last = k
  }
  assert.equal(last, 16)
  if (!game) assert.equal(k, 20)
  return { moves: moves.length, last }
}
const away = [
  ...walkPoses(20, 848, 584, -6, 3, 0),
  [720, 648, 0, 0],
  ...walkPoses(20, 720, 648, 6, 3, 3),
  [848, 712, 3, 9],
]
// Saving or handing over control does not pause the walk down the stairs.
// The fresh 112 probe may finish partway through that path. 113 must see
// the remainder and the exit, unless the saved character has already left.
export function stairExit(trace, prior, game, complete) {
  const id = 'e2216'
  const on = objectState(prior, 's126', 2216, 2)
  const shifts = walkEvents(trace, id)
  const hidden = trace.causes.filter((c) => {
    if (c.scene !== 's126' || c.phase !== 'command') return false
    if (game) return c.ip === 19666 && c.actor === 2216
    const command = c.occurrence.command.command
    return command?.kind === 'setEntityState' && command.target.entity === id
  })
  assert(on === 2 || on === 0)
  assert(hidden.length <= Number(Boolean(on)))
  const [hide] = hidden
  let start = away.length - 1
  if (on) {
    const state = game ? prior.gs.allEventObjects[2216] : prior.world.script.entityPos.s126[id]
    const [x, y] = game ? [state.x, state.y] : pixel([state.col, state.row, state.height], false)
    start = away.findIndex(([a, b]) => a === x && b === y)
    assert(start >= 33)
    if (shifts.length) assert.deepEqual(pixel(shifts[0].before.position, game), [x, y])
    if (complete) assert(hide, 'unfinished stair exit')
  }
  const end = start + shifts.length
  assert.deepEqual(
    shifts.map((q) => pixel(q.state.position, game)),
    away.slice(start + 1, end + 1).map((q) => q.slice(0, 2)),
  )
  if (hide) {
    assert.equal(end, away.length - 1)
    const hiddenPose = trace.events.find(
      (e) => e.kind === 'actor' && e.id === id && !e.state.visible && e.order > hide.order,
    )
    assert(hiddenPose, 'missing stair departure')
    assert.deepEqual(pixel(hiddenPose.state.position, game), [848, 712])
    if (shifts.length) assert(shifts.at(-1).order < hide.order)
    if (game) assert.deepEqual([hide.command.opcode, ...hide.command.operands], [73, 65535, 0, 0])
    else assert.equal(hide.occurrence.command.command.state, 0)
  }
  const active = (pass) => Boolean(on && (!hide || pass.order < hide.order))
  function inspect(room) {
    let i = start
    for (const q of room) {
      assert(!q.row.cast.some((a) => a.id === id))
      if (!active(q.pass)) continue
      while (shifts[i - start]?.order < q.pass.order) i++
      const [x, y, dir, frame] = away[i]
      assert(!checkPose(q, game, id, [x, y], dir, frame))
    }
    return { start, steps: shifts.length, exit: hide?.order ?? null }
  }
  return { active, inspect }
}

function household(ctx, room, game, cam, ritual, pages) {
  const friends = poses(room, game, 'e2217', tower([800, 560], [3, 0, 3, 2]))
  const near = [
    ...walkPoses(4, 864, 544, 6, 3, 3),
    [896, 560, 3, 9],
    ...walkPoses(7, 896, 560, -6, 3, 0),
    [848, 584, 0, 0],
  ]
  const moves = walkEvents(ctx.story, 'e2216')
  const expected = [...near, ...away].map((p) => p.slice(0, 2))
  assert(moves.length >= 48 && moves.length <= expected.length)
  assert.deepEqual(
    moves.map((m) => pixel(m.state.position, game)),
    expected.slice(0, moves.length),
    'aunt path',
  )
  const walk = changeRows(room, (v) => v.pass.actors.get('e2216').position)
  const count = walk.length - 1 - near.length
  assert(count >= 34 && count < away.length)
  // The first cameraPan update follows the last delay without an
  // intervening paint. Its two native steps have distinct log entries.
  const leave = away.filter((_, i) => i !== 14).slice(0, count)
  const aunt = poses(room, game, 'e2216', [
    [864, 544, 0, 0],
    ...near,
    [848, 584, 1, 3],
    [848, 584, 0, 0],
    ...leave,
  ])
  beat(aunt, 1, 13)
  beat(aunt, 14, 15, 600)
  beat(aunt, 16, 49)
  beat([ritual[49], aunt[1]], 0, 1, 200)
  beat([aunt[1], friends[1]], 0, 1, 900)
  assert.equal(aunt[30].id, cam[11].id)
  assert.equal(aunt[49].id, cam[30].id)
  // L19591 advances the automatic L19665 route twice before the
  // conversation. The next update belongs to the release, even when the
  // camera can only catch the top of her head on the stairs in 113.
  assert(aunt[51], 'missing two steps before the last exchange')
  beat([cam[30], friends[2], aunt[50], aunt[51]], 0, 3)
  assert(aunt[51].id <= pages.at(-2).frame)
  if (aunt[52]) assert(aunt[52].id > pages.at(-1).frame)
  for (const page of pages.slice(-2)) {
    const view = room.find((v) => v.row.id === page.frame)
    checkPose(view, game, 'e2216', [816, 696], 3, 9)
  }
  const shift = changeRows(room, (v) => leader(v.row).frame)
  assert.deepEqual(
    shift.map((v) => leader(v.row).frame),
    [9, 0],
  )
  beat([aunt[1], shift[1].row], 0, 1, 700)
  for (const v of room) {
    const pair = v.pass.actors.get('e2217').visible
    const ps = partyAt(v.row, pair ? [7] : [7, 2])
    assert.deepEqual(ps[0], [816, 552, v.row.id < shift[1].row.id ? 'right' : 'down'])
    if (!pair) assert.deepEqual(ps[1], [832, 560, 'right'])
  }
  return { flee: count, steps: near.length }
}
export function exorcism(ctx, room, bed, pages) {
  const game = ctx.r.engine === 'game'
  const answers = court(bed, game, pages)
  const cam = camera(room)
  const { ritual, shaman, prompts } = spells(room, game, pages)
  beat([cam[10], shaman[1]], 0, 1)
  const flight = burning(ctx, room, game, ritual)
  const escort = household(ctx, room, game, cam, ritual, pages)
  return { answers, prompts, flight, escort }
}
