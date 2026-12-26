import assert from 'node:assert/strict'
import {
  verifyDisabledStep,
  verifyResumedStep,
  verifyStepAtExit,
} from './automatic-step-retirement.mjs'
import { verifyCommandOrigin } from './script-command-origin.mjs'
import { authoredMotionStep } from './story-motion-contract.mjs'

function verifySlot(commit, event) {
  verifyCommandOrigin(commit, event)
  assert.equal(event.entity, commit.entity, `${event.phase} changed entity`)
  assert.equal(event.slotId, commit.slotId, `${event.phase} changed slotId`)
  assert.deepEqual(event.slot, commit.slot, `${event.phase} changed slot`)
}

function verifySettlement(committed, settled) {
  verifySlot(committed, settled)
  assert.equal(settled.tick, committed.tick, 'motion-slot-settled changed tick')
  assert.equal(settled.worldTick, committed.worldTick, 'motion-slot-settled changed worldTick')
  assert.deepEqual(settled.clock, committed.clock, 'motion-slot-settled changed clock')
}

// The recorder may start with a step already queued. Once we have seen
// dispatch, the registration must precede the position write in this trace.
function verifyDispatch(commit, move, command, registration) {
  if (command) {
    verifyCommandOrigin(commit, command)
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
  verifySettlement(committed, settled)
  // Continuation can wait for a touch reservation. Completion still belongs
  // to the same invocation, but need not share the slot's clock.
  verifyCommandOrigin(committed, completed)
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

function stepReceipts(causes) {
  const commands = new Map()
  const registrations = new Map()
  const commits = new Map()
  const settlements = new Map()
  const completions = new Map()
  const key = (row) => `${row.runId}/${row.occurrence.id}`
  for (const row of causes) {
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
  return { commands, registrations, commits, settlements, completions }
}

function actorKey({ sceneVisit, scene }, id, tick) {
  return [sceneVisit, scene, id, tick].join('/')
}

function stepObservations(events) {
  const actors = new Map()
  const moved = new Set()
  for (const event of events) {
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
  return { actors, moved }
}

function projectStep(trace, changes, commit, settled, done) {
  if (!settled && !done) {
    const proof = verifyDisplacement(changes, commit)
    verifyStepAtExit(trace, commit, changes, proof)
    return proof
  }
  if (settled && !done) {
    const retired = trace.causes.filter(
      (e) =>
        e.phase === 'run-ended' &&
        e.runId === commit.runId &&
        e.occurrence?.id === commit.occurrence.id,
    )
    assert(retired.length === 1 && retired[0].aborted, 'incomplete settlement')
    verifySettlement(commit, settled)
    const final = changes.find((e) => e.order > settled.order)
    assert(final && final.state.frameDebug.autoSlot === null, 'missing disabled final pose')
    const proof = verifyDisplacement(changes, commit, final)
    verifyDisabledStep(trace, commit, settled, retired[0], changes, final, proof)
    return proof
  }
  assert(settled && done, 'incomplete settlement')
  return automaticStepProjection(
    changes.filter((row) => row.order < done.order),
    commit,
    settled,
    done,
  )
}

// Enumerate native commits and completions independently. A selected camera
// cut or an actor filter must never decide how many steps were proved.
export function auditAutomaticSteps(trace) {
  const { commands, registrations, commits, settlements, completions } = stepReceipts(trace.causes)
  const { actors, moved } = stepObservations(trace.events ?? trace.actors)
  const steps = new Map()
  const observations = {}
  const pending = new Set()
  let disabledAtExit = 0
  let resumed = 0
  for (const id of new Set([...commits.keys(), ...settlements.keys(), ...completions.keys()])) {
    const commit = commits.get(id),
      settled = settlements.get(id),
      done = completions.get(id)
    const receipt = commit ?? settled ?? done
    const label = `${receipt.scene}/${receipt.entity ?? receipt.occurrence.self.entity} step ${id} at order ${receipt.order}`
    // Commit keys are visited first. A later visit can finish the exact
    // continuation only after the independently proved exit is available.
    if (!commit && done && !settled && pending.size) {
      verifyResumedStep(trace, done, pending)
      resumed++
      continue
    }
    assert(commit, `incomplete ${label}`)
    const group = actors.get(actorKey(commit, commit.entity, commit.worldTick)) ?? []
    try {
      const proof = projectStep(trace, group, commit, settled, done)
      verifyDispatch(commit, proof.move, commands.get(id), registrations.get(commit.slotId))
      assert(moved.delete(proof.move.order), 'step reused a previous position write')
      if (!done) {
        if (settled) disabledAtExit++
        else pending.add(commit)
        continue
      }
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
  const cachedAtExit = pending.size + resumed
  return {
    steps,
    summary: {
      commits: commits.size,
      completed: completions.size,
      ...(resumed ? { resumed } : {}),
      verified: steps.size + cachedAtExit + disabledAtExit,
      ...(disabledAtExit ? { disabledAtExit } : {}),
      ...(cachedAtExit ? { cachedAtExit } : {}),
      observations,
    },
  }
}
