import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import original from '../../data/extracted/events/all.json' with { type: 'json' }
import { automaticTransitions } from './game-auto-transition.mjs'

// Game runs the entire automatic batch synchronously. A cursor can live
// across visits, so its runId alone cannot identify a particular dispatch.
function sameBatch(event, start) {
  return (
    event.batchId === start.batchId &&
    event.scene === start.scene &&
    event.sceneVisit === start.sceneVisit
  )
}

function sameInvocation(event, start) {
  return (
    sameBatch(event, start) &&
    event.actor === start.actor &&
    event.autoCallId === start.autoCallId &&
    event.runId === start.runId
  )
}

/** Scheduler census is separate from opcode semantics: even an entire lost invocation
 * must fail before its absent poses can be mistaken for a legitimate standing hold. */
export function verifyGameAutoBatches(
  trace,
  commands = original.segments[0].commands,
  { requireCaller = true } = {},
) {
  const events = trace.causes,
    results = []
  if (requireCaller) verifyGameAutoCallers(events)
  let owed = null,
    batch = null,
    visit = null,
    call = null
  const finishVisit = () => {
    if (!visit) return
    const blocked =
      visit.state <= 0 ||
      visit.vanish !== 0 ||
      (visit.actor === visit.triggerOwner && visit.waiting === null && !visit.startedExecution)
    const entry =
      visit.ip ??
      (visit.label ? commands.findIndex((command) => command.label === visit.label) : null)
    const eligible = !blocked && entry !== null && entry >= 0
    assert.equal(
      visit.called,
      eligible,
      `Game e${visit.actor}: omitted/extra eligible automatic invocation`,
    )
    if (!blocked && visit.ip === null && visit.label) {
      assert(visit.resolution, 'automatic label lookup unrecorded')
      assert.equal(
        visit.resolution.resolvedIp,
        entry < 0 ? null : entry,
        'automatic label resolved incorrectly',
      )
    }
    visit = null
  }
  for (const event of events) {
    if (event.phase === 'auto-owed') {
      assert(!owed && !batch, 'overlapping automatic caller')
      owed = event
    }
    if (event.phase === 'auto-batch-start') {
      assert(!batch, 'nested Game automatic batch')
      if (requireCaller)
        assert(
          owed && owed.order < event.order && owed.sceneVisit === event.sceneVisit,
          'automatic batch lacks actual caller',
        )
      assert.equal(
        event.commandsReady,
        commands.length > 0,
        'automatic batch source readiness changed',
      )
      assert.equal(new Set(event.npcIds).size, event.npcIds.length, 'automatic batch duplicate NPC')
      batch = { start: event, visits: [], calls: [] }
      owed = null
    }
    if (event.phase === 'auto-visit') {
      assert(batch && !call && sameBatch(event, batch.start), 'NPC visit outside its batch')
      finishVisit()
      assert.equal(
        event.actor,
        batch.start.npcIds[batch.visits.length],
        'automatic NPC census reordered/lost',
      )
      visit = { ...event, called: false }
      batch.visits.push(event.actor)
    }
    if (event.phase === 'auto-resolved') {
      assert(
        visit && !visit.resolution && event.actor === visit.actor && sameBatch(event, visit),
        'unowned label resolution',
      )
      visit.resolution = event
    }
    if (event.phase === 'auto-before') {
      assert(
        visit && !visit.called && !call && event.actor === visit.actor && sameBatch(event, visit),
        'automatic invocation outside unique NPC visit',
      )
      assert.equal(
        event.before.ip,
        visit.ip ?? visit.resolution?.resolvedIp,
        'automatic entry differs from cursor/resolver',
      )
      visit.called = true
      call = { start: event, commands: [] }
    }
    if (event.phase === 'command' && event.channel === 'auto') {
      assert(call && sameInvocation(event, call.start), 'automatic dispatch outside its invocation')
      assert.deepEqual(
        event.occurrence.command,
        commands[event.occurrence.ip],
        'automatic dispatch differs from primary source',
      )
      call.commands.push(event)
    }
    if (event.phase === 'auto-step') {
      assert(call && sameInvocation(event, call.start), 'automatic return changed invocation')
      assert.deepEqual(event.before, call.start.before, 'automatic call origin changed')
      batch.calls.push({ ...call, end: event })
      call = null
    }
    if (event.phase === 'auto-batch-end') {
      assert(
        batch && !call && !event.failed && sameBatch(event, batch.start),
        'automatic batch did not complete',
      )
      finishVisit()
      assert.deepEqual(
        batch.visits,
        batch.start.commandsReady ? batch.start.npcIds : [],
        'automatic batch NPC census incomplete',
      )
      results.push({ ...batch, end: event })
      batch = null
    }
  }
  assert(!owed && !batch && !visit && !call, 'automatic batch evidence ends mid-call')
  return results
}

