import assert from 'node:assert/strict'
import { verifyReplacedAutomaticWait } from './cancelled-auto-wait.mjs'
import { partyPoseTimers, verifyPartyPoseTimer } from './party-pose-timing.mjs'
import {
  firstReforgeTimerEpoch,
  verifyReforgeTimerRegistration,
} from './runtime-handoff-contract.mjs'
import { verifyFadePaintGate, verifySettledWaitGate } from './script-wait-gates.mjs'
import { verifySourceExitWakeGate } from './source-exit-wait.mjs'

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const leaf = (event) => event.occurrence?.command?.command

function firstOrderAfter(rows, order) {
  let first = 0,
    end = rows.length
  while (first < end) {
    const middle = Math.floor((first + end) / 2)
    if (rows[middle].order <= order) first = middle + 1
    else end = middle
  }
  return first
}

/** Index immutable recordings once before checking a large set of waits. */
export function indexWaitReceipts(events, worldRenders) {
  for (const rows of [events, worldRenders])
    assert(
      rows.every(
        (row, index) =>
          Number.isSafeInteger(row.order) && (index === 0 || row.order > rows[index - 1].order),
      ),
      'wait evidence is not in native record order',
    )
  const endings = new Map(),
    starts = new Map(),
    continuations = new Map()
  let firstClock
  for (const event of events) {
    if (event.phase === 'clock') firstClock ??= event
    if (event.phase === 'run-started' && !starts.has(event.runId)) starts.set(event.runId, event)
    if (event.phase === 'wait-end') {
      if (!endings.has(event.waitId)) endings.set(event.waitId, [])
      endings.get(event.waitId).push(event)
    }
    if (['command', 'stage-settled', 'run-ended'].includes(event.phase)) {
      if (!continuations.has(event.runId)) continuations.set(event.runId, [])
      continuations.get(event.runId).push(event)
    }
  }
  return {
    events,
    worldRenders,
    firstClock,
    starts,
    endings,
    through(from, through) {
      return events.slice(firstOrderAfter(events, from), firstOrderAfter(events, through))
    },
    nextDraw(order) {
      return worldRenders[firstOrderAfter(worldRenders, order)]
    },
    nextContinuation(runId, order) {
      const rows = continuations.get(runId) ?? []
      return rows[firstOrderAfter(rows, order)]
    },
  }
}

