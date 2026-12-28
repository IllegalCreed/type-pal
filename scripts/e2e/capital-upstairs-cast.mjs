import assert from 'node:assert/strict'
import { stride } from './capital-patrol.mjs'
import { destination, walkEvents } from './suzhou-city-paths.mjs'
import { cycle, freeClock, settle } from './suzhou-party-clock.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { changeRows, directions, leader, pixel } from './suzhou-world-draws.mjs'

function elapsed(start, end, ms, label) {
  const actual = end.atMs - start.atMs
  assert(
    Math.abs(actual - ms) < 85,
    `${label} at ${end.id}: ${Math.round(actual)}ms, expected ${ms}`,
  )
}

// A moving NPC lands the final 4 or 5 pixels without another gait tick.
// The owner points halfway through L16043 and resumes from that location.
function escort(commands, add) {
  let from = [1120, 1120],
    phase = 0
  function walk(ip, anchor, start, count = Infinity) {
    const q = commands[ip]
    assert.equal(q.opcode, 16)
    const op = { ip, to: destination(q.operands), speed: 3 }
    for (let i = 0; i < count; i++) {
      const { pos, advance, dir } = stride(from, op, true)
      from = pos
      phase = advance ? (phase + 1) % 4 : 0
      const turn = i === count - 1
      add(anchor, start + 100 * i, from, turn ? 2 : dir, turn ? 0 : cycle[phase])
      if (!advance) return
      if (turn) phase = 0
    }
  }
  walk(16034, null, 0)
  walk(16035, null, 500)
  walk(16036, null, 1800)
  add(null, 3100, from, 2, 0)
  add(null, 3700, from, 3, 0)
  add(6, 0, from, 2, 0)
  add(8, 0, from, 3, 0)
  add(9, 0, from, 2, 0)
  walk(16042, 11, 100)
  walk(16043, 11, 1100, 8)
  walk(16043, 12, 100)
  walk(16044, 12, 1100)
  walk(16045, 12, 1300)
}

function actor(id, room, game, plan, origin) {
  const shown = room.filter((v) => v.pass.actors.get(id).visible)
  assert.equal(shown[0], room[0])
  const poses = changeRows(shown, (q) => {
    const a = q.pass.actors.get(id)
    return [a.position, a.facing]
  })
  assert.equal(poses.length, plan.length, id)
  let index = 0
  for (const q of shown) {
    if (q === poses[index + 1]) index++
    const [anchor, ms, pos, dir, frame] = plan[index]
    checkPose(q, game, id, pos, dir, frame)
    if (index && q === poses[index]) elapsed(origin(anchor), q.row, ms, id)
  }
  return shown.length
}

// Game keeps the saved party phase through the three scene transfers.
// An idle explore tick settles it even when the input was Search. The
// two visits to the counter therefore include two separate idle beats.
// Derive the first foot before inspecting any movement in the guest room.
function guestPhase(story, rooms) {
  let phase = story.gameRestores[0].payload.gs.walkingFrame.stepFrame
  assert([0, 1, 2, 3].includes(phase))
  const clock = freeClock(story, true)
  const legs = walkEvents(story, 'party')
  for (const [i, room] of rooms.slice(0, 3).entries()) {
    const { scene, sceneVisit } = room[0].pass
    const scoped = legs.filter((e) => e.sceneVisit === sceneVisit)
    const manual = scoped.filter((e) => e.source === 'commit:tickSceneInput')
    const moved = new Set(manual.map((e) => e.tick))
    assert.equal(moved.size, [90, 11, 2][i])
    const { free } = clock(scene, sceneVisit)
    assert(manual.every((e) => free.has(e.tick)))
    for (const tick of free) phase = moved.has(tick) ? (phase + 1) % 4 : settle(phase)

    // L36365..92 advances the same clock in twelve independent nudges.
    const nudges = scoped.filter((e) => e.source === 'commit:applyRawOpcode')
    assert.equal(nudges.length, i === 1 ? 12 : 0)
    for (const move of nudges) {
      assert(move.tick > Math.max(...free))
      const cmd = story.causes.find(
        (q) =>
          q.phase === 'command' &&
          q.tick === move.tick &&
          q.channel === 'trigger' &&
          q.command.opcode === 110,
      )
      assert(cmd && cmd.ip >= 36366 && cmd.ip <= 36390 && cmd.order < move.order)
      phase = (phase + 1) % 4
    }
  }
  return phase
}

