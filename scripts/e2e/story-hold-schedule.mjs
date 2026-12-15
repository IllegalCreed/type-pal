import assert from 'node:assert/strict'
import { verifyLandingNudgePaints, verifyTouchLandingPaint } from './landing-nudge-paint.mjs'

const leaf = (event) => event.occurrence?.command?.command
const within = (trace, event) =>
  event.order > trace.renderScope.afterOrder && event.order <= trace.renderScope.throughOrder

export function verifyStoryWorkIO(trace) {
  const registered = new Set()
  const pending = new Map(),
    completed = []
  for (const event of trace.causes) {
    if (event.phase === 'work-io-start') {
      assert(Number.isSafeInteger(event.workId) && event.workId > 0, 'work IO identity missing')
      assert(!registered.has(event.workId), 'work IO identity reused')
      assert(
        event.runId && Number.isSafeInteger(event.occurrence?.id) && event.occurrence.id > 0,
        'work IO lacks originating command',
      )
      registered.add(event.workId)
      pending.set(event.workId, event)
    } else if (event.phase === 'work-io-end') {
      const start = pending.get(event.workId)
      assert(
        start && event.runId === start.runId && event.occurrence?.id === start.occurrence.id,
        'work IO ended without matching start',
      )
      completed.push({ workId: event.workId, start: start.order, end: event.order })
      pending.delete(event.workId)
    } else if (['leaf-completed', 'command', 'run-ended', 'stage-settled'].includes(event.phase)) {
      assert(
        ![...pending.values()].some((work) => work.runId === event.runId),
        'script continued with unclosed work IO',
      )
    }
  }
  return { completed, pending: [...pending.keys()] }
}

/** Every live writer must be doing real asynchronous work at every draw. A completed
 * leaf cannot silently buy another standing frame. Gates include cross-NPC writers. */
