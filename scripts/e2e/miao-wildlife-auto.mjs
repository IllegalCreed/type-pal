import assert from 'node:assert/strict'
import { roll } from './miao-wildlife-game.mjs'
import { firstReforgeTimerEpoch, runtimeWaitHistory } from './runtime-wait-history.mjs'
import { continuingWait, openWait } from './suzhou-tournament-wait.mjs'

const scene = 's192'

// Derive the two hold lengths from L36607/09. The first test advances to
// frame 0 on the next field beat. The second spends one beat on retry and
// two on success (L36613 resets the cursor). Reforge's threshold is strict.
function loopFor(id, bird) {
  const target = { scene, entity: id }
  const wait = (ms) => ({ kind: 'wait', ms })
  const loop = (...body) => ({ kind: 'loop', mode: 'forever', body })
  const pose = (frame) => [
    { kind: 'setEntityFacing', target, facing: 'down' },
    { kind: 'setEntityFrame', target, frame },
  ]
  const chance = (percent, ...then) => ({ kind: 'branch', cond: { kind: 'chance', percent }, then })
  const retry = loop(chance(7, wait(200), { kind: 'breakLoop' }), wait(100))
  return bird
    ? loop({ kind: 'animEntity', target }, wait(100))
    : loop(
        ...pose(7),
        wait(200),
        ...pose(6),
        wait(200),
        chance(19, wait(100), ...pose(0), wait(100), retry),
      )
}

// Turn only this independently specified program into native occurrence
// addresses. Cursor frames contain control records. Paths alone cannot
// distinguish resuming a selected arm from evaluating its condition anew.
function compileIdle(def, bird) {
  const expected = loopFor(def.id, bird)
  const flow = def.behaviors.auto.default.flow
  assert.equal(flow.initial, 'initial')
  assert.deepEqual(
    flow.stages.map((s) => [s.id, s.body, s.next]),
    [['initial', [expected], undefined]],
  )
  const ops = new Map()
  function compile(op, path, frames) {
    let cmd
    const child = (kind, body, control) =>
      body.map((c, index) =>
        compile(
          c,
          [...path, kind, index],
          [...frames.slice(0, -1), { ...frames.at(-1), control }, { index }],
        ),
      )
    if (op.kind === 'branch')
      cmd = { ...op, then: child('branch', op.then, { kind: 'branch', arm: 'then' }), else: [] }
    else if (op.kind === 'loop')
      cmd = { ...op, body: child('body', op.body, { kind: 'loop', phase: 'body' }) }
    else if (op.kind === 'breakLoop') cmd = op
    else cmd = { kind: 'leaf', command: op }
    ops.set(path.join('/'), { cmd, frames, path, op })
    return cmd
  }
  compile(expected, ['initial', 0], [{ index: 0 }])
  return ops
}
function successor(path, bird, outcome) {
  const b = ['initial', 0, 'body']
  const stem = [...b, 6, 'branch']
  const retry = [...stem, 4, 'body']
  const i = path.at(-1)
  if (path.length === 2) return [...b, 0]
  if (path.length === 4) {
    if (bird) return [...b, 1 - i]
    if (i === 6) return outcome ? [...stem, 0] : [...b, 0]
    return [...b, i + 1]
  }
  if (path.length === 6) return i === 4 ? [...retry, 0] : [...stem, i + 1]
  if (path.length === 8) {
    if (i === 1) return [...retry, 0]
    return outcome ? [...retry, 0, 'branch', 0] : [...retry, 1]
  }
  return i === 0 ? [...retry, 0, 'branch', 1] : [...b, 0]
}

function restored(automatic, ops) {
  if (!automatic) return []
  const { cursor, wait } = automatic
  assert.equal(cursor.behavior, 'default')
  assert.deepEqual(cursor.at, { kind: 'stage', stage: 'initial' })
  if (!wait && cursor.resume.frames.length === 1) {
    assert.deepEqual(cursor.resume.frames, [{ index: 0 }])
    return []
  }
  const path = ['initial']
  for (const { index, control } of cursor.resume.frames) {
    path.push(index)
    if (control) path.push(control.kind === 'loop' ? 'body' : 'branch')
  }
  const { op, frames } = ops.get(path.join('/'))
  assert.deepEqual(frames, cursor.resume.frames)
  if (wait) assert.deepEqual([wait.kind, op], ['command', { kind: 'wait', ms: wait.durationMs }])
  const ancestors = []
  for (let n = 4; n <= path.length; n += 2) ancestors.push(path.slice(0, n))
  return ancestors
}

