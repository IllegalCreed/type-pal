import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { isNextWorldDraw, isSceneDrawBoundary } from './scene-draw-boundary.mjs'
import { verifyCommandOrigin } from './script-command-origin.mjs'
import { oneExitReceipt, sameExitCommand } from './source-exit-preparation.mjs'
import { verifyExitPreparation } from './source-exit-touch.mjs'

const leaf = (event) => event.occurrence?.command?.command

/** Prove the old world was held by the same actual source fade until it was replaced. */
export function verifySourceExitAutoWait(start, boundary, exit, events, draws, actorEvents) {
  const owner = start.occurrence.self
  const inSource = (event) => event.scene === start.scene && event.sceneVisit === start.sceneVisit
  const begins = events.filter((event) => {
    const command = leaf(event)
    return (
      event.phase === 'presentation-start' &&
      event.order > boundary.order &&
      event.order < exit.order &&
      inSource(event) &&
      command?.kind === 'loadScene' &&
      command.scene !== start.scene &&
      command.transition?.kind === 'source' &&
      command.transition.outMs > 0 &&
      event.presentation?.kind === 'fade' &&
      event.presentation.to === 1
    )
  })
  const begin = oneExitReceipt(
    begins,
    'automatic exit wait lacks its same-frame source fade or prepared source fade',
  )
  const paused = boundary.phase === 'wait-pause'
  assert(
    inSource(boundary) &&
      sameExitCommand(boundary, start) &&
      boundary.waitId === start.waitId &&
      sameExitCommand(exit, start) &&
      (paused
        ? inSource(exit) &&
          exit.phase === 'wait-end' &&
          exit.reason === 'abort' &&
          exit.waitId === start.waitId
        : boundary.phase === 'wait-end' &&
          boundary.reason === 'deadline' &&
          exit.phase === 'run-ended' &&
          exit.aborted === true),
    'source exit changed its automatic wait or terminal owner',
  )
  const gate =
    boundary.phase === 'wait-end'
      ? oneExitReceipt(
          events.filter(
            (event) =>
              event.phase === 'gate-wait' &&
              event.runId === start.runId &&
              event.occurrence?.id === start.occurrence.id &&
              event.order > boundary.order &&
              event.order < exit.order,
          ),
          'settled source exit wait lacks its wake gate',
        )
      : undefined
  const transition = leaf(begin)
  const sameCommand = (event) =>
    event.runId === begin.runId && event.occurrence?.id === begin.occurrence.id
  const sameEffect = (event) => sameExitCommand(event, begin) && event.effectId === begin.effectId
  const command = oneExitReceipt(
    events.filter(
      (event) => event.phase === 'command' && sameCommand(event) && event.order < begin.order,
    ),
    'automatic exit fade lacks a unique native scene-load command',
  )
  assert(
    Number.isSafeInteger(begin.effectId) && command && inSource(command),
    'automatic exit fade lacks an actual scene-load command',
  )
  assert.deepEqual(leaf(command), transition, 'automatic exit fade changed its source load')
  assert.notEqual(begin.runId, start.runId, 'automatic wait borrowed its own run as a fade')
  const { from, ms, start: at } = begin.presentation
  assert(Number.isFinite(from) && from >= 0 && from < 1, 'automatic exit fade starts fully hidden')
  assert.equal(ms, transition.transition.outMs, 'automatic exit fade duration changed')
  assert.equal(at, begin.clock.now, 'automatic exit fade detached from its clock')
  const preparation = verifyExitPreparation(
    { boundary, gate, command, begin },
    { events, draws, actorEvents },
    inSource,
  )
  const finishes = events.filter(
    (event) =>
      event.phase === 'presentation-end' &&
      sameEffect(event) &&
      inSource(event) &&
      event.order > begin.order &&
      event.order < exit.order,
  )
  assert.equal(finishes.length, 1, 'automatic exit fade did not finish before cancellation')
  const [finish] = finishes
  assert.deepEqual(finish.presentation, { error: null, value: 1 }, 'automatic exit fade failed')
  assert(finish.clock.now >= at + ms, 'automatic exit fade finished prematurely')
  const aborts = events.filter(
    (event) =>
      event.phase === 'auto-aborted' &&
      inSource(event) &&
      event.activationId === start.activityId &&
      event.entity === owner.entity &&
      event.aborted === true &&
      event.order > finish.order &&
      event.order < exit.order,
  )
  assert(
    Number.isSafeInteger(start.activityId) && aborts.length === 1,
    'automatic exit wait lacks cancellation of its source activation',
  )
  const [abort] = aborts
  assert.deepEqual(finish.clock, abort.clock, 'old activation outlived the source fade frame')
  assert.deepEqual(finish.clock, exit.clock, 'automatic exit wait settled on another frame')
  const outgoing = draws.filter((draw) => draw.order > begin.order && draw.order < finish.order)
  const overlays = events.filter(
    (event) =>
      event.phase === 'presentation-draw' &&
      sameEffect(event) &&
      event.order > begin.order &&
      event.order < finish.order,
  )
  assert(
    outgoing.length && outgoing.length === overlays.length,
    'automatic exit wait lacks the complete outgoing world paints',
  )
  const preceding = draws.findLast((draw) => draw.order < begin.order)
  const firstFrame = outgoing[0].causalFrame.frameId
  assert(
    [begin.clock.frameId, begin.clock.frameId + 1].includes(firstFrame),
    'automatic exit fade missed its first world paint',
  )
  for (const [index, draw] of outgoing.entries()) {
    const overlay = overlays[index]
    assert(inSource(draw) && inSource(overlay), 'automatic exit fade borrowed another visit')
    assert(
      isNextWorldDraw(outgoing[index - 1] ?? preceding, draw),
      'automatic exit fade lost the preceding world draw',
    )
    // Reforge paints the world, then the curtain, before the next frame.
    assert(
      draw.order < overlay.order && overlay.order < (outgoing[index + 1] ?? finish).order,
      'source fade overlay is outside its world draw',
    )
    assert.equal(draw.tick, begin.tick, 'old world moved during the automatic exit freeze')
    assert.equal(
      draw.causalFrame.frameId,
      firstFrame + index,
      'automatic exit draw sequence has a gap',
    )
    assert.deepEqual(
      draw.causalFrame,
      overlay.clock,
      'automatic exit fade detached from world draw',
    )
    assert.equal(overlay.presentation.color, transition.transition.color)
    const fraction = Math.min(1, (overlay.clock.now - at) / ms)
    assert.equal(
      overlay.presentation.value,
      from + (1 - from) * fraction,
      'automatic exit fade drew the wrong alpha',
    )
  }
  assert.equal(
    firstFrame + outgoing.length,
    finish.clock.frameId,
    'automatic exit fade lost its final outgoing paint',
  )
  const after = draws.find((draw) => draw.order > finish.order)
  assert(
    isSceneDrawBoundary(outgoing.at(-1), after) &&
      after.order > exit.order &&
      after.scene === transition.scene,
    'automatic exit wait lacked committed destination draw',
  )
  return { begin, finish, abort, after, frames: outgoing.length, preparation, gate }
}

