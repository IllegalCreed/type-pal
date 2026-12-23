import assert from 'node:assert/strict'
import { verifyReforgeTimerRegistration } from './runtime-wait-history.mjs'
import { steps } from './suzhou-serpent-patrol.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { directions } from './suzhou-world-draws.mjs'

export const runners = ['e770', 'e771', 'e772', 'e773']

// PAL_NPCWalkTo uses a 6 by 3 pixel stride. The last stride consumes any
// remainder and lands on the idle pose, including at intermediate bends.
function plan({ commands }, { id, actor, dir }) {
  const ip = Number(actor.triggerLabel.slice(2))
  const raw = script(commands)
  assert.deepEqual(raw(ip, 0x40), [-1, 0, 0], id)
  const [target, start] = raw(ip + 1, 0x24)
  assert(target === -1 && commands[ip + 2].advance, `missing flight ${id}`)
  const origin = [[actor.x, actor.y], dir, dir * 3]
  const route = [],
    legs = []
  let point = origin[0],
    line = start
  while (commands[line].opcode === 0x10) {
    const poses = steps(point, commands[line])
    const [to] = poses.at(-1)
    const dx = to[0] - point[0],
      dy = to[1] - point[1]
    assert(dx && Math.abs(dx) === 2 * Math.abs(dy), `non-diagonal ${id} L_${line}`)
    const n = poses.length
    legs.push({ line, from: point, to, n, offset: route.length })
    for (const [i, pose] of poses.entries())
      route.push({ ip: line, pose, phase: i + 1 === n ? 0 : (i + 1) % 4 })
    point = to
    line++
  }
  assert(route.length, `no walk ${id}`)
  const [turn, frame] = raw(line, 0x0f)
  const mode = id === 'e771' && ip !== 9600 ? 6 : 2
  assert.equal(frame, 0)
  assert.deepEqual(raw(line + 1, 0x40), [-1, mode, 0])
  assert.deepEqual(commands[line + 2], { op: 'end' })
  const final = [point, turn, turn * 3]
  return { id, start, origin, route, legs, final, mode, end: line + 2 }
}

const register = ({ ip, pose: [point, dir], phase }) => [ip, point, directions[dir], phase]
const snapshot = ({ ip, position, facing, frame }) => [ip, position, facing, frame]

// A plain end retains its cursor. Game continues visiting that address
// on every active update, including after the maid leaves the viewport.
function nativeFlight({ story, commands }, contact, plan) {
  const { actor, id, release } = contact
  const { route, origin, final, end } = plan
  const visits = story.causes.filter(
    (c) => c.phase === 'auto-batch-start' && c.scene === 's047' && c.order > release.order,
  )
  const updates = story.causes.filter((c) => c.phase === 'auto-step' && c.actor === actor.id)
  assert.deepEqual(
    updates.map((c) => c.tick),
    visits.map((c) => c.tick),
    `missing automatic visit ${id}`,
  )
  assert(updates.length >= route.length + 3, `incomplete flight ${id}`)
  const tail = (ip) => ({ ip, pose: final, phase: 0 })
  const program = [...route, tail(end - 2), tail(end - 1), tail(end)]
  let previous = { pose: origin, phase: 0 }
  for (const [i, c] of updates.entries()) {
    const step = program[Math.min(i, program.length - 1)]
    const next = program[Math.min(i + 1, program.length - 1)]
    const key = `${id} L_${step.ip} beat ${c.tick}`
    assert.deepEqual([c.occurrence.ip, c.occurrence.command], [step.ip, commands[step.ip]], key)
    assert.deepEqual(snapshot(c.before), register({ ...previous, ip: step.ip }), key)
    assert.deepEqual(snapshot(c.after), register({ ...step, ip: next.ip }), key)
    previous = step
  }
  return {
    beats: updates.slice(0, route.length),
    turn: updates[route.length],
    ready: updates[route.length + 1],
  }
}

// The first field contact reserves one world tick. Subsequent waits
// expire on real gameplay clocks. The common receipt reader has already
// checked any fractional carry between consecutive automatic pose waits.
export function deadline(story, wait, next) {
  const calls = story.causes.filter((c) => c.occurrence?.id === wait.occurrence.id)
  const begin = calls.find((c) => c.phase === 'wait-start')
  const finish = calls.find((c) => c.phase === 'wait-end')
  const key = `maid timer ${wait.order}`
  assert(begin && finish && begin.clock, key)
  assert(!verifyReforgeTimerRegistration(begin))
  assert.equal(wait.occurrence.command.command.ms, 100)
  if (wait.occurrence.timing === 'interactive') assert.equal(begin.ms, 100, key)
  const due = story.causes.find(
    (c) => c.phase === 'clock' && c.order > begin.order && !c.frozen && c.now >= begin.deadline,
  )
  assert(
    due && due.order < finish.order && finish.order < next.order && finish.reason === 'deadline',
    key,
  )
  assert.deepEqual(finish.clock, due.clock, key)
  assert.deepEqual(next.clock, due.clock, key)
}

