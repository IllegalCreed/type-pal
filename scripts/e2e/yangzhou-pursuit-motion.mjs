import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { hasInk, sprite } from './story-world-frames.mjs'
import { destination, quadrant } from './suzhou-city-paths.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { changeRows, compact, directions, leader, pixel } from './suzhou-world-draws.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'

const times = (start, q) => Math.round(q.atMs - start.atMs)
const frame = (q) => q.id
function beat(base, row, count, tag) {
  const ms = times(base, row)
  assert(
    Math.abs(ms - count * 100) < 85,
    `${tag} at frame ${row.id} expected ${count * 100} ms, observed ${ms}`,
  )
}
const party = (row, assets = [2]) => partyAt(row, assets)
const at = (row, id) => {
  const pose = sprite(row, id)
  assert(pose, `${id} clipped at ${row.id}`)
  return [...pose.position, pose.facing, pose.frame]
}
function pagesIn(room, pages) {
  const frames = new Map(room.map(({ row }) => [row.id, row]))
  return pages.map((p) => {
    const row = frames.get(p.frame)
    assert(row && hasInk(row), `missing dialogue at frame ${p.frame}`)
    return row
  })
}
function actor(room, id, game) {
  const position = ({ pass }) => {
    const a = pass.actors.get(id)
    assert(a, `${id} missing from render ${pass.renderId}`)
    return [a.visible, ...pixel(a.position, game), a.facing]
  }
  for (const pair of room) {
    const pose = sprite(pair.row, id)
    if (!pose) continue
    const [visible, x, y, facing] = position(pair)
    assert(visible)
    assert.deepEqual(
      [...pose.position, pose.facing, Math.floor(pose.frame / 3)],
      [x, y, facing, directions.indexOf(facing)],
      `${id} frame ${pair.row.id}`,
    )
  }
  const changes = changeRows(room, position)
  return { poses: changes.map(position), rows: changes.map((q) => q.row) }
}
// Reconstruct the original two-axis snap, including the skew final strides
// at L14220 and L14315. The same speed is not used for Li's commanded walk.
function path(op, origin, labels, speed = 16) {
  let [x, y] = origin
  const route = []
  for (const ip of labels) {
    const [u, v] = destination(op(ip, speed === 16 ? 130 : speed === 6 ? 16 : 17))
    while (x !== u || y !== v) {
      assert(route.length < 120, `bad NPC route ${ip}`)
      const dx = u - x,
        dy = v - y
      const face = directions[quadrant(dx, dy)]
      if (Math.abs(dx) < speed || Math.abs(dy) < speed) {
        x = u
        y = v
      } else {
        x += Math.sign(dx) * speed
        y += (Math.sign(dy) * speed) / 2
      }
      route.push([true, x, y, face])
    }
  }
  return route
}
function footsteps(rows, id, spacing = 1, reset = -1) {
  const start = rows[0]
  for (const [i, row] of rows.entries()) {
    beat(start, row, i * spacing, id)
    const pose = sprite(row, id)
    if (pose)
      assert.equal(
        pose.frame % 3,
        [1, 0, 2, 0][(reset > 0 && i >= reset ? i - reset : i) % 4],
        `${id} stride ${i + 1} at ${row.id}`,
      )
  }
}
const resting = (room, after) => room.find(({ row }) => row.id > after.id && !hasInk(row))?.row
function origin(actors, scene, id) {
  const a = actors.get(scene).get(id)
  return [a.x, a.y]
}
function holds(room, samples) {
  return samples.slice(0, -1).map((sample, i) => {
    const next = samples[i + 1]
    const empty = room.filter(({ row }) => row.id > sample.id && row.id < next.id && !hasInk(row))
    return empty.map(({ row }) => row)
  })
}

