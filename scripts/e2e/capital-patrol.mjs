import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { hallPause } from './capital-hall-pause.mjs'
import { verifyMotionSlotLifetimes } from './motion-slot-contract.mjs'
import { quadrant, walkEvents, zoneBarriers } from './suzhou-city-paths.mjs'
import { suzhouEntry, suzhouPrevious } from './suzhou-stage-entry.mjs'
import { pixel } from './suzhou-world-draws.mjs'

export const point = (q) => pixel([q.col, q.row, q.height], false)

// L16213 crosses both grid axes. The original takes 47 diagonal
// strides then snaps the remaining 36/2. Reforge covers the straight
// 224/96 line at the same projected speed, with a final short stride.
// Generate the complete track from its authored origin, including the
// grid projection at each step; never infer the next point from a draw.
function projectedPath([col, row], [endCol, endRow], count) {
  const points = [pixel([col, row], false)]
  const [tx, ty] = pixel([endCol, endRow], false)
  for (let step = 1; step <= count; step++) {
    const [x, y] = points.at(-1)
    const distance = Math.hypot(tx - x, ty - y)
    const fraction = Math.hypot(4, 2) / distance
    assert.equal(fraction >= 1, step === count)
    col += (endCol - col) * Math.min(fraction, 1)
    row += (endRow - row) * Math.min(fraction, 1)
    points.push(pixel([col, row], false))
  }
  return points
}
const crossing = projectedPath([61, 8], [74, 7], 55)
// L20234 resets to the wait at L20224. A Ping reaches L20223 only
// once, so her second pass to L20225 starts from L20231, not L20223.
const returnLeg = projectedPath([61, 17], [62, 33], 62)
export function stride(before, op, game) {
  const { to, speed } = op
  const [dx, dy] = to.map((v, i) => v - before[i])
  if (op.ip === 20225 && Math.abs(dx) !== 2 * Math.abs(dy)) {
    assert.deepEqual([to, speed], [[464, 760], 2])
    if (game) {
      const n = (136 - dy) / 2
      assert(Number.isInteger(n) && n >= 0 && n <= 60 && dx === -240 + n * 4)
      return {
        pos: dx ? [before[0] - 4, before[1] + 2] : to,
        dir: quadrant(dx, dy),
        advance: dx !== 0,
      }
    }
    const n = returnLeg.findIndex((p) => same(p, before))
    assert(n >= 0 && n + 1 < returnLeg.length, 'invalid L20225 origin')
    return { pos: returnLeg[n + 1], dir: 0, advance: n + 2 < returnLeg.length }
  }
  if (op.ip === 16213) {
    assert.deepEqual([to, speed], [[1072, 648], 2])
    const n = game ? (96 - dy) / 2 : crossing.findIndex((p) => same(p, before))
    if (game) {
      assert(Number.isInteger(n) && n >= 0 && n <= 47 && dx === 224 - n * 4)
      return { pos: dy < 4 ? to : [before[0] + 4, before[1] + 2], dir: 3, advance: dy >= 4 }
    }
    assert(n >= 0 && n + 1 < crossing.length, 'invalid L16213 origin')
    return { pos: crossing[n + 1], dir: 3, advance: n + 2 < crossing.length }
  }
  assert(Math.abs(dx) === 2 * Math.abs(dy) && dy, `invalid patrol segment L${op.ip}`)
  const reached = Math.abs(dy) <= (game || speed === 3 ? 2 * speed - 1 : speed)
  const displacement = [Math.sign(dx) * speed * 2, Math.sign(dy) * speed]
  return {
    pos: reached ? to : before.map((v, i) => v + displacement[i]),
    dir: quadrant(dx, dy),
    advance: !reached,
  }
}

function beats(ctx, id) {
  const barriers = zoneBarriers(ctx)
  return ctx.story.causes.filter(
    (c) =>
      !barriers.has(c.order) &&
      c.phase === 'cadence' &&
      c.after.tick > c.before.tick &&
      c.lifecycle.activations.some((a) => a.entity === id && !a.aborted),
  )
}
// A same-page handoff carries an existing slot. Check its live owner,
// destination and rest parity against the last active beats before the
// fence. A save/restore has a new registration and never enters this path.
function continued(ctx, id, current, initial) {
  const { story, start, scene } = ctx
  const previous = suzhouPrevious(story)
  if (!previous || start.position.sceneId !== scene) return
  const saved = start.sceneRuntime[scene]?.entities?.[id]?.motion?.move
  const prior = previous.causes.findLast(
    (c) =>
      c.entity === id &&
      c.phase.startsWith('motion-slot-') &&
      c.slot?.source === 'auto' &&
      c.slot.kind === 'move',
  )
  if (!saved && prior?.phase !== 'motion-slot-registered') return
  assert(
    prior && prior.phase === 'motion-slot-registered' && saved,
    `missing pending patrol for ${id}`,
  )
  const { slot } = prior
  const { startTick } = suzhouEntry(story, false)
  assert.equal(prior.scene, scene)
  assert(prior.tick <= startTick)
  verifyMotionSlotLifetimes(current, [{ ...prior, order: -1 }])
  const active = beats({ ...ctx, story: previous }, id).filter(
    (c) => c.after.tick > prior.tick && c.after.tick <= startTick,
  )
  const slowRestPending =
    slot.speed === 'slow' && Boolean((active.length + Number(slot.slowRestPending)) % 2)
  assert.deepEqual(saved, {
    owner: id,
    to: slot.to,
    speed: slot.speed,
    slowCadence: slot.slowCadence,
    slowRestPending,
  })
  const move = walkEvents(previous, id).findLast(
    (e) => e.tick <= startTick && e.order > prior.order,
  )
  if (move) assert.deepEqual(pixel(move.state.position, false), initial)
  return { ...prior, slot: { ...slot, slowRestPending } }
}
// A patrol and a scripted messenger can both be in flight at a chapter
// boundary. Bind the pending slot to the previous trace before counting.
export function patrolClock(ctx, id, initial) {
  const { story } = ctx
  const slots = story.causes.filter(
    (c) => c.entity === id && c.slot?.source === 'auto' && c.slot.kind === 'move',
  )
  const starts = slots.filter((c) => c.phase === 'motion-slot-registered')
  const pending = continued(ctx, id, slots, initial)
  if (pending) starts.unshift(pending)
  return { slots, starts, active: beats(ctx, id) }
}

