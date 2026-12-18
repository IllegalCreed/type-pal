import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { streetCommands } from './suzhou-street-gestures.mjs'
import { directions, pixel } from './suzhou-world-draws.mjs'

const routes = { e466: [7541, 7552, 4], e467: [7554, 7564, 5], e536: [7492, 7495, 0] }
const stride = [0, 1, 0, 2]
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

export function checkPose({ row, pass }, game, id, point, dir, frame) {
  const s = pass.actors.get(id),
    key = `${id} beat ${pass.tick} at frame ${row.id}`
  assert(s.visible, `early exit ${key}`)
  assert.deepEqual([pixel(s.position, game), s.facing], [point, directions[dir]], key)
  if (s.frame != null || !game) assert.equal(s.frame ?? s.viewportCull?.frame, frame, key)
  const paint = row.cast.find((a) => a.id === id)
  if (paint)
    assert.deepEqual(
      [paint.position, paint.facing, paint.frame],
      [point, directions[dir], frame],
      key,
    )
}

// On these diamond axes PAL folds a sub-step remainder into the preceding
// landing (script.c:80). Reforge's speed cap requires one last, shorter beat.
// Neither an arbitrary pause nor a delayed turn can account for that beat.
function path(commands, id, game, initial) {
  const [first, last, extra] = routes[id]
  const steps = [],
    segments = [],
    projected = [],
    timeline = [],
    calls = [],
    waits = []
  let point = initial,
    dir = 1,
    remainder = 0
  for (let ip = first; ip <= last; ip++) {
    const { opcode, operands: args } = commands[ip]
    if (opcode === 73) {
      assert.deepEqual([ip, args.slice(0, 2)], [last, [65535, 0]])
      calls.push(ip)
      break
    }
    if (opcode === 15 || opcode === 9) {
      const hold = opcode === 15 ? 1 : args[0]
      if (opcode === 15) dir = args[0]
      for (let i = 0; i < hold; i++) {
        timeline.push({ point, dir, frame: 3 * dir })
        calls.push(ip)
      }
      waits.push(hold * 100)
      projected.push([ip, dir, hold])
      continue
    }
    assert([16, 130].includes(opcode))
    const speed = opcode === 16 ? 3 : 8,
      to = destination(args)
    const dx = to[0] - point[0],
      dy = to[1] - point[1]
    assert(Math.abs(dx) === 2 * Math.abs(dy) && Math.abs(dy) >= speed, 'unexpected chase geometry')
    const left = Math.abs(dy) % speed
    if (left) remainder++
    const count = Math.floor(Math.abs(dy) / speed) + Number(!game && left !== 0)
    dir = quadrant(dx, dy)
    segments.push([timeline.length, to, speed === 3 ? 'normal' : 'run', count])
    for (let i = 1; i <= count; i++) {
      const next =
        i === count ? to : [point[0] + 2 * speed * Math.sign(dx), point[1] + speed * Math.sign(dy)]
      steps.push([timeline.length + 1, point, next])
      point = next
      timeline.push({ point, dir, frame: 3 * dir + (i === count ? 0 : stride[i % 4]) })
      calls.push(ip)
    }
    projected.push([ip, point, dir])
  }
  assert.equal(remainder, extra, `${id} terminal remainders`)
  return { steps, segments, projected, timeline, calls, waits: [...waits, 100], extra }
}

// Bind each 100ms wait to its native receipt and first eligible clock.
// Every refresh of the physical interval must appear in the presentation.
export function waitRefresh(story, contact, id) {
  const calls = story.causes.filter((c) => c.occurrence?.self?.entity === id)
  const clocks = story.causes.filter(
    (c) =>
      c.phase === 'clock' &&
      c.clock.frameId >= contact[0].pass.causalFrame.frameId &&
      c.clock.frameId <= contact.at(-1).pass.causalFrame.frameId,
  )
  assert.deepEqual(
    contact.map((v) => v.pass.causalFrame),
    clocks.map((c) => c.clock),
    `${id} missing render`,
  )
  return function deadline(op, from) {
    const key = `${id} wait ${op.occurrence.command.command.kind}`
    const trace = calls.filter((c) => c.occurrence?.id === op.occurrence.id)
    const begin = trace.find((c) => c.phase === 'wait-start')
    const end = trace.find((c) => c.phase === 'wait-end')
    const done = trace.find((c) => c.phase === 'leaf-completed')
    const due = clocks.find((c) => !c.frozen && c.now >= from.now + 100)
    assert(
      begin &&
        end &&
        done &&
        due &&
        op.order < begin.order &&
        begin.order < due.order &&
        due.order < end.order &&
        end.order < done.order,
      key,
    )
    assert.deepEqual(
      [op.clock, begin.clock, begin.ms, begin.now, begin.deadline],
      [from, from, 100, from.now, from.now + 100],
      key,
    )
    assert.deepEqual(
      [end.waitId, end.reason, end.now, end.clock, done.clock],
      [begin.waitId, 'deadline', due.now, due.clock, due.clock],
      key,
    )
    return due.clock
  }
}