export function mansionMotion(ctx, source, views, actors, pages) {
  const room = views[0].rooms.at(-1)
  const game = ctx.r.engine === 'game'
  const op = script(source.commands)
  const samples = pagesIn(room, pages)
  assert.equal(samples.length, 27)
  const ji = actor(room, 'e1650', game)
  const spot = origin(actors, 's089', 'e1650')
  assert.deepEqual(ji.poses, [
    [true, ...spot, 'up'],
    [true, ...spot, 'down'],
  ])
  assert(!hasInk(ji.rows[1]) && ji.rows[1].id < samples[0].id)
  const lin = actor(room, 'e1659', game)
  const start = origin(actors, 's089', 'e1659')
  assert.deepEqual(op(14000, 73), [1660, 2, 0])
  const away = path(op, start, [14220])
  const finish = [false, ...away.at(-1).slice(1)]
  assert.deepEqual(lin.poses, [
    [false, ...start, 'down'],
    [true, ...start, 'down'],
    ...away,
    finish,
  ])
  const steps = lin.rows.slice(2, -1)
  footsteps(steps, 'e1659')
  const split = lin.rows[1]
  assert.equal(split.id, resting(room, samples[24]).id)
  beat(split, steps[0], 2, 'L14001')
  const [dx, dy] = op(14005, 110)
  assert.deepEqual(op(14007, 110), [dx, dy, 0])
  const before = [1040, 1112],
    retreat = [before[0] + dx, before[1] + dy]
  const after = [retreat[0] + dx, retreat[1] + dy]
  for (const [i, row] of samples.entries()) {
    assert.deepEqual(at(row, 'e1650'), [...spot, 'down', 0])
    assert.deepEqual(
      party(row, i < 25 ? [2, 7] : [2]),
      i < 25
        ? [
            [...before, 'up'],
            [992, 1136, 'up'],
          ]
        : [[...after, i === 25 ? 'down' : 'up']],
    )
  }
  const turns = changeRows(
    room.filter(({ row }) => row.id >= split.id).map((q) => q.row),
    (row) => party(row)[0],
  )
  const li = turns.map((row) => party(row)[0])
  assert.deepEqual(li, [
    [...before, 'down'],
    [...retreat, 'down'],
    [...after, 'down'],
    [...after, 'up'],
    [...after, 'down'],
  ])
  beat(split, turns[1], 1 + op(14004, 9)[0], 'L14005')
  beat(turns[1], turns[2], Math.max(1, op(14006, 9)[0]), 'L14007')
  assert(!hasInk(turns[1]) && !hasInk(turns[2]))
  assert(turns[2].id < samples[25].id && samples[25].id < turns[3].id)
  assert(turns[3].id < samples[26].id && samples[26].id < turns[4].id)
  const firstAfter = room.find(({ row }) => row.id >= turns[2].id && hasInk(row)).row
  beat(turns[2], firstAfter, op(14008, 9)[0], 'L14008')
  const breaks = holds(room, samples)
  for (const [i, empty] of breaks.entries()) {
    const a = source.groups[i].rows.at(-1).ip,
      b = source.groups[i + 1].rows[0].ip
    if (source.commands.slice(a + 1, b).some((c) => c.opcode === 5))
      assert(empty.length, `L${a} missing a cleared frame`)
  }
  if (ctx.fresh) {
    const fresh = views[1].rooms[0]
    assert.deepEqual(actor(fresh, 'e1650', game).poses, [ji.poses.at(-1)])
    assert.deepEqual(actor(fresh, 'e1659', game).poses, [finish])
    assert.deepEqual(
      compact(fresh, ({ row }) => party(row)[0]),
      [
        [...after, 'down'],
        [1008, 1128, 'down'],
      ],
    )
  }
  return {
    shared: { ji: ji.poses, leaving: lin.poses, retreat: li },
    separation: {
      turn: ji.rows[1].id,
      departure: lin.rows.slice(1).map(frame),
      party: turns.map(frame),
    },
  }
}

// The original camera pans beyond the left edge of Li's 22 px sprite.
// The ordered steps and the dwell on the well are checked below.
export function pursuitCamera(row) {
  const [x, y] = row.world.camera
  const li = leader(row)
  if (li && equal(li.position, [x + 160, y + 112])) return true
  if (row.world.scene !== 's086' || y !== 128 || x < 160 || x > 352 || (x - 160) % 4 !== 0)
    return false
  if (x >= 332) return !li
  return equal(li?.position, [320, 240])
}