// Only a registered motion can generate a stride. The slow clock may
// resume halfway through a beat. Count native active ticks, not video
// frames or time spent on menus, off-map or in a dialogue.
export function motionSteps(ctx, id, route, initial) {
  const { story } = ctx
  const { slots, starts, active } = patrolClock(ctx, id, initial)
  const steps = []
  let pos = initial,
    index
  if (id === 'e2164') {
    const instructions = story.causes.filter(
      (c) => c.phase === 'command' && c.occurrence?.command?.command?.target?.entity === id,
    )
    const owned = instructions.find((c) => c.occurrence.command.command.kind === 'takeEntity')
    if (ctx.greeting) assert(owned, 'missing hall entrance takeover')
    if (owned) {
      const release = instructions.find(
        (c) => c.occurrence.command.command.kind === 'releaseEntity',
      )
      const shifts = instructions.filter((c) => c.occurrence.command.command.kind === 'nudgeEntity')
      const animation = instructions.filter(
        (c) => c.occurrence.command.command.kind === 'animEntity',
      )
      assert(owned.order < shifts[0].order && release.order > shifts.at(-1).order)
      assert(release.order < starts[0].order)
      assert.deepEqual([shifts.length, animation.length], [9, 9])
      for (const [i, c] of shifts.entries()) {
        const { dx, dy } = c.occurrence.command.command
        assert.deepEqual(
          [dx, dy, c.tick - owned.tick, animation[i].tick],
          [-4, 2, 2 * i + 1, c.tick],
        )
        const next = stride(pos, route[0], false)
        steps.push({ ...next, tick: c.tick, order: c.order })
        pos = next.pos
      }
    }
  }
  let rested
  for (const begin of starts) {
    if (id === 'e2333' && rested) {
      // Two scripted pauses of 560 and 600 ms. Native tick boundaries
      // can straddle a partial beat in either direction.
      const delay = begin.tick - rested.tick
      assert(delay >= 5 && delay <= 7, `${id} turn delay ${delay}`)
    }
    const { slot } = begin
    const goal = point(slot.to)
    const speed = slot.speed === 'slow' ? 2 : 3
    // L15702 and L15712 share a destination. A resumed walk is identified
    // by its actual loop instruction, even if the first stride is offscreen.
    if (id === 'e2164') {
      const paths = ctx.patrol.flatMap((item, i) => (item.kind === 'moveEntity' ? [i] : []))
      assert.equal(paths.length, route.length)
      index ??= paths.indexOf(begin.occurrence.path.at(-1))
      assert.deepEqual(begin.occurrence.path, ['initial', 0, 'body', paths[index]])
    }
    index ??= route.findIndex((op) => same(op.to, goal) && op.speed === speed)
    const op = route[index]
    assert(op && same(op.to, goal), `${id} wrong waypoint ${goal}`)
    assert.deepEqual([slot.speed, slot.activationOwnerId], [op.speed === 2 ? 'slow' : 'normal', id])
    const finish = slots.find(
      (c) =>
        c.slotId === begin.slotId &&
        ['motion-slot-committed', 'motion-slot-cancelled'].includes(c.phase),
    )
    const ticks = active.filter(
      (c) => c.after.tick > begin.tick && (!finish || c.after.tick <= finish.tick),
    )
    const prior = pos
    for (
      let i = Number(slot.slowRestPending);
      i < ticks.length && !same(pos, goal);
      i += speed === 2 ? 2 : 1
    ) {
      const next = stride(pos, op, false)
      steps.push({ ...next, tick: ticks[i].after.tick, order: ticks[i].order })
      pos = next.pos
    }
    if (finish?.phase === 'motion-slot-committed') {
      assert.deepEqual(pos, goal, `${id} unfinished movement`)
      if (!same(goal, prior))
        assert.equal(steps.at(-1).tick, finish.tick, `${id} motion completion`)
      rested = finish
      index = (index + 1) % route.length
      if (id === 'e1808' && index === 0) {
        assert.equal(ctx.commands[20234].resetTo, 20224)
        assert.equal(route[1].ip, 20225)
        index = 1
      }
    }
  }
  if (id === 'e2333' && rested && starts.at(-1).tick < rested.tick)
    assert(active.filter((c) => c.after.tick > rested.tick).length <= 7, 'stalled after turn')
  if (active.length > 12 && !steps.length && id === 'e2164') {
    hallPause(ctx, initial, active, zoneBarriers(ctx))
  } else if (active.length > 12 && !steps.length) {
    // The riverside child can keep waiting on the random return at L20276.
    assert.equal(id, 'e1831', `${id} frozen patrol`)
    const checks = story.causes.filter((c) => {
      const cmd = c.occurrence?.command
      if (c.phase !== 'command' || c.occurrence?.self?.entity !== id || cmd?.kind !== 'branch')
        return false
      const condition = cmd.cond.kind === 'not' ? cmd.cond.cond : cmd.cond
      return condition.kind === 'chance' && condition.percent === 96
    })
    assert(checks.length >= 2, 'frozen riverside child')
  }
  return steps
}
