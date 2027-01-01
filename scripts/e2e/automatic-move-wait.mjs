import assert from 'node:assert/strict'
import { verifyCommandOrigin, verifyRunOrigin } from './script-command-origin.mjs'

// The receipt hash, never the observed debit, selects the runtime contract.
// These retained producers predate moveEntity sharing the stepEntity beat.
// An unlisted producer must satisfy the current contract.
const fullMoveBeat = new Set([
  '2b84c08d78fc9b81f61c362f8a055a3d3808de495ec8bbd89db0978c5bab917e', // d4c2751c8
  '3f783dc963717b2fd30d2fb4226b104eb77e93bb0535592aa04bc1e02cc3c27f', // b81f65c3d
  'd3fd7d5c7ba0f2a368dc55995abf5c9d3287cb0cf16b41a1b5b260d37b8a2900', // ace9d2e50
  '5b33cb2c87cc6e3669f22edcfa35441109b1beed91a3c1a625e8a2f484738004', // 035 after touch landing
  'ece7d7f67dc34adf1ae9f32e77f382b501c059e60aa3a0e0c22eb66f520b4464', // 08525a4e8
  'a7fe936ee5303d7e22af2649cf89ce11222f6c46450ca4a11691b566acdf71ba', // d7f318ba9
  '27921a2dbe671ad94d412959b8616b06dcce24927a175dcc0094993f738bcc57', // 6c2b43cb4
  'aa1cda41997fb9bde7f1abaeb486316f9a42e6518cf0991dff9b2ccfa961d5ce', // 9e9c9471c
])
const producer = new WeakMap()
const main = 'packages/reforge/src/main.ts'

// Register only after the caller binds producer dependencies and raw bytes.
// Keep the original landing chain across actor cuts and chapter projections.
// No process-wide mode and no synthetic fields on native rows.
export function bindMoveWaitProducer({ hashes, dependencies }, trace, recorded) {
  assert.equal(dependencies?.definition.packageName, 'reforge')
  assert(dependencies.groups.runtime.includes(main), 'missing Reforge runtime dependency')
  const hash = hashes[main]
  assert.match(hash, /^[a-f0-9]{64}$/u)
  assert.equal(hash, dependencies.hashes[main], 'Reforge producer digest differs')
  if (recorded?.[main]) assert.equal(recorded[main], hash, 'stage runtime producer differs')
  const moves = moveWaitReceipts(trace.events ?? trace.actors ?? [])
  let cadence
  for (const event of trace.causes) {
    if (event.phase === 'cadence') cadence = event
    moves.observe(event)
    if (event.phase !== 'runtime-wait-consumed' || !event.occurrence) continue
    const found = producer.get(event.occurrence)
    if (found) {
      assert.equal(found.event, event, 'reused runtime wait occurrence')
      assert.equal(found.hash, hash, 'conflicting Reforge timer producer')
      continue
    }
    producer.set(event.occurrence, { hash, event, landing: moves.consume(event, cadence) })
  }
}

function actorKey(row, id) {
  return [row.scene, row.sceneVisit, id, row.tick].join('/')
}

// A move settles even at an unchanged destination. Only an actual position
// write between its commit and settlement can earn the landing beat.
export function moveWaitReceipts(events) {
  const writes = new Map()
  for (const row of events) {
    if (row.kind !== 'actor' || row.source !== 'commit:meta.entity.pos') continue
    const key = actorKey(row, row.id)
    if (!writes.has(key)) writes.set(key, [])
    writes.get(key).push(row)
  }
  const pending = new Map()
  const restored = new Map()
  let tick
  function observe(row) {
    // A canonical write precedes the first slot notification. Its observer still
    // reports the last published tick until the first slot publishes worldTick.
    const before = tick
    tick = row.tick
    const { phase, runId, slot, occurrence } = row
    if (phase === 'clock' || phase === 'cadence') pending.clear()
    if (phase === 'move-commit') pending.set(runId, { canonical: row, before })
    if (
      phase === 'motion-slot-registered' &&
      slot?.kind === 'move' &&
      slot.source === 'auto' &&
      (slot.slowRestPending || row.resumed?.slowRestPending)
    )
      restored.set(row.slotId, row)
    if (phase === 'motion-slot-cancelled') restored.delete(row.slotId)
    if (phase === 'motion-slot-committed') {
      const registration = restored.get(row.slotId)
      restored.delete(row.slotId)
      const canonical = pending.get(runId)
      pending.delete(runId)
      if (
        slot?.kind === 'move' &&
        slot.source === 'auto' &&
        !slot.preserveFacing &&
        slot.activationOwnerId === row.entity
      )
        pending.set(runId, { ...canonical, commit: row, registration })
      return
    }
    const proof = pending.get(runId)
    if (!proof?.commit) return
    if (phase === 'wait-start') proof.timer = row
    if (phase === 'motion-slot-settled') proof.settled = row
    if (phase === 'move-end') proof.end = row
    if (phase === 'leaf-completed') proof.done = row
    if (phase === 'command' && occurrence?.command?.kind === 'leaf') {
      if (proof.wait || occurrence.command.command?.kind !== 'wait') pending.delete(runId)
      else proof.wait = row
    }
  }
  function consume(event, cadence) {
    const proof = pending.get(event.runId)
    pending.delete(event.runId)
    const source = producer.get(event.occurrence)
    if (source) {
      if (event !== source.event) {
        assert(Number.isSafeInteger(event.chapterCauseOrder) && event.order < 0)
        assert.deepEqual(event, { ...source.event, order: event.order })
      }
      if (fullMoveBeat.has(source.hash)) {
        if (source.landing)
          assert(!Object.hasOwn(event, 'stepElapsedMs'), 'old walk claimed a beat')
        return
      }
      if (source.landing) return { ...source.landing, original: source.event }
    }
    if (
      !proof?.commit ||
      event.origin ||
      event.durationMs !== cadence?.stepMs ||
      !cadence?.after.accumulator
    )
      return
    const { commit, wait } = proof
    if (commit.entity !== event.entity || !wait || event.kind !== 'command') return
    const changes = writes.get(actorKey(commit, commit.entity))
    if (!changes?.length) return
    return { ...proof, changes }
  }
  return { observe, consume }
}

