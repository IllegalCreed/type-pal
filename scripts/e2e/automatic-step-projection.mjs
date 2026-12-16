import assert from 'node:assert/strict'
import { authoredMotionStep, cursorPath } from './story-motion-contract.mjs'

function verifyInvocation(commit, event) {
  for (const field of ['runId', 'runnerId', 'activityId', 'scene', 'sceneVisit']) {
    assert.equal(event[field], commit[field], `${event.phase} changed ${field}`)
  }
  assert.deepEqual(event.occurrence, commit.occurrence, `${event.phase} changed occurrence`)
}

function verifySlot(commit, event) {
  verifyInvocation(commit, event)
  assert.equal(event.entity, commit.entity, `${event.phase} changed entity`)
  assert.equal(event.slotId, commit.slotId, `${event.phase} changed slotId`)
  assert.deepEqual(event.slot, commit.slot, `${event.phase} changed slot`)
}

// The recorder may start with a step already queued. Once we have seen
// dispatch, the registration must precede the position write in this trace.
function verifyDispatch(commit, move, command, registration) {
  if (command) {
    verifyInvocation(commit, command)
    assert(registration, 'dispatched step lacks registration')
    assert(command.order < registration.order, 'step registered before dispatch')
  }
  if (registration) {
    verifySlot(commit, registration)
    assert(registration.order < move.order, 'step moved before registration')
  }
}

/**
 * A player-input observation can see the new gait before the slot reports
 * its commit. Distinguish the first observed change from the final refresh
 * that publishes the same pose after settlement. Require both proofs.
 */
export function automaticStepProjection(changes, committed, settled, completed) {
  assert.equal(committed?.phase, 'motion-slot-committed')
  assert.equal(settled?.phase, 'motion-slot-settled')
  assert.equal(settled.outcome, 'attempted')
  assert.equal(completed?.phase, 'leaf-completed')
  assert(committed.order < settled.order && settled.order < completed.order)
  verifySlot(committed, settled)
  assert.equal(settled.tick, committed.tick, 'motion-slot-settled changed tick')
  assert.equal(settled.worldTick, committed.worldTick, 'motion-slot-settled changed worldTick')
  assert.deepEqual(settled.clock, committed.clock, 'motion-slot-settled changed clock')
  // Continuation can wait for a touch reservation. Completion still belongs
  // to the same invocation, but need not share the slot's clock.
  verifyInvocation(committed, completed)
  assert(completed.clock.frameId >= settled.clock.frameId)
  const final = changes.find((row) => row.order > settled.order)
  assert(final && final.order < completed.order, 'missing pose after slot settlement')
  // Sparse observers may first see the released slot at before:render.
  assert.equal(final.state.frameDebug.autoSlot, null)
  const { move, first } = verifyDisplacement(changes, committed, final)
  assert(first?.before?.frameDebug, 'automatic step lacks a prior pose')
  return { move, first, final }
}

function verifyDisplacement(changes, committed, final) {
  assert.equal(committed?.phase, 'motion-slot-committed')
  for (const field of ['runId', 'runnerId', 'activityId', 'slotId', 'sceneVisit']) {
    assert(Number.isSafeInteger(committed[field]), `automatic step lacks ${field}`)
  }
  const { slot, entity, worldTick, occurrence, scene, sceneVisit } = committed
  assert.equal(committed.tick, worldTick, 'step commit tick differs from world tick')
  assert.equal(slot.source, 'auto')
  assert.equal(slot.kind, 'step')
  assert.equal(slot.activationOwnerId, entity)
  assert(Number.isSafeInteger(slot.commandEpoch) && Number.isSafeInteger(worldTick))
  assert.deepEqual(occurrence.self, { scene, entity })
  assert.equal(occurrence.timing, 'auto')
  assert.deepEqual(occurrence.command.command.target, occurrence.self)
  assert.equal(occurrence.command.command.kind, 'stepEntity')
  assert.equal(occurrence.command.command.dir, slot.dir)
  const positions = changes.filter((row) => row.source === 'commit:meta.entity.pos')
  assert.equal(positions.length, 1, 'expected one automatic position write')
  const move = positions[0]
  assert(move.order < committed.order)
  const observations = changes.slice(changes.indexOf(move) + 1)
  const expected = authoredMotionStep(move.before.position, occurrence.command.command)
  assert.deepEqual(move.state.position, expected.to, 'automatic step took the wrong stride')
  assert.equal(move.state.frameDebug.autoSlot, 'step')
  const prior = move.state.frameDebug
  const phase = (prior.explicit ?? prior.gait ?? 0) + 1
  let previous = move
  for (const row of [move, ...observations]) {
    assert.equal(row.kind, 'actor')
    assert.equal(row.id, entity)
    assert.equal(row.scene, scene)
    assert.equal(row.sceneVisit, sceneVisit)
    assert.equal(row.tick, worldTick)
    if (row === move) continue
    assert(row.order > previous.order)
    assert.deepEqual(row.before, previous.state, 'discontinuous automatic pose')
    assert.deepEqual(row.state.position, move.state.position)
    assert.equal(row.state.facing, slot.dir)
    const debug = row.state.frameDebug
    assert.equal(debug.gait, phase)
    assert.equal(debug.lastMovedWorldTick, worldTick)
    assert.equal(debug.gaitOwner?.source, 'auto')
    assert.equal(debug.gaitOwner.epoch, slot.commandEpoch, 'step gait belongs to another command')
    assert.equal(debug.gaitActivationOwner, entity)
    assert.equal(debug.override, null)
    assert.equal(debug.explicit, null)
    assert.equal(debug.action, null)
    if (row === final) break
    previous = row
  }
  return { move, first: observations[0], phase }
}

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
function verifyStepAtExit(trace, commit, changes) {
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
  const proof = verifyDisplacement(changes, commit)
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
  return proof
}

