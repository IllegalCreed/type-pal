import assert from 'node:assert/strict'
import { moveWaitReceipts, verifyMoveWait } from './automatic-move-wait.mjs'
import { expectedWorldCadence } from './world-cadence.mjs'

export function verifyReforgeTimerRegistration(start, firstFrame) {
  const beforeFirstFrame = start.clock === null
  if (beforeFirstFrame) {
    assert(
      !firstFrame || start.order < firstFrame.order,
      'timer dropped an existing gameplay clock',
    )
    assert.equal(start.tick, 0, 'pre-frame timer registered after world progression')
    // The timer hook records the unset private clock. The runtime's `now` getter
    // uses zero until its first frame establishes the absolute deadline epoch.
    assert(
      start.now === undefined || start.now === 0,
      'pre-frame timer must use initial gameplay time zero',
    )
  } else {
    assert(Number.isFinite(start.now), 'timer lacks its actual gameplay time')
    assert.equal(start.now, start.clock?.now, 'timer start is not its actual gameplay clock')
  }
  assert(Number.isFinite(start.ms) && start.ms >= 0, 'timer duration is invalid')
  assert.equal(
    start.deadline,
    (beforeFirstFrame ? 0 : start.now) + start.ms,
    'runtime timer deadline differs',
  )
  return beforeFirstFrame
}

export function firstReforgeTimerEpoch(first, causes) {
  assert(first?.clock?.frameId === 1, 'pre-frame timer lacks the first actual gameplay frame')
  assert(Number.isFinite(first.now), 'first gameplay time is missing')
  assert.equal(first.now, first.clock.now, 'first gameplay time differs from its clock')
  assert.equal(first.now, first.clock.realNow, 'first gameplay clock did not anchor to real time')
  if (!first.clock.requested) return first.now
  const cadence = causes.filter(
    (event) => event.phase === 'cadence' && event.clock?.frameId === first.clock.frameId,
  )
  assert.equal(cadence.length, 1, 'first requested frame lacks its actual step')
  assert(cadence[0].dt > 0 && cadence[0].dt === cadence[0].stepMs, 'first requested step differs')
  return first.now - cadence[0].dt
}

// A position poll samples the world clock without moving its owner. Only
// the direct, single-wait body of an automatic entitiesNear loop qualifies.
function observePoll(polls, event) {
  const { occurrence, runId } = event
  const node = occurrence?.command
  if (node?.kind === 'loop') {
    const condition = node.cond?.kind === 'not' ? node.cond.cond : node.cond
    if (
      occurrence.timing === 'auto' &&
      ['while', 'until'].includes(node.mode) &&
      condition?.kind === 'entitiesNear' &&
      node.body?.length === 1 &&
      node.body[0].kind === 'leaf' &&
      node.body[0].command?.kind === 'wait'
    ) {
      polls.set(runId, { loop: event })
      return
    }
  }
  if (!polls.has(runId)) return
  if (node?.command?.kind === 'wait') polls.get(runId).leaf = event
  else polls.delete(runId)
}

function remainingPollBeat(event, cadence, { loop, leaf }, timer) {
  const { occurrence, entity, scene, sceneVisit } = event
  assert(
    leaf &&
      timer &&
      cadence &&
      !event.origin &&
      event.kind === 'command' &&
      occurrence.timing === 'auto' &&
      occurrence.self?.entity === entity &&
      occurrence.self.scene === scene &&
      event.durationMs === cadence.stepMs &&
      occurrence.command.command?.ms === cadence.stepMs &&
      loop.order < leaf.order &&
      cadence.order < leaf.order &&
      leaf.order < timer.order &&
      timer.order < event.order &&
      [loop, leaf, timer].every(
        (e) =>
          e.runId === event.runId &&
          e.activityId === event.activityId &&
          e.runnerId === event.runnerId &&
          e.scene === scene &&
          e.sceneVisit === sceneVisit,
      ) &&
      cadence.scene === scene &&
      cadence.sceneVisit === sceneVisit &&
      [cadence, leaf, timer].every((e) => e.clock?.frameId === event.clock?.frameId) &&
      leaf.tick === event.tick &&
      timer.tick === event.tick &&
      event.tick === cadence.after.tick,
    'position poll lacks its same-frame command and world clock',
  )
  assert.deepEqual(occurrence.self, loop.occurrence.self, 'position poll owner changed')
  assert.deepEqual(
    occurrence.path,
    [...loop.occurrence.path, 'body', 0],
    'wrong position poll path',
  )
  assert.deepEqual(occurrence.command, loop.occurrence.command.body[0], 'wrong position poll wait')
  assert.deepEqual(leaf.occurrence, occurrence, 'position poll command changed')
  assert.deepEqual(timer.occurrence, occurrence, 'position poll timer changed')
  // A frozen movement frame retains the accumulator even when the script
  // clock runs. A poll may sample that remainder without a new world tick.
  const { step, accumulator } = expectedWorldCadence(cadence)
  assert.deepEqual(
    cadence.after,
    { tick: cadence.before.tick + Number(step), accumulator },
    'position poll cadence differs',
  )
  assert(accumulator > 0 && accumulator < cadence.stepMs, 'invalid position poll carry')
  assert.equal(event.stepElapsedMs, accumulator, 'position poll carry differs')
  return cadence.stepMs - accumulator
}