export function verifyStoryHolds(
  trace,
  participants,
  { waits, dialogues, motion, partyMotion },
  frameCounts,
) {
  const events = trace.causes,
    results = []
  const writes = events.filter(
    (event) =>
      event.phase === 'command' &&
      (participants.some(
        (actor) =>
          actor.entity === event.occurrence.self?.entity &&
          actor.scene === event.occurrence.self.scene,
      ) ||
        participants.some(
          (actor) =>
            actor.entity === leaf(event)?.target?.entity &&
            actor.scene === leaf(event).target.scene,
        )),
  )
  // Use the full trace because another run can settle work this run began.
  const settlementKeys = new Map([
    ['gate-ready', 'gateId'],
    ['gate-rejected', 'gateId'],
    ['io-end', 'ioId'],
    ['presentation-end', 'effectId'],
    ['work-io-end', 'workId'],
    ['call-ended', 'bridgeId'],
  ])
  const byRun = new Map(),
    settlements = new Map()
  for (const event of events) {
    if (!byRun.has(event.runId)) byRun.set(event.runId, [])
    byRun.get(event.runId).push(event)
    const field = settlementKeys.get(event.phase)
    if (!field) continue
    if (!settlements.has(field)) settlements.set(field, new Map())
    const orders = settlements.get(field),
      id = event[field]
    if (event.order < (orders.get(id) ?? Infinity)) orders.set(id, event.order)
  }
  const closedBefore = (field, event, order) =>
    (settlements.get(field)?.get(event[field]) ?? Infinity) < order
  const landingPaints = new Map(),
    routes = [...motion, ...partyMotion]
  const runs = [...new Set(writes.map((event) => event.runId))]
  for (let index = 0; index < runs.length; index++)
    for (const child of events.filter(
      (event) => event.phase === 'run-started' && event.parentRunId === runs[index],
    ))
      if (!runs.includes(child.runId)) runs.push(child.runId)
  for (const draw of trace.worldRenders.filter((event) => within(trace, event))) {
    const reasons = []
    for (const runId of runs) {
      const runEvents = byRun.get(runId) ?? []
      const start = runEvents.find(
        (event) => event.phase === 'run-started' && event.runId === runId,
      )
      if (!start || start.order >= draw.order) continue
      const end = runEvents.find((event) => event.phase === 'run-ended' && event.runId === runId)
      if (end && end.order < draw.order) continue
      const current = runEvents.findLast(
        (event) => event.phase === 'command' && event.runId === runId && event.order < draw.order,
      )
      const gate = runEvents.findLast(
        (event) =>
          event.phase === 'gate-wait' &&
          event.runId === runId &&
          event.order < draw.order &&
          !closedBefore('gateId', event, draw.order),
      )
      if (gate) {
        reasons.push({ runId, kind: 'gate', order: gate.order })
        continue
      }
      assert(current, `run ${runId}: live writer has no command or gate`)
      const kind = leaf(current)?.kind
      const waiting = waits.find(
        (wait) =>
          wait.runId === runId &&
          wait.occurrence === current.occurrence.id &&
          (wait.touchLandingPaint === draw.order ||
            (wait.start < draw.order && draw.order < wait.end)),
      )
      const dialog = dialogues.find(
        (dialog) =>
          dialog.command === current.order &&
          (dialog.opened < draw.order || dialog.preparation.draws.includes(draw.order)) &&
          draw.order < dialog.closed,
      )
      const moving = routes.find(
        (route) =>
          route.registration.runId === runId &&
          route.registration.occurrence.id === current.occurrence.id &&
          route.command < draw.order &&
          (draw.order < route.end ||
            (route.terminal === 'recording-prefix' && draw.order === route.end)),
      )
      const openReceipt = (phase, field) =>
        runEvents.find(
          (event) =>
            event.phase === phase &&
            event.runId === runId &&
            event.occurrence?.id === current.occurrence.id &&
            event.order < draw.order &&
            !closedBefore(field, event, draw.order),
        )
      const io = openReceipt('io-start', 'ioId')
      const effect = openReceipt('presentation-start', 'effectId')
      const resource = openReceipt('work-io-start', 'workId')
      const call = openReceipt('call-started', 'bridgeId')
      const child =
        call &&
        events.find(
          (event) =>
            event.phase === 'run-started' &&
            event.parentRunId === runId &&
            event.callId === call.bridgeId &&
            event.order < draw.order &&
            !events.some(
              (e) => e.phase === 'run-ended' && e.runId === event.runId && e.order < draw.order,
            ),
        )
      const completed = runEvents.find(
        (event) =>
          event.phase === 'leaf-completed' &&
          event.runId === runId &&
          event.occurrence?.id === current.occurrence.id &&
          event.order < draw.order,
      )
      assert(!completed, `run ${runId}: completed ${kind} missed its ready continuation`)
      const activeWork = waiting || dialog || moving || io || effect || resource || child
      if (!activeWork && (kind === 'loadScene' || kind === 'setPartyFacing')) {
        verifyTouchLandingPaint(trace, current, draw, frameCounts)
        reasons.push({ runId, kind: 'landing-paint', order: current.order })
        continue
      }
      if (!activeWork && kind === 'nudgeParty') {
        if (!landingPaints.has(current.order))
          landingPaints.set(current.order, verifyLandingNudgePaints(trace, events, current))
        if (landingPaints.get(current.order).includes(draw.order)) {
          reasons.push({ runId, kind: 'landing-paint', order: current.order })
          continue
        }
      }
      assert(
        activeWork,
        `run ${runId}: unexplained draw after ${kind ?? current.occurrence.command.kind}`,
      )
      reasons.push({
        runId,
        kind: waiting
          ? waiting.touchLandingPaint === draw.order
            ? 'landing-paint'
            : 'wait'
          : dialog
            ? 'dialog'
            : moving
              ? 'motion'
              : io || resource
                ? 'resource'
                : effect
                  ? 'presentation'
                  : 'child',
        ...(child ? { child: child.runId } : {}),
        order: current.order,
      })
    }
    for (const reason of reasons.filter((reason) => reason.kind === 'child'))
      assert(
        reasons.some((entry) => entry.runId === reason.child),
        'parent wait lacks proven live child work',
      )
    results.push({ order: draw.order, renderId: draw.renderId, reasons })
  }
  return results
}
