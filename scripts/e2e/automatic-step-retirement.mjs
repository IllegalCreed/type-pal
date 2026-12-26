import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { commandCompletion, verifyCommandOrigin } from './script-command-origin.mjs'
import { cursorPath } from './story-motion-contract.mjs'

function only(rows, phase, match) {
  const hits = rows.filter((row) => row.phase === phase && match(row))
  assert.equal(hits.length, 1, `expected one ${phase}`)
  return hits[0]
}

function verifyCachedStep(commit, proof, capture) {
  const { entity, slot, occurrence } = commit
  const { move, phase } = proof
  const [col, row, height] = move.state.position
  const position = { col, row, height }
  assert.deepEqual(capture.positions[entity], position)
  const live = capture.live.filter((actor) => actor.id === entity)
  assert.equal(live.length, 1)
  assert.deepEqual(live[0].pos, position)
  assert.equal(live[0].facing, slot.dir)
  const saved = capture.saved.entities[entity]
  assert.equal(saved.facing, slot.dir)
  assert.deepEqual(saved.motion.gait, { phase, source: 'auto', owner: entity })

  // The slot has already moved. Resuming the original leaf must skip its
  // displacement, with the same behavior, script digest and control stack.
  const cursor = structuredClone(move.state.behavior.auto.cursor)
  const frames = cursor.resume.frames
  assert.match(cursor.resume.digest, /^[a-f0-9]{64}$/u)
  assert.equal(frames.at(-1).control, undefined)
  frames.at(-1).control = { kind: 'leaf', command: 'stepEntity', phase: 'continuation' }
  assert.deepEqual(cursorPath(cursor.at.stage, frames), occurrence.path)
  assert.deepEqual(
    capture.cursors[entity].auto,
    { cursor },
    'step continuation changed before caching',
  )
  assert.deepEqual(capture.saved.automatic[entity], { cursor })
}

// Recorders tracking the scene instance see its epoch advance before the
// target scene is installed. The retired instance has no rendered frame.
function retirementBoundary(trace, commit, cancel, changes) {
  const { scene, sceneVisit, entity, worldTick } = commit
  const visits = trace.events.filter((e) => e.kind === 'scene' && e.order > commit.order)
  const retiring = visits[0]?.scene === scene ? visits.shift() : null
  const next = visits[0]
  assert(next, 'missing destination after step')
  const exitVisit = sceneVisit + Number(Boolean(retiring))
  const exit = only(
    trace.causes,
    'session-invalidated',
    (e) => e.scene === scene && e.sceneVisit === exitVisit,
  )
  assert.equal(exit.tick, worldTick)
  assert.deepEqual(exit.clock, commit.clock)
  assert.equal(exit.lifecycle.sceneSession, `${scene}:${exit.epoch}`)
  assert.equal(commit.slot.sceneSessionId, `${scene}:${exit.epoch - 1}`)
  assert.equal(next.sceneVisit, exitVisit + 1)
  assert.notEqual(next.scene, scene)
  assert.equal(next.tick, worldTick)
  const released = changes.filter((e) => e.order > cancel.order)
  if (retiring) {
    assert.equal(retiring.sceneVisit, exitVisit)
    assert.equal(retiring.tick, worldTick)
    assert.equal(retiring.source, 'observe:causal')
    assert.equal(released.length, 1)
    assert(released[0].order < retiring.order && retiring.order < exit.order)
    const poses = trace.events.filter(
      (e) => e.kind === 'actor' && e.sceneVisit === exitVisit && e.id === entity,
    )
    assert.equal(poses.length, 1)
    const pose = poses[0]
    assert(retiring.order < pose.order && pose.order < exit.order)
    assert.equal(pose.tick, worldTick)
    assert.equal(pose.scene, scene)
    assert.equal(pose.source, retiring.source)
    assert.deepEqual(pose.state, released[0].state, 'retiring scene changed the released pose')
  }
  return { exit, next }
}