// A monkey can be addressed before its parked timer expires. Only the
// foreground disabling this very loop can account for the interrupted wake.
function interruptedOffer(trace, id) {
  const owner = (q) => q.occurrence?.self?.entity === id && q.occurrence.timing === 'auto'
  const current = trace.causes.filter(owner)
  const carried = current.filter((q) => q.phase !== 'wait-remaining')
  const [stop, done] = carried
  if (stop?.phase !== 'wait-end' || stop.reason !== 'abort') return
  assert(id === 'e3300' || id === 'e3301')
  const { command, begin, used, deadline } = openWait(trace, scene, id)
  const { occurrence, runId, activityId, runnerId } = command
  assert.deepEqual(
    carried.map((q) => q.phase),
    ['wait-end', 'run-ended'],
  )
  assert.equal(begin.waitId, stop.waitId)
  for (const q of current)
    assert.deepEqual(
      [q.runId, q.activityId, q.runnerId, q.occurrence],
      [runId, activityId, runnerId, occurrence],
    )
  const trigger = trace.causes.find(
    (q) => q.phase === 'run-started' && q.author?.entity === id && q.author.channel === 'trigger',
  )
  const disable = trace.causes.find((q) => q.phase === 'command' && q.runId === trigger.runId)
  assert.equal(trigger.timing, 'interactive')
  assert.deepEqual(disable.occurrence.command.command, {
    kind: 'selectEntityBehavior',
    target: { scene, entity: id },
    channel: 'auto',
    selection: { kind: 'disabled' },
  })
  const aborts = trace.causes.filter(
    (q) => q.phase === 'auto-aborted' && q.activationId === activityId,
  )
  assert.equal(aborts.length, 1)
  const [abort] = aborts
  assert.deepEqual(
    [abort.entity, abort.sceneSession, abort.aborted, done.aborted, done.resolved],
    [id, trigger.author.sceneSession, true, true, false],
  )
  assert(
    trigger.order < disable.order &&
      disable.order < abort.order &&
      abort.order < stop.order &&
      stop.order < done.order,
  )
  for (const q of [trigger, disable, abort, stop, done])
    assert.deepEqual(
      [q.scene, q.sceneVisit, q.clock],
      [scene, trace.causes[0].sceneVisit, stop.clock],
    )
  assert(stop.now === stop.clock.now && stop.now < deadline)
  assert(
    !trace.causes.some(
      (q) => q.phase === 'clock' && q.order < stop.order && !q.frozen && q.now >= deadline,
    ),
  )
  return { command, begin, used, done, interruptedAt: trigger.order }
}

// The same visit can span many more than two fragments. Keep its verified
// timer ledger with the original receipt, never with a scene or actor ID.
const clocks = new WeakMap()
export function idleTimers(trace, entry, ids, ctx, visit) {
  const live = entry.previousTrace && entry.payload.position.sceneId === scene
  // A trigger can replace an idle loop with an approach on this very
  // actor. Only the original invocation inherits its timer. The new
  // invocation needs the party motion slots from this fragment.
  const fresh = runtimeWaitHistory(trace.causes, trace.events)
  const histories = new Set([fresh])
  const continuing = new Map()
  const active = new Map()
  if (ctx.r.mode === 'continuous') clocks.set(ctx.side.originals, active)
  const carry = new Map()
  if (live) {
    for (const id of ids) {
      const wait = entry.payload.sceneRuntime[scene]?.automatic[id]?.wait
      if (!wait) continue
      const prior = interruptedOffer(trace, id) ?? continuingWait(trace, scene, id)
      const history = clocks.get(ctx.priorSide.originals)?.get(id)
      assert(history, 'missing prior forest timer ledger')
      history.continuePose(prior, visit)
      histories.add(history)
      continuing.set(prior.command.runId, history)
      active.set(id, history)
      carry.set(id, prior)
    }
  }
  const own = (q) =>
    q.scene === scene && ids.includes(q.occurrence?.self?.entity) && q.occurrence.timing === 'auto'
  const first = trace.causes.find((q) => q.phase === 'clock')
  for (const q of trace.causes) {
    if (['cadence', 'clock', 'runtime-loaded'].includes(q.phase)) {
      for (const history of histories) history.observe(q)
    } else if (own(q)) {
      assert.equal(q.sceneVisit, visit)
      const history = continuing.get(q.runId) ?? fresh
      history.observe(q)
      if (q.phase === 'runtime-wait-consumed') active.set(q.entity, history)
    }
    if (q.scene !== scene) continue
    if (q.phase === 'runtime-wait-restored' && ids.includes(q.entity)) fresh.restore(q)
    if (q.phase === 'runtime-captured') {
      for (const [id, value] of Object.entries(q.saved.automatic)) {
        if (!ids.includes(id)) continue
        const history = active.get(id) ?? fresh
        history.verifyCapture({ ...q, saved: { ...q.saved, automatic: { [id]: value } } })
      }
    }
  }
  const pre = trace.causes.some((q) => q.phase === 'wait-start' && q.clock === null && own(q))
  return { carry, epoch: pre ? firstReforgeTimerEpoch(first, trace.causes) : 0 }
}