// A trigger owner may keep moving until its approach hands off. Bind
// a partial beat to the actual foreground party slot, never just a
// concurrent automatic timer with a similar deadline.
function pairedWaits(causes) {
  const pairs = new Map()
  let slot, movement
  for (const q of causes) {
    if (q.phase === 'party-motion-registered') slot = movement = q
    if (q.phase === 'party-motion-step') movement = q
    if (q.phase === 'party-motion-settled' || q.phase === 'runtime-loaded')
      slot = movement = undefined
    if (
      q.phase === 'runtime-wait-consumed' &&
      slot &&
      slot.occurrence?.self?.entity === q.entity &&
      q.stepElapsedMs > 0 &&
      q.clock?.frameId === movement.clock?.frameId
    )
      pairs.set(q, { slot, movement })
  }
  return pairs
}

function remainingApproach(event, cadence, { slot, movement }, timer) {
  const move = slot.occurrence
  const wait = event.occurrence
  assert.deepEqual(move.command.command, { kind: 'moveParty', speed: slot.speed, to: slot.to })
  assert.deepEqual(wait.command.command, { kind: 'wait', ms: cadence.stepMs })
  assert.deepEqual(wait.self, { scene: event.scene, entity: event.entity })
  assert.deepEqual(move.self, wait.self)
  assert.deepEqual(movement.occurrence, move)
  assert.deepEqual(timer.occurrence, wait)
  assert(
    !event.origin &&
      event.kind === 'command' &&
      move.timing === 'interactive' &&
      wait.timing === 'auto' &&
      slot.slotId === movement.slotId &&
      slot.runId === movement.runId &&
      slot.runId !== event.runId &&
      slot.order <= movement.order &&
      cadence.order < movement.order &&
      movement.order < timer.order &&
      timer.order < event.order &&
      [slot, movement, timer, cadence].every(
        (q) => q.scene === event.scene && q.sceneVisit === event.sceneVisit,
      ) &&
      [movement, timer, cadence].every((q) => q.clock?.frameId === event.clock.frameId) &&
      timer.runId === event.runId &&
      movement.tick === event.tick &&
      event.tick === cadence.after.tick &&
      event.durationMs === cadence.stepMs &&
      !cadence.frozen,
    'unbound party approach timer',
  )
  const { step, accumulator } = expectedWorldCadence(cadence)
  assert.deepEqual(cadence.after, { tick: cadence.before.tick + Number(step), accumulator })
  assert((step || movement === slot) && accumulator > 0 && accumulator < cadence.stepMs)
  assert.equal(event.stepElapsedMs, accumulator)
  return cadence.stepMs - accumulator
}