function cityRoof(room, samples, op, actors, game) {
  const [a, b] = samples
  const lin = actor(room, 'e1614', game)
  const start = origin(actors, 's084', 'e1614')
  const run = path(op, start, [14213, 14214, 14215, 14216, 14217])
  assert.deepEqual(lin.poses, [
    [true, ...start, 'right'],
    [true, ...start, 'left'],
    ...run,
    [true, 416, 176, 'up'],
  ])
  assert.deepEqual(at(a, 'e1614'), [...start, 'right', 9])
  assert.deepEqual(at(b, 'e1614'), [...start, 'left', 3])
  assert.equal(resting(room, a).id, lin.rows[1].id)
  const release = resting(room, b)
  const movement = lin.rows.slice(2, -1)
  footsteps(movement, 'e1614')
  beat(release, movement[0], 1, 'L14213')
  beat(movement.at(-1), lin.rows.at(-1), 1, 'L14218')
  const turns = changeRows(
    room.filter(({ row }) => row.id <= lin.rows.at(-1).id).map((q) => q.row),
    (row) => party(row)[0],
  )
  assert.deepEqual(
    turns.map((row) => party(row)[0]),
    ['right', 'up', 'left'].map((dir) => [1088, 464, dir]),
  )
  beat(release, turns[1], op(14035, 9)[0], 'L14035')
  beat(turns[1], turns[2], op(14037, 9)[0], 'L14037')
  return lin
}

function wallWalk(room, samples, op, actors, game) {
  const lin = actor(room, 'e1631', game)
  const start = origin(actors, 's086', 'e1631')
  const run = path(op, start, [14293, 14294])
  // The last run step and L14259 commit on the same beat.
  const spot = run.at(-1).slice(1, 3)
  const back = path(op, spot, [14314, 14315])
  const end = back.at(-1).slice(1, 3)
  assert.deepEqual(lin.poses, [
    ...['left', 'up', 'right', 'up', 'right'].map((dir) => [true, ...start, dir]),
    ...run.slice(0, -1),
    [true, ...spot, 'up'],
    [true, ...spot, 'right'],
    ...back,
    [true, ...end, 'right'],
    [false, ...end, 'right'],
  ])
  assert(!hasInk(lin.rows[1]) && lin.rows[1].id < samples[0].id)
  assert.deepEqual(
    [0, 4, 5, 7].map((i) => resting(room, samples[i]).id),
    [2, 3, 4, 13].map((i) => lin.rows[i].id),
  )
  for (const [i, row] of samples.entries()) {
    const face = [6, 9, 9, 9, 9, 6, 9, 6, 9, 9, 9][i]
    const p = i < 7 ? start : i < 10 ? spot : end
    assert.deepEqual(at(row, 'e1631'), [...p, directions[face / 3], face])
    const expected = i < 8 ? [480, 176, 'down'] : i < 10 ? [320, 240, 'down'] : [400, 200, 'right']
    assert.deepEqual(party(row), [expected])
  }
  const gaps = holds(room, samples)
  assert(
    gaps.every((g) => g.length),
    'every pursuit dialogue has a cleared interval',
  )
  beat(
    gaps[5][0],
    room.find(({ row }) => row.id > samples[5].id && row.id > gaps[5][0].id && hasInk(row)).row,
    op(14252, 9)[0],
    'L14252',
  )
  beat(gaps[6][0], lin.rows[5], 1, 'L14293')
  beat(gaps[6][0], lin.rows[12], op(14258, 9)[0], 'L14258')
  footsteps(lin.rows.slice(5, 13), 'e1631', 1, 6)
  footsteps(lin.rows.slice(14, 20), 'e1631', 1, 2)
  beat(lin.rows[19], lin.rows[20], 1, 'L14316')
  assert(lin.rows.at(-1).id > samples.at(-1).id)
  const hide = changeRows(gaps[7], (q) => leader(q).position)
  const [x, y] = destination(op(14265, 123))
  const strides = Array.from({ length: 10 }, (_, i) => [
    480 - 16 * (i + 1),
    Math.min(y, 176 + 8 * (i + 1)),
    'down',
  ])
  assert.equal(strides.at(-1)[0], x)
  // On the last step L14266 may already have opened the new dialogue.
  const steps = changeRows([...hide, samples[8]], (q) => leader(q).position)
  assert.deepEqual(
    steps.map((row) => party(row)[0]),
    strides,
  )
  footsteps(steps.slice(0, 9), 'party')
  return { lin, hiding: strides, behindWall: gaps.at(-1) }
}