/** A settled timer remains blocked by an owned gate until the source activation ends. */
export function verifySourceExitGateCancellation(start, end, exit, events, proof) {
  const sameWait = (event) =>
    event.runId === start.runId && event.occurrence?.id === start.occurrence.id
  const { gate } = proof
  assert(gate.order < proof.finish.order, 'settled source exit wake gate started after the fade')
  assert(Number.isSafeInteger(gate.gateId), 'settled source exit wake gate lacks identity')
  const settled = events.filter(
    (event) =>
      ['gate-ready', 'gate-rejected'].includes(event.phase) && event.gateId === gate.gateId,
  )
  assert.equal(settled.length, 1, 'settled source exit wake gate lacks unique settlement')
  const [rejected] = settled
  assert(
    rejected.phase === 'gate-rejected' &&
      rejected.aborted === true &&
      rejected.order > proof.abort.order &&
      rejected.order < exit.order,
    'settled source exit wake gate did not cancel with the outgoing activation',
  )
  for (const event of [gate, rejected]) {
    assert(
      sameWait(event) &&
        equal(event.occurrence, start.occurrence) &&
        event.runnerId === start.runnerId &&
        event.activityId === start.activityId &&
        event.signalActivityId === start.activityId &&
        event.scene === start.scene &&
        event.sceneVisit === start.sceneVisit,
      'settled source exit wake gate changed owner',
    )
  }
  assert.deepEqual(gate.clock, end.clock, 'settled source exit wake gate missed due frame')
  assert.deepEqual(
    rejected.clock,
    proof.abort.clock,
    'settled source exit wake gate missed abort frame',
  )
  const completions = events.filter((event) => event.phase === 'leaf-completed' && sameWait(event))
  assert.equal(completions.length, 1, 'settled source exit wait lacks unique leaf completion')
  const [completed] = completions
  verifyCommandOrigin(start, completed)
  assert.equal(completed.source, 'script-runner-core', 'source exit wait completion source')
  assert.deepEqual(completed.clock, end.clock, 'source exit wait completion clock')
  assert(
    completed.order > end.order &&
      completed.order < gate.order &&
      events.every(
        (event) =>
          event.runId !== start.runId ||
          event.order <= end.order ||
          event.order >= exit.order ||
          event.phase !== 'command',
      ),
    'settled source exit wait continued without owning the world',
  )
  assert(
    exit.scene === proof.after.scene && exit.sceneVisit === proof.after.sceneVisit,
    'settled source exit wait cancelled in a different destination',
  )
  return { rejected, completed }
}

export function verifySourceExitWakeGate(start, end, exit, events, draws, actorEvents) {
  const proof = verifySourceExitAutoWait(start, end, exit, events, draws, actorEvents)
  const { rejected } = verifySourceExitGateCancellation(start, end, exit, events, proof)
  return { ...proof, rejected }
}
