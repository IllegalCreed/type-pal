import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { activeWorldTicks, directions, pixel } from './suzhou-world-draws.mjs'

export const destination = ([x, y, h]) => [32 * x + 16 * h, 16 * y + 8 * h]
export const quadrant = (dx, dy) => (dy < 0 ? (dx < 0 ? 1 : 2) : dx < 0 ? 0 : 3)
export const walkEvents = (story, id) =>
  story.events.filter(
    (e) =>
      e.id === id &&
      e.kind === 'actor' &&
      e.before &&
      e.source !== 'commit:entity.pos' &&
      !equal(e.before.position, e.state.position),
  )

// All waypoint walks in these visits are diamond-axis walks. Verify the
// authored sequence even for the portion preceding an actor's first paint.
const roads = {
  e410: [7266, 7281],
  e411: [7283, 7304],
  e429: [7245, 7264],
  e480: [7101, 7236],
  e521: [7346, 7355],
  e408: [36058, 36122],
  e425: [7012, 7072],
}
const speeds = { 16: 3, 17: 2 }
const decode = (v) => (v > 32767 ? v - 65536 : v)
const rawSteps = (c) => c.opcode >= 11 && c.opcode <= 14

// Re-entering the street after the arena resumes the walking script at its
// checkpoint. It begins four small steps farther down than on the first
// visit. Verify the saved foot against its cursor before rotating the ring.
function resumedTeller(ctx, route, initial) {
  const first = route.findIndex((c) => c.ip === 7039)
  const rotate = (n) => route.slice(n).concat(route.slice(0, n))
  if (ctx.game) {
    const saved = ctx.story.gameRestores[0].payload.gs.allEventObjects[425]
    const ip = saved.autoCursor?.ip ?? Number(saved.autoLabel.slice(2))
    const n = route.findIndex((c) => c.ip >= ip)
    const offset = n < 0 ? 0 : n
    const dx = route.slice(0, offset).reduce((x, s) => x + (s.dir === 2 ? 4 : -4), 0)
    assert.deepEqual(initial, [1200 + dx, 792 - dx / 2], 'wrong saved Game e425 foot')
    return rotate(offset)
  }
  const data = ctx.story.restoreCommits[0].payload
  const { cursor } = data.sceneRuntime.s023.automatic.e425
  const special = cursor.behavior === 'legacy-001'
  assert(special || cursor.behavior === 'default', 'unknown e425 route')
  const frames = cursor.resume.frames
  const owner = frames[special ? 0 : 1]
  const steps = special
    ? [0, 2, 11, 12, 12, 12, 12, 12, 16, 16]
    : [0, 3, 7, 8, 8, 8, 8, 8, 10, 19, 20, 20, 20, 20, 20, 23, 24, 24]
  let n = steps[owner.index]
  if (owner.control?.kind === 'repeat') {
    const child = frames[special ? 1 : 2]
    n += owner.control.iteration - 1 + Number(child?.index > 0)
  }
  const index = (n + (special ? first : 0)) % route.length
  const dx = route.slice(0, index).reduce((x, s) => x + (s.dir === 2 ? 4 : -4), 0)
  assert.deepEqual(initial, [1200 + dx, 792 - dx / 2], 'wrong restored e425 route')
  return rotate(index)
}
function itinerary(ctx, id, initial) {
  const [first, last] = roads[id]
  const route = []
  for (let ip = first; ip <= last; ip++) {
    const c = ctx.commands[ip]
    if (rawSteps(c)) route.push({ ip, dir: c.opcode - 11 })
    if (speeds[c.opcode]) route.push({ ip, to: destination(c.operands), speed: speeds[c.opcode] })
    if (c.opcode === 108) route.push({ ip, shift: c.operands.slice(1).map(decode) })
  }
  if (id === 'e425' && ctx.report.fragment === '028-morning')
    return resumedTeller(ctx, route, initial)
  return route
}