function spying(rows, op) {
  const clip = changeRows(rows, (q) => q.world.camera)
  const pan = (x, ip) => {
    const [dx, dy, count] = op(ip, 127)
    assert.equal(dy, 0)
    return Array.from({ length: count }, (_, i) => [x + (i + 1) * dx, 128])
  }
  const forward = pan(160, 14275),
    reverse = pan(forward.at(-1)[0], 14277)
  const expected = [...forward, ...reverse]
  const count = expected.length
  const planned = clip.slice(0, count)
  assert.deepEqual(
    planned.map((q) => q.world.camera),
    expected,
  )
  assert(
    rows.every((q) => !hasInk(q) && pursuitCamera(q)),
    'dialogue or wrong camera during the pan',
  )
  for (const [i, q] of planned.entries()) {
    beat(
      i < forward.length ? planned[0] : planned[forward.length],
      q,
      i < forward.length ? i : i - forward.length,
      'L14275/77',
    )
  }
  beat(
    planned[forward.length - 1],
    planned[forward.length],
    1 + op(14276, 9)[0],
    'well inspection hold',
  )
  const up = clip.slice(count)
  const end = destination(op(14280, 122))
  const retreat = Array.from({ length: 10 }, (_, i) => [320 + (i + 1) * 8, 240 - (i + 1) * 4])
  assert.deepEqual(retreat.at(-1), end)
  // The final L14280 stride, turnaround and next cue may be one paint.
  assert.deepEqual(
    up.map((q) => leader(q).position),
    retreat.slice(0, up.length),
  )
  assert(up.length === 9 || up.length === 10)
  beat(planned.at(-1), up[0], 1 + op(14279, 9)[0], 'L14279')
  footsteps(up.slice(0, 9), 'party')
  return { planned, cameras: expected, up }
}

// L14275 pans for 48 updates. Game enters the wait without an automatic
// update on that tick, then finishes the wait and starts the return pan in
// the same tick. Reconstruct both updates before comparing drawn poses.
function wellActors(room, op, game, actors, planned, story) {
  const first = room.find((q) => q.row === planned[0]).pass.tick
  const commands = story.causes.filter((q) => q.phase === 'command')
  const pan = op(14275, 127)[2]
  const reverse = pan + op(14276, 9)[0]
  if (game) {
    for (const [ip, beat] of [
      [14275, 0],
      [14276, pan],
      [14277, reverse],
    ]) {
      assert.deepEqual(
        commands.filter((q) => q.ip === ip).map((q) => q.tick - first),
        [beat],
      )
    }
  }
  const updates = Array.from({ length: reverse + 6 }, (_, i) => i).flatMap((t) =>
    game && t === pan ? [] : game && t === reverse ? [t, t] : [t],
  )
  const robe = origin(actors, 's086', 'e1632')
  const walk = path(op, robe, [14296, 14297], 4)
  const corner = path(op, robe, [14296], 4).length
  const well = walk.at(-1).slice(1, 3)
  // The original 0x11 checks one-based event ID against the actual global
  // frame counter. In Reforge each new destination starts a new move.
  const slow = game
    ? updates.filter((t) => ((t + first) & 1) !== (1633 & 1)).slice(0, walk.length)
    : walk.map((_, i) => 2 * i + Number(i < corner))
  const turns = [14299, 14300, 14302, 14304, 14305].map((ip) => [
    true,
    ...well,
    directions[op(ip, 15)[0]],
  ])
  const intervals = [
    op(14298, 9)[0] + 1,
    1,
    op(14301, 9)[0] + 1,
    op(14303, 9)[0] + 1,
    1,
    op(14306, 9)[0] + 2,
  ]
  let time = slow.at(-1)
  const faces = intervals.map((dt) => {
    time += dt
    return time
  })
  const out = path(op, well, [14310, 14311], 6)
  assert.deepEqual(origin(actors, 's086', 'e1633'), well)
  const next = faces.at(-1) - 1
  const fast = updates.slice(updates.indexOf(next) + Number(!game))
  const final = [false, ...out.at(-1).slice(1)]
  const pathEvents = story.events.filter(
    (q) =>
      q.kind === 'actor' && q.source === (game ? 'commit:npcWalkTo' : 'commit:meta.entity.pos'),
  )
  const check = (id, start, heading, spawn, route, ticks, poses, remaining) => {
    const events = story.events.filter(
      (q) => q.kind === 'actor' && q.id === id && q.source.startsWith('commit:'),
    )
    const appeared = events.find((q) => q.state.visible)
    assert.deepEqual(
      [appeared.tick - first, ...pixel(appeared.state.position, game), appeared.state.facing],
      [spawn, ...start, heading],
    )
    assert.deepEqual(
      pathEvents
        .filter((q) => q.id === id)
        .map((q) => [q.tick - first, ...pixel(q.state.position, game)]),
      route.map((p, i) => [ticks[i], ...p.slice(1, 3)]),
      `${id} native moves`,
    )
    const initial = [false, ...start, heading]
    const active = [true, ...start, heading]
    const schedule = new Map([[spawn, { pose: active }]])
    for (const [i, pose] of route.entries()) schedule.set(ticks[i], { pose, i })
    for (const [i, pose] of poses.entries()) schedule.set(remaining[i], { pose })
    const actual = actor(room, id, game)
    assert.deepEqual(
      actual.poses,
      [initial, ...[...schedule.values()].map(({ pose }) => pose)],
      `${id} every visible step`,
    )
    const tickOf = new Map(room.map((q) => [q.row.id, q.pass.tick - first]))
    assert.deepEqual(
      actual.rows.slice(1).map((row) => tickOf.get(row.id)),
      [...schedule.keys()],
      `${id} cadence`,
    )
    const corner =
      id === 'e1632' ? path(op, start, [14296], 4).length : path(op, start, [14310], 6).length
    for (const [k, { i }] of [...schedule.values()].entries()) {
      const row = actual.rows[k + 1]
      const image = sprite(row, id)
      if (!image || i === undefined) continue
      const gesture = i === route.length - 1 ? 0 : [1, 0, 2, 0][(i >= corner ? i - corner : i) % 4]
      assert.equal(image.frame % 3, gesture, `${id} stride ${i} at ${row.id}`)
    }
    return actual.rows.slice(1).map(frame)
  }
  const rest = [...turns, [false, ...well, 'up']]
  const robeFrames = check('e1632', robe, 'left', 0, walk, slow, rest, faces)
  const wellFrames = check('e1633', well, 'up', next, out, fast, [final], [fast[out.length]])
  return { lookout: [...walk, ...rest], entry: out, robeFrames, wellFrames }
}

