import assert from 'node:assert/strict'

const leaf = (event) => event.occurrence?.command?.command

/** Prove the old world was held by the same actual source fade until it was replaced. */
export function verifySourceExitAutoWait(start, boundary, exit, events, draws) {
  const owner = start.occurrence.self
  const inSource = (event) => event.scene === start.scene && event.sceneVisit === start.sceneVisit
  const begins = events.filter((event) => {
    const command = leaf(event)
    return (
      event.phase === 'presentation-start' &&
      event.order > boundary.order &&
      event.order < exit.order &&
      event.clock?.frameId === boundary.clock?.frameId &&
      inSource(event) &&
      command?.kind === 'loadScene' &&
      command.scene !== start.scene &&
      command.transition?.kind === 'source' &&
      command.transition.outMs > 0 &&
      event.presentation?.kind === 'fade' &&
      event.presentation.to === 1
    )
  })
  assert.equal(begins.length, 1, 'automatic exit wait lacks its same-frame source fade')
  const [begin] = begins
  const transition = leaf(begin)
  const sameCommand = (event) =>
    event.runId === begin.runId && event.occurrence?.id === begin.occurrence.id
  const sameEffect = (event) => sameCommand(event) && event.effectId === begin.effectId
  const command = events.find(
    (event) => event.phase === 'command' && sameCommand(event) && event.order < begin.order,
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
  assert.deepEqual(begin.clock, boundary.clock, 'automatic exit freeze missed the boundary clock')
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
  const firstFrame = outgoing[0].causalFrame.frameId
  assert(
    [begin.clock.frameId, begin.clock.frameId + 1].includes(firstFrame),
    'automatic exit fade missed its first world paint',
  )
  for (const [index, draw] of outgoing.entries()) {
    const overlay = overlays[index]
    assert(inSource(draw) && inSource(overlay), 'automatic exit fade borrowed another visit')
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
    after &&
      after.order > exit.order &&
      after.scene === transition.scene &&
      after.sceneVisit !== start.sceneVisit,
    'automatic exit wait lacked committed destination draw',
  )
  return { begin, finish, abort, after, frames: outgoing.length }
}

/** A timer can settle before the source fade owns the next leaf in the same frame. */
export function verifySourceExitWakeGate(start, end, exit, events, draws) {
  const proof = verifySourceExitAutoWait(start, end, exit, events, draws)
  const sameWait = (event) =>
    event.runId === start.runId && event.occurrence?.id === start.occurrence.id
  const gates = events.filter(
    (event) =>
      event.phase === 'gate-wait' &&
      sameWait(event) &&
      event.order > proof.begin.order &&
      event.order < proof.finish.order,
  )
  assert.equal(gates.length, 1, 'settled source exit wait lacks its wake gate')
  const [gate] = gates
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
  assert(
    completions[0].order > end.order &&
      completions[0].order < gate.order &&
      events.every(
        (event) =>
          event.runId !== start.runId ||
          event.order <= gate.order ||
          event.order >= exit.order ||
          event.phase !== 'command',
      ),
    'settled source exit wait continued without owning the world',
  )
  assert(
    exit.scene === proof.after.scene && exit.sceneVisit === proof.after.sceneVisit,
    'settled source exit wait cancelled in a different destination',
  )
  return { ...proof, gate, rejected }
}