// Enumerate native commits and completions independently. A selected camera
// cut or an actor filter must never decide how many steps were proved.
export function auditAutomaticSteps(trace) {
  const commands = new Map()
  const registrations = new Map()
  const commits = new Map()
  const settlements = new Map()
  const completions = new Map()
  const actors = new Map()
  const key = (row) => `${row.runId}/${row.occurrence.id}`
  for (const row of trace.causes) {
    const leaf =
      row.occurrence?.timing === 'auto' && row.occurrence.command?.command?.kind === 'stepEntity'
    if (leaf && row.phase === 'command') {
      assert(!commands.has(key(row)), 'duplicate automatic step dispatch')
      commands.set(key(row), row)
    }
    let table
    if (row.phase === 'leaf-completed' && leaf) table = completions
    if (row.slot?.kind === 'step' && row.slot.source === 'auto') {
      if (row.phase === 'motion-slot-registered') {
        assert(!registrations.has(row.slotId), 'duplicate automatic step registration')
        registrations.set(row.slotId, row)
      }
      if (row.phase === 'motion-slot-committed') table = commits
      if (row.phase === 'motion-slot-settled' && row.outcome === 'attempted') table = settlements
    }
    if (!table) continue
    assert(leaf, `unbound automatic step at ${row.order}`)
    assert(!table.has(key(row)), `duplicate ${row.phase} for ${key(row)}`)
    table.set(key(row), row)
  }
  const actorKey = (v, id, tick) => [v.sceneVisit, v.scene, id, tick].join('/')
  const moved = new Set()
  for (const event of trace.events ?? trace.actors) {
    if (event.kind !== 'actor') continue
    const k = actorKey(event, event.id, event.tick)
    if (event.source === 'commit:meta.entity.pos' && event.state.frameDebug?.autoSlot === 'step') {
      assert(!moved.has(event.order), 'duplicate automatic position write')
      moved.add(event.order)
    }
    const group = actors.get(k) ?? []
    group.push(event)
    actors.set(k, group)
  }
  const steps = new Map()
  const observations = {}
  let cachedAtExit = 0
  for (const id of new Set([...commits.keys(), ...settlements.keys(), ...completions.keys()])) {
    const commit = commits.get(id),
      settled = settlements.get(id),
      done = completions.get(id)
    const receipt = commit ?? settled ?? done
    const label = `${receipt.scene}/${receipt.entity ?? receipt.occurrence.self.entity} step ${id} at order ${receipt.order}`
    assert(commit, `incomplete ${label}`)
    const group = actors.get(actorKey(commit, commit.entity, commit.worldTick)) ?? []
    try {
      if (!settled && !done) {
        const proof = verifyStepAtExit(trace, commit, group)
        verifyDispatch(commit, proof.move, commands.get(id), registrations.get(commit.slotId))
        assert(moved.delete(proof.move.order), 'exit reused a previous position write')
        cachedAtExit++
        continue
      }
      assert(settled && done, 'incomplete settlement')
      const changes = group.filter((row) => row.order < done.order)
      const proof = automaticStepProjection(changes, commit, settled, done)
      verifyDispatch(commit, proof.move, commands.get(id), registrations.get(commit.slotId))
      assert(moved.delete(proof.move.order), 'step reused a previous position write')
      assert(!steps.has(done.order), 'duplicate step completion order')
      steps.set(done.order, proof)
      const source = proof.first.source
      observations[source] = (observations[source] ?? 0) + 1
    } catch (error) {
      throw new Error(`${label}: ${error.message}`, { cause: error })
    }
  }
  assert.equal(
    moved.size,
    0,
    `unverified automatic position write at order ${moved.values().next().value}`,
  )
  return {
    steps,
    summary: {
      commits: commits.size,
      completed: completions.size,
      verified: steps.size + cachedAtExit,
      ...(cachedAtExit ? { cachedAtExit } : {}),
      observations,
    },
  }
}
