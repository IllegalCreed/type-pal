import assert from 'node:assert/strict'
import { verifyReforgeTimerRegistration } from './runtime-wait-history.mjs'
import { destination } from './suzhou-city-paths.mjs'

const entity = 'e2164'
const self = { scene: 's118', entity }
const loop = { index: 0, control: { kind: 'loop', phase: 'body' } }
const nested = [loop, { index: 14, control: { kind: 'branch', arm: 'then' } }, loop]
const local = ['initial', 0, 'body']
const inner = [...local, 14, 'branch', 0, 'body']

// L15703 ends at the southwest stop. L15705 turns the maid and
// L15708 retries L15707 for draws 10..100 inclusive. She can be
// stationary for the entire return through the hall.
function anchor(commands, initial) {
  const raw = (ip, opcode) => {
    assert.equal(commands[ip].opcode, opcode)
    return commands[ip].operands
  }
  assert.deepEqual(initial, destination(raw(15703, 17)))
  assert.deepEqual(raw(15705, 15), [1, 0, 0])
  assert.deepEqual(raw(15706, 9), [10, 0, 0])
  assert.deepEqual(raw(15707, 9), [2, 0, 0])
  assert.deepEqual(raw(15708, 6), [10, 15707, 0])
  assert.deepEqual(raw(15710, 15), [1, 0, 0])
}

function wait(run, clocks, command, ms, saved) {
  const remaining = saved?.remainingMs ?? ms
  if (saved) {
    assert.deepEqual(saved, { kind: 'command', durationMs: ms, remainingMs: remaining })
    assert(remaining > 0 && remaining <= ms)
  }
  const { occurrence } = command
  const receipts = run.filter((q) => q.occurrence?.id === occurrence.id)
  const [request, start, used, end, done] = receipts
  assert.deepEqual(
    receipts.slice(0, 5).map((q) => q.phase),
    ['command', 'wait-start', 'runtime-wait-consumed', 'wait-end', 'leaf-completed'],
  )
  assert.equal(request, command)
  for (const q of receipts) assert.deepEqual(q.occurrence, occurrence)
  verifyReforgeTimerRegistration(start, clocks[0])
  assert.deepEqual(
    [
      start.clock,
      used.clock,
      used.entity,
      used.waitId,
      used.durationMs,
      used.remainingMs,
      start.ms,
    ],
    [command.clock, command.clock, entity, start.waitId, ms, remaining, remaining],
  )
  const due = clocks.find((q) => q.order > start.order && !q.frozen && q.now >= start.deadline)
  assert(due && due.order < end.order)
  assert.deepEqual(
    [end.waitId, end.reason, end.clock, done.clock],
    [start.waitId, 'deadline', due.clock, due.clock],
  )
  return done
}