function exitRefresh(story, frames, id, last, end) {
  const run = story.causes.filter(
    (c) => c.runId === last.runId && c.order > last.order && c.phase === 'command',
  )
  const [wait, hide] = run
  const first = frames.findIndex((x) => x.pass.causalFrame.frameId === last.clock.frameId)
  const after = frames.findIndex((x) => x.pass.order > end.order)
  assert(first >= 0 && after > first && hide.order < end.order, `missing terminal refresh ${id}`)
  const contact = frames.slice(first, after + 1)
  const due = waitRefresh(story, contact, id)(wait, last.clock)
  assert.deepEqual(
    [
      wait.occurrence.command.command,
      hide.occurrence.command.command,
      hide.clock,
      frames[after].pass.causalFrame,
    ],
    [
      { kind: 'wait', ms: 100 },
      { kind: 'setEntityState', state: 0, target: { scene: last.scene, entity: id } },
      due,
      due,
    ],
    `wrong exit refresh ${id}`,
  )
}

export function cityExit({ story, game, commands }, audit, visits, id) {
  const release = visits.findLast((v) => v.id === (id === 'e466' ? 'e467' : id))
  const greeting = visits.findLast((v) => v.id === id)
  assert(release && greeting && audit.hidden.has(id), `missing exit ${id}`)
  const base = release.stopTick
  const plan = path(commands, id, game, greeting.point)
  const end = base + plan.timeline.length + 1
  const calls = streetCommands(story, id, game)
  let terminal
  const moves = walkEvents(story, id)
  assert.deepEqual(
    moves.map((e) => [
      e.tick - base,
      pixel(e.before.position, game),
      pixel(e.state.position, game),
    ]),
    plan.steps,
    `wrong movement or cadence ${id}`,
  )
  if (game) {
    assert.deepEqual(
      calls.map((c) => [c.tick - base, c.ip]),
      plan.calls.map((ip, i) => [i + 1, ip]),
      `wrong original auto ${id}`,
    )
  } else {
    const slots = story.causes.filter((c) => c.entity === id && c.slot?.kind === 'move')
    const issued = slots.filter((c) => c.phase === 'motion-slot-registered')
    const done = slots.filter((c) => c.phase === 'motion-slot-committed')
    terminal = done.at(-1)
    const launches = calls.filter((c) => c.command.kind === 'moveEntity')
    assert.equal(issued.length, launches.length)
    assert.equal(done.length, issued.length)
    assert.deepEqual(
      issued.map((c, i) => {
        const { slot } = c,
          { command, tick } = launches[i]
        assert.deepEqual(
          [c.tick, slot.to, slot.speed, slot.source, slot.activationOwnerId, done[i].slotId],
          [tick, command.to, command.speed, 'auto', id, c.slotId],
        )
        return [
          tick - base,
          pixel([slot.to.col, slot.to.row, slot.to.height], false),
          slot.speed,
          done[i].tick - tick,
        ]
      }),
      plan.segments,
      `wrong auto launch ${id}`,
    )
    assert.deepEqual(
      calls.filter((c) => c.command.kind === 'wait').map((c) => c.command.ms),
      plan.waits,
      `${id} extra or missing wait`,
    )
  }
  const exits = story.events.filter(
    (e) => e.kind === 'actor' && e.id === id && e.before?.visible && !e.state.visible,
  )
  assert.deepEqual(
    exits.map((e) => e.tick),
    [end],
    `wrong exit beat ${id}`,
  )
  if (!game) exitRefresh(story, audit.frames, id, terminal, exits[0])
  const seen = new Set()
  for (const sample of audit.frames) {
    const { row, pass } = sample
    if (pass.order < greeting.turn) continue
    if (pass.tick >= end) {
      if (!game && pass.order < exits[0].order) {
        const final = plan.timeline.at(-1)
        checkPose(sample, game, id, final.point, final.dir, final.frame)
        assert(!row.slots.length && !row.marks.length, `dialogue during exit ${id}`)
        continue
      }
      assert(!pass.actors.get(id).visible && !row.cast.some((a) => a.id === id), `stale exit ${id}`)
      seen.add(end)
      continue
    }
    const p = plan.timeline[pass.tick - base - 1]
    if (!p) {
      checkPose(sample, game, id, greeting.point, greeting.dir, 3 * greeting.dir)
      continue
    }
    assert(!row.slots.length && !row.marks.length, `dialogue during exit ${id}`)
    checkPose(sample, game, id, p.point, p.dir, p.frame)
    seen.add(pass.tick)
  }
  assert.equal(seen.size, end - base, `missing exit presentation ${id}`)
  return { route: plan.projected, base, end, steps: moves.length, extra: game ? 0 : plan.extra }
}