// Registration freezes the slot. A resumed slow walk can start on a
// rest tick. At a successful attempt that rest is spent. Settlement
// publishes the next rest, never a change to the registered slot.
function landingPhase(registered, commit, settled) {
  const { slot, entity } = commit
  const alternating = slot.slowCadence && (slot.speed === 'slow' || slot.speed === 'fast')
  if (!alternating) {
    assert.deepEqual(commit.current, slot)
    return
  }
  assert.equal(slot.slowRestPending, Boolean(registered), 'slow walk registration phase')
  if (slot.slowRestPending) {
    assert(
      registered && registered.order < commit.order && registered.worldTick < commit.worldTick,
      'missing earlier slow walk registration',
    )
    assert.deepEqual(
      [registered.entity, registered.slotId, registered.slot, registered.current],
      [entity, commit.slotId, slot, slot],
    )
    assert.deepEqual(registered.resumed, {
      owner: entity,
      to: slot.to,
      speed: slot.speed,
      slowRestPending: true,
      slowCadence: true,
    })
    verifyRunOrigin(commit, registered)
    verifyCommandOrigin(commit, registered)
  }
  assert.deepEqual(commit.current, { ...slot, slowRestPending: false }, 'pending rest on movement')
  assert.deepEqual(
    settled.current,
    { ...slot, slowRestPending: true },
    'slow landing lost its following rest',
  )
}

export function verifyMoveWait(
  {
    registration,
    canonical,
    before,
    commit,
    settled,
    end,
    done,
    wait,
    changes,
    original,
    timer: nativeTimer,
  },
  timer,
  event,
  step,
) {
  const { entity, slot, scene } = commit
  if (step !== commit) {
    assert(original && original !== event && Number.isSafeInteger(step?.chapterCauseOrder))
    assert.deepEqual(step, { ...commit, order: step.order })
    assert.equal(commit.chapterCauseOrder - original.chapterCauseOrder, step.order - event.order)
  }
  if (original && original !== event) {
    assert.equal(
      nativeTimer.chapterCauseOrder - original.chapterCauseOrder,
      timer.order - event.order,
    )
    assert.deepEqual(timer, {
      ...nativeTimer,
      order: timer.order,
      settled: false,
      pausedRemaining: null,
    })
  }
  const command = commit.occurrence.command.command
  const self = { scene, entity }
  assert(canonical && settled && end && done && timer, 'incomplete automatic walk receipts')
  assert.equal(command.kind, 'moveEntity')
  assert.equal(commit.occurrence.timing, 'auto')
  assert.deepEqual(commit.occurrence.self, self)
  assert.deepEqual(command.target, self)
  assert.deepEqual(command.to, slot.to)
  assert.equal(command.speed, slot.speed)
  assert.deepEqual(event.occurrence.self, self)
  assert.equal(changes.length, 1, 'non-unique automatic landing')
  const [write] = changes
  const { col, row, height } = slot.to
  assert.deepEqual(write.state.position, [col, row, height], 'automatic walk did not arrive')
  assert.notDeepEqual(write.before?.position, write.state.position, 'stationary walk earned a beat')
  assert(Array.isArray(write.before?.position), 'missing position before landing')
  assert(Number.isSafeInteger(commit.slotId) && Number.isSafeInteger(slot.commandEpoch))
  assert.deepEqual(commit.input.to, slot.to)
  assert.equal(commit.input.scene, scene)
  assert.equal(commit.input.speed, command.speed)
  assert.equal(commit.input.preserveFacing, false)
  assert.deepEqual(commit.input.activation, { ownerId: entity, epoch: slot.activationEpoch })
  landingPhase(registration, commit, settled)
  assert.deepEqual(settled.slot, slot)
  assert.equal(settled.entity, entity)
  assert.equal(settled.slotId, commit.slotId)
  assert.equal(canonical.source, 'script-project-core')
  assert.equal(end.source, canonical.source)
  assert.deepEqual(canonical.moveCommand, command)
  assert.deepEqual(end.moveCommand, command)
  assert(end.committed && !end.aborted && done.source === 'script-runner-core')
  const sequence = [
    canonical,
    commit,
    write,
    settled,
    end,
    done,
    wait,
    original ? nativeTimer : timer,
    original ?? event,
  ]
  for (const [i, q] of sequence.entries()) {
    if (i) assert(sequence[i - 1].order < q.order, 'automatic walk receipt order')
    if (q === write) continue
    verifyRunOrigin(commit, q)
    verifyCommandOrigin(i < 6 ? commit : wait, q)
    assert.equal(
      q.tick,
      q === canonical ? before : event.tick,
      'automatic walk crossed a world tick',
    )
    assert.deepEqual(q.clock, event.clock, 'automatic walk crossed a frame')
    const owner = q.lifecycle?.activations?.find((a) => a.entity === entity)
    assert(
      owner &&
        !owner.aborted &&
        owner.epoch === slot.activationEpoch &&
        owner.activityId === q.activityId &&
        owner.sceneSession === slot.sceneSessionId,
      'automatic walk lost its activation',
    )
  }
}