const posture = (saved, bird) =>
  bird ? (saved?.motion.explicitAnimation ?? 0) % 4 : (saved?.fixedFrame ?? 0)

function startRun(records, id, saved, previous) {
  const starts = records.filter(
    (q) => q.phase === 'run-started' && q.self?.entity === id && q.timing === 'auto',
  )
  const active = records.filter((q) => q.phase === 'auto-started' && q.entity === id)
  assert.deepEqual([starts.length, active.length], previous ? [0, 0] : [1, 1])
  if (previous) return previous.command
  const [run] = starts
  const [auto] = active
  assert(auto.order < run.order && auto.activationId === run.activityId && !auto.aborted)
  assert.deepEqual(
    [run.self, run.author, run.scope, run.stage, run.resume],
    [
      { scene, entity: id },
      {
        kind: 'entity-behavior',
        scene,
        entity: id,
        channel: 'auto',
        behavior: 'default',
        sceneSession: auto.sceneSession,
      },
      'flow',
      'initial',
      saved?.cursor.resume ?? null,
    ],
  )
  if (saved) assert.equal(saved.cursor.resume.digest, run.digest)
  return run
}

function checkpoint(q, id, expected, bird, frame, digest, pending) {
  const auto = q.saved.automatic[id]
  assert.equal(posture(q.saved.entities[id], bird), frame, `wildlife capture pose ${id}`)
  assert.deepEqual(auto.cursor, q.cursors[id].auto.cursor)
  assert.equal(auto.cursor.resume.digest, digest)
  assert.deepEqual(auto.cursor.resume.frames, expected.frames, `wildlife capture program ${id}`)
  if (pending) {
    assert.equal(auto.wait.durationMs, pending.used.durationMs)
    assert.equal(q.waits[id].origin.waitId, pending.used.waitId)
  } else assert(!auto.wait)
}

// e3302 has no armed automatic action. The other two have a live
// invocation blocked before instruction zero, even when the room is saved.
function dormant(records, entry, id, auto) {
  const running = id !== 'e3302'
  assert(!records.some((q) => q.occurrence?.self?.entity === id && q.occurrence.timing === 'auto'))
  const armed = records.filter((q) => q.phase === 'auto-started' && q.entity === id)
  const live = entry.previousTrace && entry.payload.position.sceneId === scene
  let digest
  if (!running || live) {
    assert.equal(armed.length, 0)
    assert.equal(Boolean(auto), running)
    if (running) digest = auto.cursor.resume.digest
  } else {
    const run = startRun(records, id, auto)
    const calls = records.filter((q) => q.runId === run.runId)
    assert.deepEqual(
      calls.map((q) => q.phase),
      ['run-started', 'gate-wait'],
    )
    const gate = calls[1]
    assert(Number.isSafeInteger(gate.gateId))
    assert.deepEqual(
      [gate.signalActivityId, gate.occurrence, gate.runnerId],
      [run.activityId, null, run.runnerId],
    )
    digest = run.digest
  }
  function stationary(saved) {
    assert.deepEqual(
      saved,
      running
        ? {
            cursor: {
              behavior: 'default',
              at: { kind: 'stage', stage: 'initial' },
              resume: { digest, frames: [{ index: 0 }] },
            },
          }
        : undefined,
    )
  }
  if (auto) stationary(auto)
  for (const q of records) if (q.phase === 'runtime-captured') stationary(q.saved.automatic[id])
}