/** Verify the producer's own clock and its next real continuation/draw, not elapsed-ms equality. */
export function verifyOpeningWaitReceipt(
  start,
  events,
  worldRenders,
  terminalCursor,
  runtimeHandoffs,
  {
    requirePresented = true,
    allowFadePaintGate = false,
    allowTouchTurnGate = false,
    actorEvents,
    waitIndex,
  } = {},
) {
  if (waitIndex) assert(waitIndex.events === events && waitIndex.worldRenders === worldRenders)
  const ends = waitIndex
    ? (waitIndex.endings.get(start.waitId) ?? [])
    : events.filter((event) => event.phase === 'wait-end' && event.waitId === start.waitId)
  assert.equal(ends.length, 1, `wait ${start.waitId}: missing/duplicate settlement`)
  const end = ends[0]
  assert.equal(end.reason, 'deadline', `wait ${start.waitId}: aborted/cleared is not elapsed`)
  assert.equal(end.runId, start.runId, 'wait owner changed')
  assert(end.order > start.order && end.clock, 'missing wait clock')

  const fadePaintGate =
    allowFadePaintGate && start.engine === 'reforge' && leaf(start)?.kind === 'fade'
  const touchTurnGate =
    allowTouchTurnGate &&
    start.engine === 'reforge' &&
    ['faceEntityToParty', 'setEntityFacing'].includes(leaf(start)?.kind)
  if (start.engine === 'reforge') {
    const firstFrame = waitIndex
      ? waitIndex.firstClock
      : events.find((event) => event.phase === 'clock')
    const beforeFirstFrame = verifyReforgeTimerRegistration(start, firstFrame)
    const epoch = beforeFirstFrame ? firstReforgeTimerEpoch(firstFrame, events) : 0
    assert.equal(end.now, end.clock.now, 'timer end is not its actual gameplay clock')
    if (!fadePaintGate && !touchTurnGate)
      assert.equal(leaf(start)?.kind, 'wait', 'unclassified runtime timer')
    const consumed = runtimeHandoffs?.consumed.find((event) => event.waitId === start.waitId)
    if (fadePaintGate || touchTurnGate) {
      assert(!consumed, 'presentation gate cannot restore a gameplay timer')
    } else if (consumed) {
      assert.equal(consumed.durationMs, leaf(start).ms, 'restored wait changed authored duration')
      assert.equal(consumed.kind, 'command', 'restored wait changed command kind')
      assert.equal(consumed.runId, start.runId, 'restored wait changed invocation')
      assert.equal(consumed.occurrence.id, start.occurrence.id, 'restored wait changed occurrence')
      assert.equal(start.ms, consumed.remainingMs, 'timer differs from proven consumed remainder')
    } else if (start.ms !== leaf(start).ms) verifyPartyPoseTimer(start, partyPoseTimers(events))
    let deadline = start.deadline,
      remaining,
      eligible
    const lifetime = waitIndex
      ? waitIndex.through(start.order, end.order)
      : events.filter((event) => event.order > start.order && event.order <= end.order)
    for (const event of lifetime) {
      if (event === firstFrame) deadline += epoch
      if (['wait-pause', 'wait-resume'].includes(event.phase) && event.waitId === start.waitId) {
        assert.equal(event.runId, start.runId, 'paused wait owner changed')
        assert.equal(event.occurrence?.id, start.occurrence?.id, 'paused wait command changed')
        assert.equal(event.now, event.clock.now, 'pause/resume clock differs')
        const owner = start.occurrence?.self
        assert(
          owner && start.occurrence.timing === 'auto',
          'only an owned automatic wait can pause',
        )
        const authority = events.findLast(
          (e) =>
            e.order < event.order &&
            e.phase === 'command' &&
            ['takeEntity', 'releaseEntity'].includes(leaf(e)?.kind) &&
            same(leaf(e).target, owner),
        )
        if (event.phase === 'wait-pause') {
          assert.equal(remaining, undefined, 'wait paused twice')
          assert.equal(eligible, undefined, 'wait paused after already becoming due')
          assert.equal(leaf(authority ?? {})?.kind, 'takeEntity', 'pause lacks entity take')
          assert.equal(
            event.remainingMs,
            Math.max(0, deadline - event.now),
            'pause lost remaining time',
          )
          remaining = event.remainingMs
        } else {
          assert.notEqual(remaining, undefined, 'resume lacks pause')
          assert.equal(leaf(authority ?? {})?.kind, 'releaseEntity', 'resume lacks entity release')
          assert.equal(event.deadline, event.now + remaining, 'resume restarted/consumed the wait')
          deadline = event.deadline
          remaining = undefined
        }
      }
      if (
        event.phase === 'clock' &&
        remaining === undefined &&
        !event.frozen &&
        event.now >= deadline
      )
        eligible ??= event
    }
    assert.equal(remaining, undefined, 'wait settled while paused')
    assert(eligible, 'no eligible wait frame')
    assert.equal(
      end.clock.frameId,
      eligible.clock.frameId,
      'wait resumed later than its first eligible frame',
    )
    assert.deepEqual(end.clock, eligible.clock, 'wait settlement clock differs from eligible frame')
  } else if (start.type === 'frames') {
    const command = events.findLast(
      (event) =>
        event.phase === 'command' && event.order < start.order && event.runId === start.runId,
    )
    assert(
      command && same(command.occurrence, start.occurrence),
      'frame wait lost its source dispatch',
    )
    assert.equal(command.tick, start.tick, 'frame wait start detached from its source dispatch')
    assert(Number.isSafeInteger(start.tick), 'frame wait lacks its native start tick')
    assert(Number.isSafeInteger(start.frames) && start.frames > 0, 'invalid frame wait duration')
    // Input-triggered dispatch may run before the next clock tap. Its `tick`
    // is the live frameNum read at registration, and the clock must catch up.
    const expectedEnd = start.tick + start.frames
    assert.equal(end.clock.frameId, expectedEnd, 'frame wait lost/added a game update')
    assert.equal(end.tick, expectedEnd, 'frame wait settlement detached from its native tick')
    const clocks = events.filter(
      (event) => event.phase === 'clock' && event.tick >= start.tick && event.order < end.order,
    )
    assert.deepEqual(
      clocks.map((event) => [event.tick, event.clock?.frameId]),
      Array.from({ length: start.frames + 1 }, (_, i) => [start.tick + i, start.tick + i]),
      'frame wait lacks native clock coverage',
    )
  } else {
    assert(['redraw', 'delay'].includes(start.type), 'unclassified Game wait')
    const eligible = events.find(
      (event) =>
        event.phase === 'event-before' && event.order > start.order && event.atMs >= start.deadline,
    )
    assert(eligible, 'no eligible Game delay tick')
    assert.equal(
      end.clock.frameId,
      eligible.clock.frameId,
      'Game delay resumed after eligible tick',
    )
  }
  const firstDraw = waitIndex
    ? waitIndex.nextDraw(start.order)
    : worldRenders.find((draw) => draw.order > start.order)
  if (requirePresented)
    assert(firstDraw && firstDraw.order < end.order, 'wait pose never actually displayed')
  const resumed = waitIndex
    ? waitIndex.nextContinuation(start.runId, end.order)
    : events.find(
        (event) =>
          ['command', 'stage-settled', 'run-ended'].includes(event.phase) &&
          event.runId === start.runId &&
          event.order > end.order,
      )
  const after = waitIndex
    ? waitIndex.nextDraw(end.order)
    : worldRenders.find((draw) => draw.order > end.order)
  if (resumed?.phase === 'stage-settled') {
    assert.equal(resumed.engine, 'reforge', 'unclassified terminal receipt')
    assert.deepEqual(resumed.occurrence, start.occurrence, 'terminal belongs to another command')
    assert.deepEqual(resumed.self, start.occurrence.self, 'terminal owner changed')
    assert.equal(resumed.stage, start.occurrence.path[0], 'terminal stage changed')
    assert(terminalCursor, 'terminal lacks independently checked author successor')
    assert.deepEqual(resumed.cursor, terminalCursor, 'terminal author successor differs')
    assert.equal(resumed.decision, 'continue', 'terminal activation stopped or lost ownership')
    assert.equal(resumed.timing, start.occurrence.timing, 'terminal execution channel changed')
    assert.equal(resumed.scene, start.scene, 'terminal scene changed')
    assert.equal(resumed.sceneVisit, start.sceneVisit, 'terminal scene visit changed')
    assert.deepEqual(resumed.clock, end.clock, 'terminal missed settlement frame')
    const ended = events.find(
      (e) => e.phase === 'run-ended' && e.runId === start.runId && e.order > resumed.order,
    )
    assert(
      ended && ended.aborted === false && after && ended.order < after.order,
      'terminal flow did not finish before first draw',
    )
  }
  let replacement, sourceExit
  if (resumed?.phase === 'run-ended') {
    assert.equal(start.engine, 'reforge', 'unclassified cancelled continuation')
    assert.equal(start.occurrence.timing, 'auto', 'only scene-owned auto can cancel at exit')
    assert.equal(resumed.aborted, true, 'missing normal stage settlement')
    assert.deepEqual(resumed.occurrence, start.occurrence, 'cancelled continuation command changed')
    assert(after, 'cancelled auto lacks a following draw')
    if (after.sceneVisit === start.sceneVisit && after.scene === start.scene) {
      if (
        events.some(
          (event) =>
            event.phase === 'command' &&
            event.order > end.order &&
            event.order < resumed.order &&
            leaf(event)?.kind === 'selectEntityBehavior' &&
            leaf(event).channel === 'auto' &&
            same(leaf(event).target, start.occurrence.self),
        )
      )
        replacement = verifyReplacedAutomaticWait(start, end, resumed, after, events)
      else
        sourceExit = verifySourceExitWakeGate(
          start,
          end,
          resumed,
          events,
          worldRenders,
          actorEvents,
        )
    } else
      assert(
        after.sceneVisit !== start.sceneVisit && after.scene !== start.scene,
        'cancelled auto still has same-scene draw',
      )
    if (!sourceExit)
      assert.equal(
        resumed.clock.frameId,
        end.clock.frameId,
        'auto cancellation missed its settled frame',
      )
  }
  assert(resumed && after, 'ready continuation lacks command/draw')
  const fadePaint = fadePaintGate
    ? verifyFadePaintGate(start, end, firstDraw, resumed, events)
    : null
  const gateReceipt =
    sourceExit || resumed.order < after.order
      ? null
      : verifySettledWaitGate(start, end, resumed, events, worldRenders, actorEvents)
  return {
    start,
    end,
    firstDraw,
    resumed,
    after: sourceExit?.after ?? gateReceipt?.after ?? after,
    wakeGate: gateReceipt?.touch ? null : gateReceipt,
    ...(gateReceipt?.touch ? { touchWake: gateReceipt } : {}),
    replacement,
    fadePaint,
    ...(sourceExit ? { sourceExit } : {}),
  }
}