export function hallPause({ story, scene, commands, start }, initial, active, barriers) {
  anchor(commands, initial)
  const saved = start.sceneRuntime[scene].automatic[entity]
  const causes = story.causes.filter((q) => q.scene === scene)
  const ticks = causes.filter(
    (q) =>
      q.phase === 'cadence' &&
      q.after.tick > q.before.tick &&
      q.lifecycle.activations.some((a) => a.entity === entity && !a.aborted),
  )
  assert.equal(ticks.length, active.length + 2)
  assert(ticks.slice(-2).every((q) => barriers.has(q.order)))
  const launches = causes.filter((q) => q.phase === 'run-started' && q.author?.entity === entity)
  assert.equal(launches.length, 1)
  const [begin] = launches
  assert.deepEqual([begin.self, begin.timing, begin.resume], [self, 'auto', saved.cursor.resume])
  assert.deepEqual(
    ticks.map((q) => q.before.tick),
    ticks.map((_, i) => begin.tick + 1 + i),
  )
  const run = causes.filter((q) => q.runId === begin.runId)
  const calls = run.filter((q) => q.phase === 'command')
  const clocks = causes.filter((q) => q.phase === 'clock')
  let after = begin
  let cursor = 0
  let carried = saved.wait
  function take(path, expected) {
    const q = calls[cursor++]
    assert(q && q.order > after.order, 'incomplete hall pause')
    assert.deepEqual(
      [q.activityId, q.clock, q.occurrence.self, q.occurrence.timing, q.occurrence.path],
      [begin.activityId, after.clock, self, 'auto', path],
    )
    const entry = q.occurrence.command
    if (typeof expected === 'string') assert.equal(entry.kind, expected)
    else if (expected.kind === 'branch')
      assert.deepEqual([entry.kind, entry.cond], ['branch', expected.cond])
    else {
      assert.deepEqual(entry, { kind: 'leaf', command: expected })
      if (expected.kind === 'wait') {
        after = wait(run, clocks, q, expected.ms, carried)
        carried = undefined
      }
    }
  }
  const delay = (ms) => ({ kind: 'wait', ms })
  const chance = { kind: 'chance', percent: 91 }
  const stop = [
    { kind: 'setEntityFacing', target: self, facing: 'left' },
    delay(100),
    { kind: 'setEntityFrame', target: self, frame: 0 },
    delay(780),
    { kind: 'branch', cond: chance },
  ]
  const repeat = [delay(180), { kind: 'branch', cond: { kind: 'not', cond: chance } }, delay(100)]
  const frames = begin.resume.frames
  const index = frames.at(-1).index
  take(['initial', 0], 'loop')
  if (frames.length === 2) {
    assert.deepEqual(frames, [loop, { index }])
    assert(index >= 10 && index <= 14)
    for (let i = index; i <= 14; i++) take([...local, i], stop[i - 10])
  } else assert.deepEqual(frames, [...nested, { index: 0 }])
  take([...local, 14, 'branch', 0], 'loop')
  let resume
  while (cursor < calls.length) {
    take([...inner, 0], repeat[0])
    take([...inner, 1], repeat[1])
    const path = [...inner, 1, 'branch', 0]
    if (calls[cursor]?.occurrence.command.kind === 'breakLoop') {
      // L15708 can also leave the random wait immediately before
      // the room change. L15710 then repeats the left-facing stop.
      take(path, 'breakLoop')
      take([...local, 14, 'branch', 1], delay(100))
      const turn = [delay(140), ...stop.slice(0, 3), delay(140)]
      let i = 15
      while (cursor < calls.length) {
        assert(i < 20, 'maid should already have resumed walking')
        take([...local, i], turn[i - 15])
        i++
      }
      resume = [loop, { index: i }]
      break
    }
    take(path, repeat[2])
    resume = [...nested, { index: 0 }]
  }
  assert(resume && !carried)
  const step = story.events.findLast(
    (e) =>
      e.scene === scene &&
      e.kind === 'actor' &&
      e.id === 'party' &&
      e.source === 'commit:player.input',
  )
  const gate = run.find((q) => q.phase === 'gate-wait')
  const rejection = run.find((q) => q.phase === 'gate-rejected')
  const snapshot = causes.findLast((q) => q.phase === 'runtime-captured')
  const abort = causes.find(
    (q) => q.phase === 'auto-aborted' && q.activationId === begin.activityId,
  )
  assert(step && gate && rejection && snapshot && abort)
  // zoneBarriers certifies both transition ticks. The timer can expire
  // on either side of the first tick. Pin its exact clock and owner
  // while control is locked, before the handoff on the second tick.
  const lock = story.events.findLast(
    (e) => e.scene === scene && e.kind === 'control' && e.order < gate.order,
  )
  assert(lock && !lock.state && step.order < lock.order && lock.order < ticks.at(-2).order)
  assert(active.at(-1).order < step.order && gate.order < ticks.at(-1).order)
  for (const tick of ticks.slice(-2)) {
    const owner = tick.lifecycle.activations.find((a) => a.entity === entity && !a.aborted)
    assert.equal(owner.activityId, begin.activityId)
    assert.equal(tick.order < gate.order, tick.clock.frameId <= after.clock.frameId)
  }
  assert(calls.every((q) => q.order < lock.order))
  assert(
    after.order < gate.order &&
      ticks.at(-1).order < snapshot.order &&
      snapshot.order < abort.order &&
      abort.order < rejection.order,
  )
  assert.deepEqual(
    [gate.clock, gate.occurrence, rejection.gateId, rejection.aborted],
    [after.clock, after.occurrence, gate.gateId, true],
  )
  assert.deepEqual(snapshot.saved.automatic[entity].cursor.resume, {
    digest: begin.digest,
    frames: resume,
  })
}