// Finishing a leaf can coincide with losing control. A contact hands
// ownership to a foreground trigger or to an encounter. In the latter
// case no field tick elapses between the two hostile ownership commits.
function checkGateRelease(trace, records, gate, ready) {
  const actions = records.filter((q) => q.order > gate.order && q.order < ready.order)
  const starts = actions.filter((q) => q.phase === 'run-started' && q.timing === 'interactive')
  if (starts.length) {
    assert.equal(starts.length, 1)
    const [run] = starts
    assert.equal(run.author?.channel, 'trigger')
    assert.equal(run.sceneVisit, ready.sceneVisit)
    assert.deepEqual(ready.clock, run.clock)
    assert(ready.tick >= gate.tick && ready.tick <= gate.tick + 1)
    return
  }
  const changes = trace.events.filter((q) => q.kind === 'control')
  const lock = changes.findLast((q) => q.order < gate.order)
  const next = changes.find((q) => q.order > gate.order)
  assert(lock && next && next.order < ready.order)
  for (const [c, state] of [
    [lock, false],
    [next, true],
  ]) {
    assert.deepEqual(
      [c.source, c.tick, c.scene, c.sceneVisit, c.before, c.state],
      ['commit:hostile-ownership', gate.tick, gate.scene, gate.sceneVisit, !state, state],
    )
  }
  assert.equal(ready.tick, gate.tick)
  const clock = actions.findLast((q) => q.phase === 'clock')
  assert(clock && clock.order < next.order && clock.tick === gate.tick)
  assert.deepEqual(clock.clock, ready.clock)
}