export function pursuitMotion(ctx, source, views, actors, pages) {
  const [, street, wall] = views[0].rooms
  const game = ctx.r.engine === 'game'
  const op = script(source.commands)
  assert.equal(pages.length, 13)
  const streetRun = cityRoof(street, pagesIn(street, pages.slice(0, 2)), op, actors, game)
  const samples = pagesIn(wall, pages.slice(2))
  const { lin, hiding, behindWall } = wallWalk(wall, samples, op, actors, game)
  const { planned, cameras, up } = spying(behindWall, op)
  beat(planned.at(-1), lin.rows[14], 2, 'L14314')
  beat(up[0], lin.rows[17], 0, 'L14280')
  const { lookout, entry, robeFrames, wellFrames } = wellActors(
    wall,
    op,
    game,
    actors,
    planned,
    ctx.story,
  )
  const pairs = [
    [400, 200, 'right'],
    [384, 208, 'up'],
  ]
  for (const { row } of wall.filter(({ row }) => row.id >= lin.rows.at(-1).id))
    assert.deepEqual(party(row, [7, 2]), pairs)
  if (ctx.fresh) {
    const fresh = views[1].rooms[0]
    for (const id of ['e1631', 'e1632', 'e1633'])
      assert(fresh.every(({ pass }) => pass.actors.get(id).visible === false))
    assert.deepEqual(
      compact(fresh, ({ row }) => party(row, [7, 2])),
      [
        pairs,
        [
          [416, 192, 'up'],
          [376, 212, 'up'],
        ],
      ],
    )
  }
  return {
    shared: { streetRun: streetRun.poses, wall: lin.poses, hiding, cameras, lookout, entry, pairs },
    pursuit: {
      street: streetRun.rows.map(frame),
      wall: lin.rows.map(frame),
      pan: planned.map(frame),
      robeFrames,
      wellFrames,
      return: up.map(frame),
    },
  }
}