// A self-step committed this frame also earns a partial first beat.
// Derive the elapsed part from the two cadence samples, independently of the timer.
function remainingStepBeat(event, cadence, step, timer, landing) {
  if (landing) verifyMoveWait(landing, timer, event, step)
  const command = event.occurrence?.command?.command
  assert(
    !event.origin &&
      event.kind === 'command' &&
      command?.kind === 'wait' &&
      event.occurrence.timing === 'auto' &&
      event.occurrence.self?.entity === event.entity &&
      event.durationMs === command.ms &&
      command.ms === cadence?.stepMs &&
      step?.entity === event.entity &&
      (step.slot.kind === 'step' || landing) &&
      step.slot.source === 'auto' &&
      step.slot.activationOwnerId === event.entity &&
      step.worldTick === cadence.after.tick &&
      step.worldTick === event.tick &&
      cadence.after.tick === cadence.before.tick + 1 &&
      !cadence.frozen &&
      cadence.order < step.order &&
      step.order < timer?.order &&
      timer.order < event.order &&
      [cadence, step, timer].every(
        (row) =>
          row.scene === event.scene &&
          row.sceneVisit === event.sceneVisit &&
          row.clock?.frameId === event.clock?.frameId,
      ),
    'automatic step wait lacks same-frame commit and cadence',
  )
  const { step: due, accumulator: elapsed } = expectedWorldCadence(cadence)
  assert(due && elapsed > 0 && elapsed < cadence.stepMs, 'invalid elapsed world step')
  assert.equal(cadence.after.accumulator, elapsed, 'world step carry differs')
  assert.equal(event.stepElapsedMs, elapsed, 'automatic step wait carry differs')
  return command.ms - elapsed
}

// Pose waits spend the lateness of the previous timer, independently of
// movement. Derive it from the final deadline, including any pause/resume.
function remainingPoseBeat(event, cadence, prior, timer) {
  const body = event.occurrence?.command?.command
  const step = cadence?.stepMs
  assert(
    prior &&
      timer &&
      !event.origin &&
      !Object.hasOwn(event, 'stepElapsedMs') &&
      body?.kind === 'wait' &&
      event.occurrence.timing === 'auto' &&
      event.kind === 'command' &&
      body.ms === event.durationMs &&
      body.ms >= step &&
      body.ms % step === 0 &&
      prior.owner.durationMs % step === 0 &&
      prior.owner.kind === 'command' &&
      prior.owner.entity === event.entity &&
      event.occurrence.self?.entity === event.entity &&
      prior.end.order < timer.order &&
      timer.order < event.order &&
      prior.end.now === timer.now &&
      prior.end.now === prior.end.clock?.now &&
      [prior.owner, prior.end, timer].every(
        (row) =>
          row.scene === event.scene &&
          row.sceneVisit === event.sceneVisit &&
          row.runId === event.runId &&
          row.activityId === event.activityId &&
          row.runnerId === event.runnerId,
      ) &&
      prior.end.clock?.frameId === event.clock?.frameId &&
      timer.clock?.frameId === event.clock?.frameId,
    'automatic pose wait lacks a same-frame deadline',
  )
  const late = prior.end.now - prior.deadline
  assert(late > 0 && late < step && event.poseElapsedMs === late, 'automatic pose carry differs')
  return body.ms - late
}