function arrival(room, game, commands, origin, pages, initial) {
  const end = pages[30].frame
  const all = room.filter(({ row }) => row.id <= end)
  const steps = changeRows(all, (q) => [
    leader(q.row).position,
    leader(q.row).facing,
    leader(q.row).frame,
  ])
  const expected = []
  function pose(anchor, ms, pos, dir, f = 0) {
    expected.push([anchor, ms, pos, dir, dir * 3 + f])
  }
  const start = destination(commands[16048].operands)
  pose(null, 0, start, 2)
  // Game settles each completed PartyWalkTo. Reforge timeline nudges
  // settle on a change of heading. The scripted turn at L16051 points
  // up before the second leg, so its first nudge preserves that phase.
  let pos = start,
    phase = initial,
    heading = 2
  function leg(ip, n, delta, at, dir, last) {
    const op = commands[ip]
    assert.equal(op.opcode, 122)
    if (!game && heading !== dir) phase = settle(phase)
    for (let i = 0; i < n; i++) {
      phase = (phase + 1) % 4
      pos = pos.map((x, k) => x + delta[k])
      if (i === n - 1) {
        assert.deepEqual(pos, destination(op.operands))
        if (game) phase = settle(phase)
        heading = last ?? dir
        if (last === undefined) continue
        pose(null, at + 100 * i, pos, last)
      } else pose(null, at + 100 * i, pos, dir, cycle[phase])
    }
  }
  leg(16050, 6, [-8, -4], 700, 1, 2)
  // The first left stride and final upward stride share a native tick.
  leg(16053, 14, [8, -4], 1600, 2)
  leg(16054, 6, [-8, -4], 2900, 1, 1)
  pose(11, 800, pos, 0)
  pose(12, 1400, pos, 1)
  pose(13, 100, pos, 0)
  pose(13, 700, pos, 1)
  assert.equal(steps.length, expected.length, 'party changes')
  for (const [i, q] of steps.entries()) {
    const [anchor, ms, point, dir, frame] = expected[i],
      a = leader(q.row)
    assert.deepEqual(
      [a.position, a.facing, a.frame],
      [point, directions[dir], frame],
      `party at ${q.row.id}`,
    )
    if (i) elapsed(origin(anchor), q.row, ms, 'party')
  }
}

export function welcome(rooms, source, game, pages, story) {
  const room = rooms[3]
  const first = room.find((v) => !v.row.fading).row
  const origin = (i) =>
    i === null ? first : room.find(({ row }) => row.id > pages[i].frame && !row.slots.length).row
  const plan = []
  escort(source.commands, (anchor, ms, pos, dir, f) =>
    plan.push([anchor, ms, pos, dir, dir * 3 + f]),
  )
  const n = actor('e2316', room, game, plan, origin)
  elapsed(origin(12), room[n].row, 1500, 'departure')
  assert(room.slice(n).every((q) => !q.pass.actors.get('e2316').visible))
  const turns = [
    [null, 0, 3],
    [null, 3200, 0],
    [7, 200, 3],
    [9, 100, 0],
    [12, 2000, 3],
    [23, 400, 0],
    [25, 0, 3],
  ]
  actor(
    'e2315',
    room,
    game,
    turns.map(([a, t, d]) => [a, t, [1104, 1000], d, d]),
    origin,
  )
  arrival(room, game, source.commands, origin, pages, game ? guestPhase(story, rooms) : 0)
  for (const [a, i, t] of [
    [null, 6, 3800],
    [11, 12, 1900],
    [12, 13, 2400],
    [13, 14, 800],
    [23, 24, 1000],
  ]) {
    const line = room.find(({ row }) => row.atMs > origin(a).atMs && row.slots.length)
    assert(line.row.id <= pages[i].frame)
    elapsed(origin(a), line.row, t, 'speech')
  }
  return { escort: plan.length, turns }
}

// The guest at the opposite corner is outside this route's viewport.
// His authored Reforge pose is L35630's result. Game applies L35630
// only once the arrival fade releases automatic actions.
export function farGuest(ctx, source, views) {
  const op = source.commands[35630]
  assert.equal(op.opcode, 15)
  const game = ctx.r.engine === 'game',
    id = 'e2309'
  for (const [i, view] of views.entries()) {
    const room = view.rooms.at(-1)
    const command = (i ? ctx.fresh : ctx.story).causes.find(
      (q) =>
        q.phase === 'command' &&
        (game
          ? q.actor === 2309 && q.ip === 35630
          : q.occurrence?.self?.entity === id &&
            q.occurrence?.command?.command?.kind === 'setEntityFacing'),
    )
    assert(command)
    for (const { pass, row } of room) {
      const a = pass.actors.get(id)
      assert(!row.cast.some((sprite) => sprite.id === id))
      const dir = game && !i && pass.order < command.order ? 'left' : directions[op.operands[0]]
      assert.deepEqual([pixel(a.position, game), a.facing], [[624, 1768], dir])
    }
  }
}