// The scene can cache the committed displacement and abort the old runner
// before settlement on the same world tick. There must be no source draw
// in that interval. A missing normal completion alone proves none of this.
export function verifyStepAtExit(trace, commit, changes, proof) {
  const { causes } = trace
  const { scene, sceneVisit, entity, slot, slotId, activityId, worldTick } = commit
  assert(Number.isSafeInteger(slotId) && Number.isSafeInteger(activityId))
  const source = (e) => e.scene === scene && e.sceneVisit === sceneVisit
  const register = only(causes, 'motion-slot-registered', (e) => e.slotId === slotId)
  const cancel = only(causes, 'motion-slot-cancelled', (e) => e.slotId === slotId)
  assert(!causes.some((e) => e.phase === 'motion-slot-settled' && e.slotId === slotId))
  const capture = only(
    causes,
    'runtime-captured',
    (e) => source(e) && commit.order < e.order && e.order < cancel.order,
  )
  assert.equal(capture.source, 'captureSceneRuntime')
  assert(Number.isSafeInteger(capture.snapshotId))
  const stored = only(causes, 'runtime-stored', (e) => e.snapshotId === capture.snapshotId)
  assert.equal(stored.destination, 'cache')
  assert.deepEqual(stored.saved, capture.saved)
  const abort = only(causes, 'auto-aborted', (e) => e.activationId === activityId)
  assert.equal(abort.aborted, true)
  assert.equal(abort.entity, entity)
  assert.equal(abort.epoch, slot.activationEpoch)
  assert.equal(abort.sceneSession, slot.sceneSessionId)
  const { exit, next } = retirementBoundary(trace, commit, cancel, changes)
  const end = only(causes, 'run-ended', (e) => e.runId === commit.runId)
  assert(end.aborted && end.resolved === false)
  for (const row of [register, cancel, end]) {
    assert.equal(row.runId, commit.runId)
    assert.equal(row.runnerId, commit.runnerId)
    assert.equal(row.activityId, activityId)
    assert.deepEqual(row.occurrence, commit.occurrence)
  }
  for (const row of [register, cancel]) {
    assert(source(row))
    assert.equal(row.entity, entity)
    assert.deepEqual(row.slot, slot)
  }
  for (const row of [commit, capture, stored, abort, cancel]) {
    assert(source(row))
    assert.equal(row.tick, worldTick)
    assert.deepEqual(row.clock, commit.clock)
  }
  const activation = {
    activityId,
    entity,
    epoch: slot.activationEpoch,
    sceneSession: slot.sceneSessionId,
  }
  for (const row of [commit, capture, stored, abort, cancel]) {
    assert.equal(row.lifecycle.sceneSession, slot.sceneSessionId)
    const active = row.lifecycle.activations.filter((item) => item.activityId === activityId)
    assert.deepEqual(active, [{ ...activation, aborted: row.order >= abort.order }])
  }
  assert(!exit.lifecycle.activations.some((item) => item.activityId === activityId))
  for (const e of changes) {
    if (e.order < capture.order) assert.equal(e.state.frameDebug.autoSlot, 'step')
    else {
      assert(e.order > cancel.order && e.order < exit.order)
      assert.equal(e.state.frameDebug.autoSlot, null)
      assert.deepEqual(e.state.behavior.auto, capture.cursors[entity].auto)
    }
  }
  verifyCachedStep(commit, proof, capture)
  const first = trace.worldRenders.find((e) => e.order > proof.move.order)
  assert(first, 'missing destination draw')
  assert.equal(first.scene, next.scene, 'step painted before scene handoff')
  assert.equal(end.tick, worldTick)
  assert.deepEqual(end.clock, commit.clock)
  assert.equal(first.sceneVisit, next.sceneVisit)
  assert.equal(end.scene, next.scene)
  assert.equal(end.sceneVisit, next.sceneVisit)
  const sequence = [
    register,
    proof.move,
    commit,
    capture,
    stored,
    abort,
    cancel,
    exit,
    next,
    end,
    first,
  ]
  assert(
    sequence.every((e, i) => !i || e.order > sequence[i - 1].order),
    'wrong exit sequence',
  )
}