/** Derive obligations before either caller's gates, not from whether its branch ran. */
export function verifyGameAutoCallers(events) {
  let eventDecision = null,
    explore = null
  const closeEvent = () => {
    if (eventDecision) {
      const e = eventDecision
      const eligible =
        e.schedulerVersion === 2
          ? !e.battleContact &&
            (!e.firstTrigger || (e.ownsCursor && e.waiting === null)) &&
            !(e.waiting === 'frame-wait' && (e.paletteWasFading || e.waitFramesRemaining === 0)) &&
            [null, 'frame-wait', 'scene-fade'].includes(e.waiting)
          : [null, 'frame-wait', 'scene-fade', 'camera-pan'].includes(e.waiting)
      assert.equal(
        eventDecision.called,
        !e.sceneLoading && e.mode === 'event' && eligible,
        'event automatic caller skipped/added',
      )
    }
    eventDecision = null
  }
  for (const event of events) {
    if (event.phase === 'auto-event-decision') {
      closeEvent()
      eventDecision = { ...event, called: false }
    }
    if (event.phase === 'auto-explore-start') {
      assert(!explore, 'overlapping explore automatic decision')
      explore = { ...event, called: false, triggered: null }
    }
    if (event.phase === 'auto-explore-triggered') {
      assert(
        explore &&
          !explore.triggered &&
          !explore.suppress &&
          !explore.sceneLoading &&
          !explore.paletteFade,
        'unexpected exploration trigger scan',
      )
      explore.triggered = event
    }
    if (event.phase === 'auto-owed') {
      const decision =
        event.caller === 'event' ? eventDecision : event.caller === 'explore' ? explore : null
      assert(decision && !decision.called, 'automatic call lacks unique gate decision')
      assert.equal(event.sceneVisit, decision.sceneVisit, 'automatic caller changed scene visit')
      decision.called = true
    }
    if (event.phase === 'auto-explore-end') {
      assert(explore, 'exploration automatic decision lacks entry')
      const blocked = explore.sceneLoading || explore.paletteFade
      assert.equal(
        !!explore.triggered,
        !blocked && !explore.suppress,
        'exploration trigger decision evidence missing/extra',
      )
      assert.equal(
        explore.called,
        !blocked && (explore.suppress || explore.triggered.mode === 'explore'),
        'exploration automatic caller skipped/added',
      )
      explore = null
    }
  }
  closeEvent()
  assert(!explore, 'exploration automatic decision lacks exit')
  verifyFrameDecisions(events)
}

// A scene transition can leave a partial tick at the edge of a recording.
// Check each observed clock against the complete call window, in clock order.
function verifyFrameDecisions(events) {
  const frames = new Map()
  for (const event of events) {
    if (
      !['clock', 'auto-event-decision', 'auto-mode-dispatch', 'auto-explore-start'].includes(
        event.phase,
      )
    )
      continue
    let frame = frames.get(event.tick)
    if (!frame) {
      frame = { decisions: 0, dispatches: 0, explorations: 0, mode: null }
      frames.set(event.tick, frame)
    }
    if (event.phase === 'auto-event-decision') frame.decisions++
    if (event.phase === 'auto-mode-dispatch') {
      frame.dispatches++
      frame.mode = event.mode
    }
    if (event.phase === 'auto-explore-start') frame.explorations++
  }
  for (const { phase, tick } of events) {
    if (phase !== 'clock') continue
    const frame = frames.get(tick)
    assert.equal(frame.decisions, 1, 'Game frame lacks unique automatic decision')
    assert.equal(frame.dispatches, 1, 'Game frame lacks unique mode dispatch')
    assert.equal(
      frame.explorations,
      Number(frame.mode === 'explore'),
      'Game explore dispatch missing/extra',
    )
  }
}

/** Finite, independently interpreted 004–006 source automatic domain. Unsupported
 * opcodes reject; actual post-state is never used to manufacture an expected state. */
export function verifyGameAutoCycles(
  trace,
  participants,
  batches,
  commands = original.segments[0].commands,
) {
  const result = []
  const raw = new Set(trace.causes)
  for (const { calls } of batches)
    for (const call of calls) {
      assert(raw.has(call.start) && raw.has(call.end), 'automatic proof detached from source trace')
      const start = call.start,
        end = call.end,
        id = `e${start.actor}`
      if (!participants.some((actor) => actor.entity === id && actor.scene === start.scene))
        continue
      const alternatives = automaticTransitions(trace, call, commands)
      const actualCommands = call.commands.map((e) => e.occurrence.ip)
      const matchingCommands = alternatives.filter((candidate) =>
        isDeepStrictEqual(candidate.commands, actualCommands),
      )
      assert(matchingCommands.length, 'automatic goto/dispatch skipped or added a frame')
      const matched = matchingCommands.find((candidate) =>
        isDeepStrictEqual(candidate.after, end.after),
      )
      assert(matched, `${id}: automatic source state/pose differs`)
      const { after: expected, commands: executed } = matched
      const pose = end.poses?.[id]?.state
      assert(pose, 'automatic source call lacks state observation')
      assert.deepEqual(
        pose.position,
        expected.position,
        'automatic source position detached from state',
      )
      assert.equal(
        pose.localFrame ?? pose.scriptedFrame ?? pose.frame,
        expected.frame,
        'automatic source frame detached from state',
      )
      assert.equal(pose.facing, expected.facing, 'automatic source facing detached from state')
      result.push({
        scene: start.scene,
        sceneVisit: start.sceneVisit,
        actor: id,
        from: start.order,
        to: end.order,
        commands: executed,
        before: start.before,
        after: expected,
      })
    }
  return result
}