// A field step into a static zone acquires control immediately. The next
// two cadences scan and dispatch the contact before any automatic movement.
// The run can report the pre- or post-update tick. Use the actual cadence
// order and the common native refresh to identify those two updates.
export function zoneBarriers({ story, scene, scenes }) {
  const barriers = new Set()
  for (const run of story.causes) {
    if (
      run.scene !== scene ||
      run.phase !== 'run-started' ||
      run.timing !== 'interactive' ||
      run.scope !== 'flow'
    )
      continue
    const zone = scenes[scene].eventObjects.find((o) => `e${o.id}` === run.author?.entity)
    if (!zone || zone.spriteNum || zone.triggerMode < 4) continue
    const key = `touch boundary ${run.author.entity}`
    const prior = (e) => e.scene === scene && e.sceneVisit === run.sceneVisit && e.order < run.order
    const lock = story.events.findLast((e) => prior(e) && e.kind === 'control')
    const step = story.events.findLast(
      (e) =>
        prior(e) && e.kind === 'actor' && e.id === 'party' && e.source === 'commit:player.input',
    )
    assert(lock && !lock.state && step && step.tick === lock.tick && step.order < lock.order, key)
    const [x, y] = pixel(step.state.position, false)
    assert(Math.abs(x - zone.x) + 2 * Math.abs(y - zone.y) < 32 * (zone.triggerMode - 4) + 16, key)
    const ticks = story.causes.filter(
      (c) =>
        prior(c) && c.order > lock.order && c.phase === 'cadence' && c.after.tick > c.before.tick,
    )
    const t = step.tick
    assert.deepEqual(
      ticks.map((c) => [c.before.tick, c.after.tick]),
      [
        [t, t + 1],
        [t + 1, t + 2],
      ],
      key,
    )
    assert.deepEqual(run.clock, ticks[1].clock, key)
    for (const c of ticks) barriers.add(c.order)
  }
  return barriers
}

function launches(ctx, id, calls, route, moves, initial, talks) {
  const { game, story } = ctx
  if (game) {
    const due = calls.filter(
      ({ command: c, tick }) =>
        rawSteps(c) ||
        c.opcode === 108 ||
        c.opcode === 16 ||
        (c.opcode === 17 && tick % 2 === Number(id.slice(1)) % 2),
    )
    assert.deepEqual(
      moves.map((e) => [e.tick, e.state.autoIp]),
      due.map((c) => [c.tick, c.ip]),
      `missing native steps ${id}`,
    )
    return
  }
  const slots = story.causes.filter((c) => c.entity === id && c.slot?.source === 'auto')
  if (route[0].dir !== undefined) {
    const due = slots.filter((c) => c.phase === 'motion-slot-committed' && c.slot.kind === 'step')
    assert.deepEqual(
      moves.map((c) => c.tick),
      due.map((c) => c.tick),
      `wrong step commits ${id}`,
    )
    for (const [i, c] of due.entries())
      assert.equal(c.slot.dir, directions[route[i % route.length].dir], `step direction ${id}`)
    return
  }
  const touches = zoneBarriers(ctx)
  const clock = story.causes.filter(
    (c) =>
      c.phase === 'cadence' &&
      !touches.has(c.order) &&
      c.after.tick > c.before.tick &&
      c.lifecycle.activations.some((a) => a.entity === id && !a.aborted),
  )
  const issued = slots.filter((c) => c.phase === 'motion-slot-registered' && c.slot.kind === 'move')
  const words = calls.filter((c) => c.command.kind === 'moveEntity')
  const path = route.filter((c) => c.to)
  assert.equal(issued.length, words.length, `missing movement registration ${id}`)
  // Stair offsets commit outside the motion slot. Bind them to their
  // authored command before including the displacement in the next trip.
  const offsets = moves.filter((m) => m.source === 'commit:e.pos')
  const nudges = calls.filter((c) => c.command.kind === 'nudgeEntity')
  assert.deepEqual(
    offsets.map((m) => [
      m.tick,
      pixel(m.state.position, false).map((v, i) => v - pixel(m.before.position, false)[i]),
    ]),
    nudges.map(({ tick, command: c }) => [tick, [c.dx, c.dy]]),
    `missing stair commit ${id}`,
  )
  let j = 0,
    offset = 0,
    point = initial
  const due = []
  for (const [i, c] of issued.entries()) {
    const { slot } = c,
      { to, speed } = path[j % path.length]
    const op = words[i]
    assert.deepEqual(
      [c.tick, slot.to, slot.speed, slot.activationOwnerId],
      [op.tick, op.command.to, op.command.speed, id],
      `mismatched motion slot ${id}`,
    )
    assert.deepEqual(
      [pixel([slot.to.col, slot.to.row, slot.to.height], false), slot.speed],
      [to, speed === 3 ? 'normal' : 'slow'],
      `wrong destination ${id}`,
    )
    const finish = slots.find(
      (a) =>
        a.slotId === c.slotId &&
        ['motion-slot-cancelled', 'motion-slot-committed'].includes(a.phase),
    )
    const ticks = clock
      .filter(
        (t) =>
          t.after.tick > c.tick &&
          (!finish || t.after.tick <= finish.tick) &&
          !talks.some((v) => v.start < t.order && t.order < v.end),
      )
      .map((t) => t.after.tick)
    while (offsets[offset]?.order < c.order) {
      const { dx, dy } = nudges[offset++].command
      point = [point[0] + dx, point[1] + dy]
    }
    const n = Math.ceil(Math.abs(to[1] - point[1]) / speed)
    const step = speed === 3 ? 1 : 2,
      first = Number(slot.slowRestPending)
    const last = ticks[first + (n - 1) * step]
    const done = finish?.phase === 'motion-slot-committed'
    assert.equal(done ? finish.tick : undefined, last, `wrong travel duration ${id}`)
    for (let k = 0; k < n && ticks[first + k * step] !== undefined; k++)
      due.push(ticks[first + k * step])
    if (done) {
      j++
      point = to
    } else if (finish)
      point = pixel(moves.findLast((m) => m.tick <= finish.tick)?.state.position, game)
  }
  assert.deepEqual(
    moves.filter((e) => e.source === 'commit:meta.entity.pos').map((e) => e.tick),
    due,
    `wrong travel clock ${id}`,
  )
}