// A step can move just before a scene is retired. On a later visit the
// continuation completes in a new runner without queuing another movement.
// Bind both visits before counting either the resumed leaf or the old stride.
export function verifyResumedStep(trace, done, pending) {
  const { scene, sceneVisit, occurrence, activityId, lifecycle } = done
  const { entity } = occurrence.self
  const here = (e) => e.scene === scene && e.sceneVisit === sceneVisit
  const one = (phase, match) => only(trace.causes, phase, match)
  const sameCommand = (e) => e.runId === done.runId && e.occurrence?.id === occurrence.id
  const command = one('command', sameCommand)
  verifyCommandOrigin(command, done)
  assert.equal(done.source, 'script-runner-core')
  assert(!trace.causes.some((e) => sameCommand(e) && e.phase.startsWith('motion-slot-')))
  const start = one('auto-started', (e) => here(e) && e.activationId === activityId)
  assert.equal(start.entity, entity)
  assert.equal(start.sceneSession, lifecycle.sceneSession)
  const current = {
    entity,
    epoch: start.epoch,
    sceneSession: start.sceneSession,
    activityId,
    aborted: false,
  }
  for (const c of [start, command, done]) {
    assert.deepEqual(
      c.lifecycle.activations.filter((a) => a.activityId === activityId),
      [current],
    )
  }
  const project = one('runtime-projection-start', here)
  const { snapshotId } = project
  assert(Number.isSafeInteger(snapshotId))
  const capture = one('runtime-captured', (e) => e.snapshotId === snapshotId)
  assert.equal(capture.scene, scene)
  assert(capture.sceneVisit < sceneVisit)
  assert.notEqual(capture.lifecycle.sceneSession, start.sceneSession)
  assert.deepEqual(project.cursors[entity], capture.cursors[entity])
  const projected = (e) => here(e) && e.snapshotId === snapshotId
  const pose = one('runtime-projection-pose', (e) => projected(e) && e.entity === entity)
  const installed = one('runtime-projection-end', projected)
  const saved = capture.saved.entities[entity]
  assert.deepEqual(
    [pose.motion, pose.actualMotion, pose.facing],
    [saved.motion, saved.motion, saved.facing],
  )
  const cached = capture.saved.automatic[entity]
  assert.deepEqual(cached.cursor.resume.frames.at(-1).control, {
    kind: 'leaf',
    command: 'stepEntity',
    phase: 'continuation',
  })
  const commit = one(
    'motion-slot-committed',
    (e) =>
      e.scene === scene &&
      e.sceneVisit === capture.sceneVisit &&
      e.entity === entity &&
      e.worldTick === capture.tick &&
      e.slot.source === 'auto' &&
      e.slot.kind === 'step',
  )
  assert(pending.has(commit), 'step lacks unique verified exit')
  assert.notEqual(commit.activityId, activityId)
  assert.notEqual(commit.runId, done.runId)
  assert.notEqual(commit.occurrence.id, occurrence.id)
  assert.deepEqual({ ...commit.occurrence, id: occurrence.id }, occurrence)
  const cancel = one('motion-slot-cancelled', (e) => e.slotId === commit.slotId)
  const events = trace.events ?? trace.actors
  const ready = events.filter(
    (e) => here(e) && e.id === entity && e.source === 'commit:scene-ready',
  )
  assert.equal(ready.length, 1)
  const { position, facing, behavior, frameDebug } = ready[0].state
  const { col, row, height } = capture.positions[entity]
  assert.deepEqual(
    [position, facing, frameDebug.gait, behavior.auto],
    [[col, row, height], saved.facing, saved.motion.gait.phase, cached],
  )
  assert(
    !events.some(
      (e) =>
        here(e) &&
        e.id === entity &&
        ready[0].order < e.order &&
        e.order <= done.order &&
        (e.source.startsWith('commit:') ||
          (e.state?.position && !equal(e.state.position, position))),
    ),
    'replayed position write during step continuation',
  )
  const sequence = [
    commit,
    capture,
    cancel,
    project,
    pose,
    ready[0],
    installed,
    start,
    command,
    done,
  ]
  assert(
    sequence.every((e, i) => !i || e.order > sequence[i - 1].order),
    'out-of-order automatic step re-entry',
  )
  pending.delete(commit)
}