// Keep timer settlement distinct from capture. A settled handle can still be
// read before the script's checkpoint closes, and a zero wait has no timer.
export function runtimeWaitHistory(causes, events = []) {
  const moves = moveWaitReceipts(events)
  const waits = new Map(),
    remainingReads = new Map(),
    restored = new Map()
  const timerOwners = new Map(),
    immediateOwners = new Map()
  const consumed = []
  const firstFrame = causes.find((event) => event.engine === 'reforge' && event.phase === 'clock')
  const preFrameTimers = []
  const steps = new Map()
  const poses = new Map()
  const polls = new Map()
  const pairs = pairedWaits(causes)
  let cadence
  const key = (snapshotId, entity) => `${snapshotId}/${entity}`

  function observe(event) {
    moves.observe(event)
    if (event.phase === 'cadence') {
      cadence = event
      steps.clear()
    }
    if (event.phase === 'motion-slot-committed') steps.set(event.runId, event)
    if (event.phase === 'command') observePoll(polls, event)
    if (event.phase === 'command' && poses.has(event.runId)) {
      const leaf = event.occurrence?.command?.command
      if (
        leaf &&
        ![
          'setEntityFacing',
          'setEntityFrame',
          'animEntity',
          'setEntityTriggerActivation',
          'wait',
        ].includes(leaf.kind)
      )
        poses.delete(event.runId)
    }
    if (event.phase === 'wait-start') {
      assert(!waits.has(event.waitId), 'runtime timer identity repeated')
      const beforeFirstFrame = verifyReforgeTimerRegistration(event, firstFrame)
      const timer = { ...event, settled: false, pausedRemaining: null }
      waits.set(event.waitId, timer)
      if (beforeFirstFrame) preFrameTimers.push(timer)
    }
    if (event === firstFrame && preFrameTimers.length) {
      const epoch = firstReforgeTimerEpoch(firstFrame, causes)
      for (const timer of preFrameTimers) if (!timer.settled) timer.deadline += epoch
    }
    if (['wait-pause', 'wait-resume', 'wait-end', 'wait-remaining'].includes(event.phase)) {
      const timer = waits.get(event.waitId)
      assert(timer, 'runtime timer source missing')
      if (event.phase === 'wait-pause') {
        assert.deepEqual(
          event.remainingMs,
          Math.max(0, timer.deadline - event.now),
          'runtime pause lost remaining time',
        )
        timer.pausedRemaining = event.remainingMs
      } else if (event.phase === 'wait-resume') {
        assert(timer.pausedRemaining !== null, 'runtime wait resumed without pause')
        assert.deepEqual(
          event.deadline,
          event.now + timer.pausedRemaining,
          'runtime resume lost remaining time',
        )
        timer.deadline = event.deadline
        timer.pausedRemaining = null
      } else if (event.phase === 'wait-end') {
        assert(!timer.settled, 'runtime timer settled twice')
        timer.settled = true
        const owner = timerOwners.get(event.waitId)
        if (owner && event.reason === 'deadline' && timer.pausedRemaining === null)
          poses.set(event.runId, { owner, end: event, deadline: timer.deadline })
      } else {
        assert.deepEqual(
          event.runId,
          timer.runId,
          'runtime remaining read belongs to another invocation',
        )
        assert.deepEqual(
          event.deadline,
          timer.deadline,
          'runtime remaining read uses wrong deadline',
        )
        assert.deepEqual(
          event.pausedRemaining,
          timer.pausedRemaining,
          'runtime remaining read uses wrong pause',
        )
        assert.deepEqual(
          event.settled,
          timer.settled,
          'runtime remaining read uses wrong settled state',
        )
        assert.deepEqual(
          event.remainingMs,
          timer.settled ? 0 : (timer.pausedRemaining ?? Math.max(0, timer.deadline - event.now)),
          'runtime remaining read is not exact',
        )
        remainingReads.set(event.waitId, event)
      }
    }

    if (event.phase === 'runtime-loaded') restored.clear()
    if (event.phase === 'runtime-wait-consumed') consume(event)
  }
  function restore(event) {
    const id = key(event.snapshotId, event.entity)
    assert(!restored.has(id), 'same snapshot wait restored twice')
    restored.set(id, { ...event, consumed: false })
  }
  function consume(event) {
    let expected = event.durationMs
    const poll = polls.get(event.runId)
    const landing = moves.consume(event, cadence)
    if (landing || Object.hasOwn(event, 'stepElapsedMs'))
      expected = poll
        ? remainingPollBeat(event, cadence, poll, waits.get(event.waitId))
        : pairs.has(event) && !steps.has(event.runId)
          ? remainingApproach(event, cadence, pairs.get(event), waits.get(event.waitId))
          : remainingStepBeat(
              event,
              cadence,
              steps.get(event.runId),
              waits.get(event.waitId),
              landing,
            )
    if (poll) delete poll.leaf
    if (Object.hasOwn(event, 'poseElapsedMs'))
      expected = remainingPoseBeat(event, cadence, poses.get(event.runId), waits.get(event.waitId))
    poses.delete(event.runId)
    steps.delete(event.runId)
    if (event.origin) {
      const prior = restored.get(key(event.origin.snapshotId, event.origin.entity))
      assert(prior && !prior.consumed, 'runtime wait missing or consumed twice')
      assert.deepEqual(event.scene, prior.scene, 'runtime wait consumed in wrong scene')
      assert.deepEqual(event.sceneVisit, prior.sceneVisit, 'runtime wait consumed in another visit')
      assert.deepEqual(event.entity, event.origin.entity, 'runtime wait consumed by wrong entity')
      assert.deepEqual(event.resumed, prior.value, 'runtime consumption changed restored value')
      assert.deepEqual(event.kind, prior.value.kind, 'runtime consumption changed kind')
      assert.deepEqual(
        event.durationMs,
        prior.value.durationMs,
        'runtime consumption changed duration',
      )
      expected = prior.value.remainingMs
      prior.consumed = true
    } else assert.deepEqual(event.resumed, null, 'runtime resumed value lacks origin')
    assert.deepEqual(event.remainingMs, expected, 'runtime consumed wrong remaining time')
    if (expected === 0) {
      assert.deepEqual(event.waitId, null, 'zero runtime remainder must not start a timer')
      assert(Number.isSafeInteger(event.immediateId), 'zero runtime remainder lacks identity')
      assert(!immediateOwners.has(event.immediateId), 'immediate wait consumed twice')
      immediateOwners.set(event.immediateId, event)
    } else {
      const timer = waits.get(event.waitId)
      assert(timer && !timer.settled, 'runtime consumption lacks live actual timer')
      assert.deepEqual(timer.ms, expected, 'runtime scheduled wrong remaining time')
      assert.deepEqual(timer.runId, event.runId, 'runtime timer belongs to another invocation')
      assert.deepEqual(
        timer.occurrence?.id,
        event.occurrence?.id,
        'runtime timer belongs to another instruction',
      )
      assert(!timerOwners.has(event.waitId), 'runtime timer consumed twice')
      timerOwners.set(event.waitId, event)
    }
    consumed.push(event)
  }
  function verifyCapture(event) {
    for (const [entity, automatic] of Object.entries(event.saved.automatic)) {
      assert.deepEqual(
        automatic.cursor,
        event.cursors[entity]?.auto?.cursor,
        'runtime captured cursor differs',
      )
      const witness = event.waits[entity]
      assert(witness, 'runtime captured wait provenance missing')
      assert.deepEqual(automatic.wait ?? null, witness.value, 'runtime captured wait value differs')
      if (automatic.wait) {
        assert(witness.origin, 'runtime captured wait origin missing')
        if (witness.origin.kind === 'timer') {
          const read = remainingReads.get(witness.origin.waitId)
          assert(read, 'runtime capture lacks actual remaining read')
          for (const field of ['remainingMs', 'now', 'deadline', 'pausedRemaining', 'settled'])
            assert.deepEqual(
              witness.origin.remaining[field],
              read[field],
              `runtime capture stale ${field}`,
            )
          assert.deepEqual(
            automatic.wait.remainingMs,
            read.remainingMs,
            'runtime capture changed remaining time',
          )
          const registration = timerOwners.get(read.waitId)
          assert(registration, 'captured automatic timer lacks actual consumer')
          assert.deepEqual(
            automatic.wait.kind,
            registration.kind,
            'runtime capture changed wait kind',
          )
          assert.deepEqual(
            automatic.wait.durationMs,
            registration.durationMs,
            'runtime capture changed original duration',
          )
        } else if (witness.origin.kind === 'restored') {
          const prior = restored.get(key(witness.origin.snapshotId, witness.origin.entity))
          assert(prior && !prior.consumed, 'runtime recapture lacks unconsumed restored wait')
          assert.deepEqual(automatic.wait, prior.value, 'runtime recapture changed restored wait')
        } else {
          assert.deepEqual(witness.origin.kind, 'immediate', 'unknown runtime capture origin')
          const immediate = immediateOwners.get(witness.origin.immediateId)
          assert(
            immediate && immediate.remainingMs === 0,
            'runtime immediate capture lacks consumption',
          )
          assert.deepEqual(
            automatic.wait,
            { kind: immediate.kind, durationMs: immediate.durationMs, remainingMs: 0 },
            'runtime immediate capture changed wait',
          )
        }
      }
    }
  }
  // A capture cut resets only the collector's visit ordinal. Keep the
  // original event objects for command, movement and timer ownership.
  function continuePose({ begin, used }, visit) {
    const timer = waits.get(begin.waitId)
    assert(timer && !timer.settled && timer.pausedRemaining === null)
    assert.deepEqual(timer, { ...begin, settled: false, pausedRemaining: null })
    assert.deepEqual(timerOwners.get(begin.waitId), used)
    assert.equal(used.occurrence.timing, 'auto')
    assert.equal(used.occurrence.command.command.kind, 'wait')
    assert(Number.isSafeInteger(visit) && visit > 0)
    timerOwners.set(begin.waitId, { ...used, sceneVisit: visit })
  }
  return { observe, restore, verifyCapture, consumed, continuePose }
}