export function pathEvents(ctx, id, calls, initial, talks) {
  if (!roads[id]) return []
  const route = itinerary(ctx, id, initial)
  const moves = walkEvents(ctx.story, id)
  launches(ctx, id, calls, route, moves, initial, talks)
  let index = 0,
    point = initial
  return moves.map((m) => {
    const { ip, to, speed, shift, dir } = route[index % route.length]
    const key = `${id} L_${ip} at ${m.tick}`
    assert.deepEqual(pixel(m.before.position, ctx.game), point, `discontinuity ${key}`)
    if (ctx.game) assert.equal(m.state.autoIp, ip, `order ${key}`)
    let facing = dir,
      arrived = false
    if (dir !== undefined) {
      point = [point[0] + (dir < 2 ? -4 : 4), point[1] + (dir === 0 || dir === 3 ? 2 : -2)]
    } else if (shift) point = point.map((v, i) => v + shift[i])
    else {
      const [dx, dy] = to.map((v, i) => v - point[i])
      facing = quadrant(dx, dy)
      assert(Math.abs(dx) === 2 * Math.abs(dy) && dy, `unexpected axis ${key}`)
      arrived = Math.abs(dy) <= (ctx.game ? 2 * speed - 1 : speed)
      point = arrived
        ? to
        : [point[0] + Math.sign(dx) * speed * 2, point[1] + Math.sign(dy) * speed]
    }
    if (!to || arrived) index++
    assert.deepEqual(pixel(m.state.position, ctx.game), point, `wrong step ${key}`)
    return {
      point,
      dir: facing,
      advance: !arrived,
      shift,
      ip,
      arrived,
      order: m.order,
      at: m.atMs,
      tick: m.tick,
    }
  })
}

// Check idle ticks against the original auto cursor, including a successful
// random jump which dispatches its target in the same update.
export function originalClock(ctx, id, calls, saved) {
  const { commands, story } = ctx
  const ticks = [...activeWorldTicks(story, true, ctx.scene)]
  const moves = new Map(walkEvents(story, id).map((e) => [e.tick, e.state.position]))
  let ip = saved.autoCursor?.ip ?? Number(saved.autoLabel.slice(2)),
    hold = saved.autoCursor?.idleFrameCount ?? 0,
    beat = 0
  // Returning to the same waypoint after a pause can complete without
  // another position commit. L20286 explicitly targets L20283's endpoint.
  let point = [saved.x, saved.y]
  for (const [i, c] of calls.entries()) {
    const op = commands[ip]
    assert.deepEqual([c.ip, c.tick, c.command], [ip, ticks[beat], op], `${id} auto cursor L_${ip}`)
    if (op.op === 'goto') {
      ip = Number(op.to.slice(2))
      continue
    }
    if (op.opcode === 6 && calls[i + 1]?.tick === c.tick) {
      ip = op.operands[1]
      continue
    }
    beat++
    if (op.opcode === 9 && ++hold < op.operands[0]) continue
    hold = 0
    point = moves.get(c.tick) ?? point
    if (speeds[op.opcode] && !equal(moves.get(c.tick), destination(op.operands))) {
      if (
        !equal(point, destination(op.operands)) ||
        (op.opcode === 17 && c.tick % 2 !== saved.id % 2)
      )
        continue
    }
    ip = op.resetTo ?? ip + 1
  }
  assert.equal(beat, ticks.length, `truncated auto loop ${id}`)
}