// Reforge's straight move uses full-length steps and an explicit nudge
// in the completion frame. Neither the intermediate point nor an extra
// waiting beat may be shown. Check the registered destination as well as
// every native submit, including the part already outside the viewport.
function pageFlight({ story }, contact, plan) {
  const { id, legs, final, mode } = plan
  const target = { scene: 's047', entity: id }
  const calls = story.causes.filter(
    (c) =>
      c.phase === 'command' && c.occurrence?.timing === 'auto' && c.occurrence.self.entity === id,
  )
  const slots = story.causes.filter(
    (c) => c.entity === id && c.slot?.kind === 'move' && c.slot.source === 'auto',
  )
  const starts = slots.filter((c) => c.phase === 'motion-slot-registered')
  const ends = slots.filter((c) => c.phase === 'motion-slot-committed')
  const cadence = story.causes.filter(
    (c) => c.scene === 's047' && c.phase === 'cadence' && !c.frozen && c.after.tick > c.before.tick,
  )
  assert.deepEqual([starts.length, ends.length], [legs.length, legs.length], `move count ${id}`)
  let index = 0
  const take = (expected) => {
    const c = calls[index++]
    assert.deepEqual(
      c?.occurrence.command.command ?? c?.occurrence.command,
      expected,
      `flight command ${id} #${index}`,
    )
    return c
  }
  const beats = []
  for (const [k, { line, from, to, n }] of legs.entries()) {
    const key = `${id} L_${line}`
    const [x, y] = from.map((a, j) => a + Math.sign(to[j] - a) * n * (j ? 3 : 6))
    const point = { col: y / 16 + x / 32, row: y / 16 - x / 32, height: 0 }
    const move = take({ kind: 'moveEntity', to: point, speed: 'normal', target })
    const begin = starts[k],
      end = ends[k]
    assert.deepEqual(
      [
        begin.tick,
        begin.slot.to,
        begin.slot.speed,
        begin.slot.activationOwnerId,
        end.slotId,
        end.tick,
      ],
      [move.tick, point, 'normal', id, begin.slotId, move.tick + n],
      key,
    )
    assert.equal(move.tick, k ? ends[k - 1].tick : contact.release.tick, key)
    const walk = cadence.filter((c) => c.order > begin.order && c.order < end.order)
    assert.deepEqual(
      walk.map((c) => c.after.tick),
      Array.from({ length: n }, (_, i) => move.tick + i + 1),
      key,
    )
    beats.push(...walk)
    if (x !== to[0] || y !== to[1]) {
      const snap = take({ kind: 'nudgeEntity', dx: to[0] - x, dy: to[1] - y, target })
      assert.deepEqual(snap.clock, end.clock, `late snap ${key}`)
    }
  }
  const wait = { kind: 'wait', ms: 100 }
  const hold = take(wait)
  const turn = take({ kind: 'setEntityFacing', facing: directions[final[1]], target })
  const rest = take({ kind: 'setEntityFrame', frame: 0, target })
  assert.deepEqual(turn.clock, rest.clock, `split turn ${id}`)
  const pose = take(wait)
  const ready = take({
    kind: 'setEntityTriggerActivation',
    selection: { kind: 'use', value: { on: mode === 2 ? 'interact' : 'touch', range: 2 } },
    target,
  })
  const tail = take(wait)
  const end = take({ kind: 'finishStep', next: { kind: 'complete' } })
  assert.equal(index, calls.length, `repeated flight ${id}`)
  assert.deepEqual(hold.clock, ends.at(-1).clock)
  for (const [a, b] of [
    [hold, turn],
    [pose, ready],
    [tail, end],
  ])
    deadline(story, a, b)
  return { beats, turn, ready }
}