export function reforgeIdle({ trace, records, actor, entry, def, rolls, timers, until }) {
  const id = def.id
  const bird = actor.id < 3300
  const data = entry.payload.sceneRuntime[scene]
  const auto = data?.automatic[id]
  const first = posture(data?.entities[id], bird)
  const updates = [{ order: -1, frame: first }]
  const belongs = (q) => q.occurrence?.self?.entity === id && q.occurrence.timing === 'auto'
  if (!actor.sState) {
    assert.equal(first, 0)
    dormant(records, entry, id, auto)
    return updates
  }
  const ops = compileIdle(def, bird)
  const resume = restored(auto, ops)
  assert.deepEqual(
    entry.payload.world.script.behaviors.entities[scene]?.[id]?.auto?.cursor,
    auto?.cursor,
  )
  const previous = timers.carry.get(id)
  const run = startRun(records, id, auto, previous)
  let expected = ['initial', 0]
  let ready = run.clock
  if (previous) {
    assert.deepEqual(run.occurrence.path, resume.at(-1))
    if (previous.interruptedAt !== undefined) {
      assert.equal(until, previous.interruptedAt)
      return updates
    }
    expected = successor(resume.at(-1), bird)
    ready = previous.done.clock
    resume.length = 0
  }
  const seen = new Set()
  let command, pending, due, gate
  const gates = new Set()
  let complete = true
  let selecting = false
  const digest = previous ? auto.cursor.resume.digest : run.digest
  for (const q of records) {
    if (q.order <= (previous?.done.order ?? 0)) continue
    if (q.phase === 'clock') {
      if (pending && !pending.done && !pending.paused && !q.frozen && q.now >= pending.deadline) {
        assert(!due, `late wildlife timer ${id}`)
        due = q
      }
      continue
    }
    if (q.phase === 'runtime-captured') {
      const path = pending ? command.occurrence.path : expected
      checkpoint(q, id, ops.get(path.join('/')), bird, updates.at(-1).frame, digest, pending)
      continue
    }
    if (q.phase === 'wildlife-roll' && q.entity === id) {
      assert(selecting && !complete)
      assert.deepEqual([q.clock, q.sceneVisit, q.percent], [ready, command.sceneVisit, selecting])
      expected = successor(command.occurrence.path, bird, roll(q.sample, selecting, rolls))
      selecting = false
      complete = true
      continue
    }
    if (!belongs(q)) continue
    assert.deepEqual(
      [q.runId, q.activityId, q.runnerId, q.sceneVisit],
      [run.runId, run.activityId, run.runnerId, previous?.done.sceneVisit ?? run.sceneVisit],
    )
    // A contact landing holds the next automatic command until the
    // foreground runner starts. The leaf that just finished stays finished.
    if (q.phase === 'gate-wait' || q.phase === 'gate-ready') {
      assert(complete && command && !pending && !due && !selecting)
      assert.deepEqual(q.occurrence, command.occurrence)
      assert.equal(q.signalActivityId, run.activityId)
      if (q.phase === 'gate-wait') {
        assert(!gate && Number.isSafeInteger(q.gateId) && !gates.has(q.gateId))
        assert.deepEqual(q.clock, ready)
        gates.add(q.gateId)
        gate = q
      } else {
        assert(gate && q.gateId === gate.gateId)
        checkGateRelease(trace, records, gate, q)
        ready = q.clock
        gate = null
      }
      continue
    }
    assert(!gate, 'wildlife advanced under a pending gate')
    if (q.phase === 'command') {
      assert(complete && !pending && !due && !selecting)
      assert.deepEqual(q.clock, ready, `delayed wildlife action ${id}`)
      assert(!seen.has(q.occurrence.id))
      seen.add(q.occurrence.id)
      const { cmd, op } = ops.get(expected.join('/'))
      assert.deepEqual(
        [q.occurrence.path, q.occurrence.command, q.occurrence.self],
        [expected, cmd, { scene, entity: id }],
      )
      command = q
      complete = cmd.kind !== 'leaf'
      if (resume.length) {
        assert(cmd.kind === 'loop' || cmd.kind === 'branch')
        expected = resume.shift()
      } else if (cmd.kind === 'branch') {
        selecting = op.cond.percent
        complete = false
      } else expected = successor(expected, bird)
      continue
    }
    assert(command && !complete, `wildlife receipt without instruction ${id}`)
    assert.deepEqual(q.occurrence, command.occurrence)
    const op = command.occurrence.command.command
    if (q.phase === 'leaf-completed') {
      assert.deepEqual(q.clock, ready)
      if (op.kind === 'wait') {
        assert(pending?.done && pending.used)
        pending = null
      } else if (op.kind === 'animEntity')
        updates.push({ order: q.order, frame: (updates.at(-1).frame + 1) % 4 })
      else if (op.kind === 'setEntityFrame') updates.push({ order: q.order, frame: op.frame })
      else assert.equal(op.kind, 'setEntityFacing')
      complete = true
    } else if (q.phase === 'wait-start') {
      assert.equal(op.kind, 'wait')
      assert(!pending)
      assert.deepEqual(q.clock, ready)
      pending = { start: q, deadline: q.deadline + (q.clock ? 0 : timers.epoch) }
    } else if (q.phase === 'runtime-wait-consumed') {
      assert(pending && !pending.used)
      assert.deepEqual(
        [q.waitId, q.durationMs, q.kind, q.entity, q.clock],
        [pending.start.waitId, op.ms, 'command', id, ready],
      )
      pending.used = q
    } else {
      assert(pending?.used && pending.used.waitId === q.waitId)
      if (q.phase === 'wait-pause') {
        assert(!pending.paused && !due)
        pending.paused = true
      } else if (q.phase === 'wait-resume') {
        assert(pending.paused)
        pending.paused = false
        pending.deadline = q.deadline
      } else if (q.phase === 'wait-end') {
        assert(due && !pending.paused && !pending.done)
        assert.deepEqual([q.reason, q.clock], ['deadline', due.clock])
        pending.done = true
        ready = due.clock
        due = null
      } else assert.equal(q.phase, 'wait-remaining')
    }
  }
  assert(!selecting && !due && !resume.length && !gate)
  if (!Number.isFinite(until))
    assert(pending?.used && !pending.done, `truncated idle program ${id}`)
  return updates
}