// A state change can disable a moving actor between its position commit
// and the end of that tick. Its script then owns a passive continuation
// until the scene is retired. There is no successful leaf completion.
export function verifyDisabledStep(trace, commit, settled, end, changes, release, { move, phase }) {
  const { scene, sceneVisit, entity, slot, slotId, worldTick, occurrence, activityId } = commit
  const rows = trace.causes.filter(
    (e) => e.runId === commit.runId && e.occurrence?.id === occurrence.id && e !== end,
  )
  const [command, registered, committed, attempted, ...waits] = rows
  assert.equal(command.phase, 'command')
  assert.equal(registered.phase, 'motion-slot-registered')
  assert.equal(committed, commit)
  assert.equal(attempted, settled)
  assert(Number.isSafeInteger(slot.activationEpoch))
  const self = { scene, entity }
  const active = {
    entity,
    epoch: slot.activationEpoch,
    sceneSession: slot.sceneSessionId,
    activityId,
    aborted: false,
  }
  for (const e of rows) {
    verifyCommandOrigin(commit, e)
    const owner = e.lifecycle.activations.filter((a) => a.activityId === activityId)
    const cancelled = e.phase === 'wait-end' && e.reason === 'abort'
    assert.deepEqual(owner, [{ ...active, aborted: cancelled }])
  }
  assert.deepEqual(
    trace.causes.filter((e) => e.slotId === slotId),
    [registered, commit, settled],
  )
  const sameTick = (c) => c.scene === scene && c.sceneVisit === sceneVisit && c.tick === worldTick
  assert.deepEqual([move.state.state, move.state.visible], [1, true])
  const hide = trace.causes.filter(
    (c) =>
      sameTick(c) &&
      c.phase === 'command' &&
      c.occurrence.timing === 'interactive' &&
      equal(c.occurrence.command.command, { kind: 'setEntityState', state: 0, target: self }),
  )
  assert.equal(hide.length, 1, 'inactive stride requires the author command')
  const [disable] = hide
  assert.deepEqual(disable.clock, commit.clock)
  const hidden = commandCompletion(trace.causes, disable, 'disable moving actor')
  const firstInvisible = changes.find((e) => e.order > disable.order && e.state.visible === false)
  const absent = trace.events.find(
    (e) =>
      sameTick(e) &&
      e.id === entity &&
      e.kind === 'actor-render' &&
      e.order > release.order &&
      e.source === 'render:world' &&
      e.state.drawStatus === 'not-drawn',
  )
  assert(firstInvisible && release && absent, 'missing disabled final pose')
  assert.equal(release.state.frameDebug.autoSlot, null)
  assert.strictEqual(absent.state.visible, false)
  assert.deepEqual(absent.state.position, move.state.position)
  for (const e of changes.slice(changes.indexOf(move) + 1, changes.indexOf(release) + 1)) {
    assert.deepEqual(
      [e.state.visible, e.state.state],
      e.order < firstInvisible.order ? [true, 1] : [false, 0],
    )
  }
  const sequence = [
    command,
    registered,
    move,
    commit,
    disable,
    firstInvisible,
    hidden,
    settled,
    release,
    absent,
  ]
  assert(
    sequence.every((e, i) => !i || e.order > sequence[i - 1].order),
    'disabled motion order',
  )
  const last = verifyDisabledExit(trace, commit, settled, waits, end, release, phase)
  assert(
    !trace.events.some(
      (e) =>
        e.id === entity &&
        e.order > release.order &&
        e.order < last.order &&
        (e.state?.visible || e.source.startsWith('commit:')),
    ),
    'disabled actor resumed before exit',
  )
}