function auditPath(views, contact, plan, clock) {
  const { id, actor, scan } = contact
  const { origin, route, final, legs } = plan
  const initial = [[actor.x, actor.y], actor.direction, 3 * actor.direction]
  const { beats, turn, ready } = clock
  const rendered = new Map()
  let index = 0,
    visible = 0
  for (const view of views) {
    const { row, pass } = view
    const prior = index
    while (beats[index]?.order < pass.order) index++
    assert(index - prior <= 1, `missing flight frame ${id} at ${row.id}`)
    const pose =
      pass.order < scan
        ? initial
        : pass.order > turn.order
          ? final
          : index
            ? route[index - 1].pose
            : origin
    const painted = checkPose(view, contact.game, id, ...pose)
    if (painted) visible++
    const key =
      pass.order > ready.order
        ? 'ready'
        : pass.order > turn.order
          ? 'turn'
          : pass.order >= scan
            ? index
            : null
    if (key !== null && !rendered.has(key))
      rendered.set(key, { frame: row.id, tick: pass.tick, painted })
  }
  assert.equal(rendered.size, route.length + 3, `missing flight poses ${id}`)
  assert(rendered.get(0).painted && rendered.get(1).painted, `missing contact paint ${id}`)
  const run = legs.map(({ line, n, offset }) => ({
    line,
    first: rendered.get(offset + 1),
    last: rendered.get(offset + n),
  }))
  const visibleSteps = beats.flatMap((_, i) => (rendered.get(i + 1).painted ? [i + 1] : []))
  return {
    steps: beats.length,
    visible,
    visibleSteps,
    run,
    scan: rendered.get(0),
    turn: rendered.get('turn'),
    ready: rendered.get('ready'),
  }
}

// Game suspends the map while another interaction owns it. Reforge's
// independent movers keep their cadence. Account for every intervening
// tick, including the ones already offscreen, before comparing paths.
function interruptions(game, contacts, id, beats) {
  const { release } = contacts.get(id)
  const pauses = []
  let tick = release.tick
  for (const [i, beat] of beats.entries()) {
    const next = game ? beat.tick : beat.after.tick
    if (game && next !== tick + 1) {
      const block = [...contacts.values()].find(
        (c) => c.start.tick === tick + 1 && c.release.tick === next - 1,
      )
      assert(block, `unexplained wait before ${id} step ${i + 1}`)
      pauses.push({ id: block.id, step: i, first: tick + 1, last: next - 1 })
      tick = block.release.tick
    }
    assert.equal(next, tick + 1, `missed field beat ${id}`)
    tick = next
  }
  return pauses
}

export function foxFlights(config, views, contacts) {
  const shared = {},
    draws = {},
    witnesses = []
  for (const id of runners) {
    const contact = contacts.get(id)
    const path = plan(config, contact)
    const clock = config.game
      ? nativeFlight(config, contact, path)
      : pageFlight(config, contact, path)
    shared[id] = {
      origin: path.origin,
      legs: path.legs.map(({ line, to, n }) => [line, to, n]),
      final: path.final,
      mode: path.mode,
    }
    const detail = auditPath(views, contact, path, clock)
    draws[id] = { ...detail, pauses: interruptions(config.game, contacts, id, clock.beats) }
    witnesses.push({ id: `flight-${id}`, frame: detail.run[0].first.frame })
  }
  return { shared, draws, witnesses }
}

// The opening save holds the first escape's plain end, L_9629. Bind
// that prefix, then use the same per-submit oracle through the next
// search input, when Game turns the stationary actor to face the party.
export function secondFoxFlight(config, views, contact, search) {
  const { game, story } = config
  const { id, actor, release } = contact
  assert.deepEqual([id, actor.triggerLabel, actor.triggerMode], ['e771', 'L_9600', 6])
  const path = plan(config, contact)
  assert.deepEqual([path.start, path.end], [9630, 9645])
  const prefix = story.causes.filter(
    (c) => c.phase === 'auto-step' && c.actor === actor.id && c.order < release.order,
  )
  if (game) {
    assert(prefix.length)
    for (const c of prefix) {
      assert.equal(c.before.ip, 9629)
      assert.deepEqual(c.after, c.before)
    }
  }
  const window = story.causes.filter((c) => c.order > release.order && c.order < search.order)
  const clock = game
    ? nativeFlight({ story: { causes: window }, commands: config.commands }, contact, path)
    : pageFlight(config, contact, path)
  const detail = auditPath(
    views.filter((v) => v.pass.order < search.order),
    contact,
    path,
    clock,
  )
  const pauses = interruptions(game, new Map([[id, contact]]), id, clock.beats)
  assert.deepEqual(pauses, [])
  assert(clock.ready.order < search.order)
  return { detail, final: path.final }
}