function verifyDisabledExit(trace, commit, settled, waits, end, release, phase) {
  const { scene, sceneVisit, activityId, entity, slot, runnerId, runId, occurrence } = commit
  const abort = only(trace.causes, 'auto-aborted', (e) => e.activationId === activityId)
  assert.deepEqual(
    [abort.scene, abort.sceneVisit, abort.entity, abort.aborted, abort.epoch, abort.sceneSession],
    [scene, sceneVisit, entity, true, slot.activationEpoch, slot.sceneSessionId],
  )
  const captured = only(
    trace.causes,
    'runtime-captured',
    (e) =>
      e.scene === scene &&
      e.sceneVisit === sceneVisit &&
      equal(e.clock, abort.clock) &&
      e.order < abort.order,
  )
  const stored = only(trace.causes, 'runtime-stored', (e) => e.snapshotId === captured.snapshotId)
  assert.equal(stored.destination, 'cache')
  assert.deepEqual(stored.saved, captured.saved)
  const [col, row, height] = release.state.position
  assert.deepEqual(captured.positions[entity], { col, row, height })
  assert.deepEqual(stored.saved.entities[entity], {
    facing: slot.dir,
    motion: { gait: { phase, source: 'auto', owner: entity } },
  })
  const auto = release.state.behavior.auto
  assert.deepEqual(auto.cursor.resume.frames.at(-1).control, {
    kind: 'leaf',
    command: 'stepEntity',
    phase: 'continuation',
  })
  assert.deepEqual(cursorPath(auto.cursor.at.stage, auto.cursor.resume.frames), occurrence.path)
  assert.deepEqual(stored.saved.automatic[entity], auto)
  assert.deepEqual(captured.cursors[entity].auto, auto)
  assert(waits.length >= 2 && waits.length % 2 === 0)
  const usedTimers = new Set()
  let previous = settled
  for (let i = 0; i < waits.length; i += 2) {
    const start = waits[i],
      finish = waits[i + 1],
      last = i === waits.length - 2
    assert.deepEqual(
      [start.phase, finish.phase, start.ms, finish.waitId, finish.reason],
      ['wait-start', 'wait-end', 120, start.waitId, last ? 'abort' : 'deadline'],
    )
    assert(start.order > previous.order && start.order < finish.order)
    assert.deepEqual(start.clock, previous.clock)
    assert(Number.isSafeInteger(start.waitId) && !usedTimers.has(start.waitId))
    usedTimers.add(start.waitId)
    assert.equal(start.now, start.clock.now)
    assert.equal(start.deadline, start.now + 120)
    assert.equal(finish.now, finish.clock.now)
    if (!last) assert(finish.now >= start.deadline)
    previous = finish
  }
  assert.equal(
    trace.causes.filter((c) => usedTimers.has(c.waitId) && c.phase.startsWith('wait-')).length,
    waits.length,
  )
  assert.deepEqual(previous.clock, abort.clock)
  assert.deepEqual(
    [end.runId, end.runnerId, end.activityId, end.occurrence, end.aborted, end.resolved, end.clock],
    [runId, runnerId, activityId, occurrence, true, false, abort.clock],
  )
  const exit = only(
    trace.causes,
    'session-invalidated',
    (e) => e.scene === scene && e.sceneVisit === sceneVisit && equal(e.clock, abort.clock),
  )
  const next = trace.events.find((e) => e.kind === 'scene' && e.order > exit.order)
  assert(
    next && next.scene !== scene && next.scene === end.scene && next.sceneVisit === end.sceneVisit,
  )
  const order = [waits.at(-2), captured, stored, abort, previous, exit, next, end]
  assert(
    order.every((e, i) => !i || e.order > order[i - 1].order),
    'disabled motion did not retire with scene',
  )
  return exit
}
