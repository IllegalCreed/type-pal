import assert from 'node:assert/strict'
import { verifySettledTouchNudge } from './landing-nudge-paint.mjs'
import { checkPresentationEffects } from './presentation-contract.mjs'

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const leaf = (event) => event.occurrence?.command?.command

/** A settled auto timer can lose authority before its next leaf enters the real wake gate. */
export function verifySettledWaitGate(start, end, resumed, events, worldRenders, actorEvents) {
  const owner = start.occurrence?.self
  assert(
    start.engine === 'reforge' && owner && start.occurrence.timing === 'auto',
    'delayed wait continuation is not an owned automatic runner',
  )
  const first = worldRenders.find((draw) => draw.order > end.order)
  const gates = events.filter(
    (event) =>
      event.phase === 'gate-wait' &&
      event.runId === start.runId &&
      event.order > end.order &&
      event.order < first.order,
  )
  assert.equal(gates.length, 1, 'settled wait lacks its first-frame wake gate')
  const gate = gates[0]
  const settlements = events.filter(
    (event) =>
      ['gate-ready', 'gate-rejected'].includes(event.phase) && event.gateId === gate.gateId,
  )
  assert.equal(settlements.length, 1, 'settled wait gate lacks unique settlement')
  const ready = settlements[0]
  assert.equal(ready.phase, 'gate-ready', 'settled wait gate was cancelled')
  for (const event of [gate, ready]) {
    assert.equal(event.runId, start.runId, 'settled wait gate invocation changed')
    assert.deepEqual(event.occurrence, start.occurrence, 'settled wait gate command changed')
    assert.equal(event.activityId, start.activityId, 'settled wait gate activity changed')
    assert.equal(event.signalActivityId, start.activityId, 'settled wait gate signal changed')
    assert.equal(event.scene, start.scene, 'settled wait gate scene changed')
    assert.equal(event.sceneVisit, start.sceneVisit, 'settled wait gate visit changed')
  }
  assert(Number.isInteger(start.activityId), 'settled wait lacks an actual activity')
  assert.equal(gate.clock.frameId, end.clock.frameId, 'settled wait gate missed deadline frame')
  const completed = events.filter(
    (event) =>
      event.phase === 'leaf-completed' &&
      event.runId === start.runId &&
      event.occurrence?.id === start.occurrence.id,
  )
  assert.equal(completed.length, 1, 'settled wait lacks unique leaf completion')
  assert(
    completed[0].order > end.order && completed[0].order < gate.order,
    'wake gate did not follow actual wait completion',
  )
  const authorityCommands = events.filter(
    (event) =>
      event.phase === 'command' &&
      ['takeEntity', 'releaseEntity'].includes(leaf(event)?.kind) &&
      same(leaf(event).target, owner) &&
      event.order > end.order &&
      event.order < ready.order,
  )
  const after = worldRenders.find((draw) => draw.order > ready.order)
  assert.equal(resumed.phase, 'command', 'gated wait lacks next actual command')
  assert.equal(resumed.activityId, start.activityId, 'gated continuation activity changed')
  assert.deepEqual(resumed.occurrence.self, owner, 'gated continuation owner changed')
  assert.equal(resumed.occurrence.timing, 'auto', 'gated continuation channel changed')
  assert.equal(resumed.clock.frameId, ready.clock.frameId, 'continuation missed wake frame')
  assert(
    after && ready.order < resumed.order && resumed.order < after.order,
    'released continuation missed its first available draw',
  )
  if (!authorityCommands.length && actorEvents) {
    const touch = verifySettledTouchNudge({ gate, ready, events, worldRenders, actorEvents })
    return { gate, ready, completed: completed[0], after, touch }
  }
  assert.equal(authorityCommands.length, 2, 'settled wait gate lacks exact take/release callers')
  const [take, release] = authorityCommands
  assert.equal(leaf(take).kind, 'takeEntity', 'settled wait gate lacks actual take')
  assert.equal(leaf(release).kind, 'releaseEntity', 'settled wait gate lacks actual release')
  assert.equal(release.runId, take.runId, 'settled wait release caller changed')
  assert.notEqual(take.runId, start.runId, 'automatic runner took itself')
  assert(
    take.order < gate.order && release.order > gate.order,
    'settled wait gate is outside authored authority lifetime',
  )
  const changes = events.filter(
    (event) =>
      event.phase === 'authority-changed' &&
      event.actor === owner.entity &&
      event.order > take.order &&
      event.order < ready.order,
  )
  assert.equal(changes.length, 2, 'settled wait gate lacks exact authority mutations')
  const [taken, released] = changes
  assert.equal(taken.source, 'motion-runtime-coordinator', 'take lacks real authority source')
  assert.equal(released.source, taken.source, 'release authority source changed')
  assert.equal(taken.before, null, 'settled wait take replaced existing authority')
  assert.deepEqual(taken.after, { kind: 'script' }, 'settled wait take lacks script authority')
  assert.deepEqual(released.before, taken.after, 'settled wait release authority differs')
  assert.equal(released.after, null, 'settled wait release retained authority')
  assert.equal(taken.epochAfter, taken.epochBefore + 1, 'take epoch did not advance')
  assert.equal(released.epochBefore, taken.epochAfter, 'held authority epoch changed')
  assert.equal(released.epochAfter, taken.epochAfter + 1, 'release epoch did not advance')
  assert(
    taken.order < gate.order && release.order < released.order,
    'settled wait authority mutation is outside its caller',
  )
  const activation = (event) =>
    event.lifecycle?.activations.find(
      (entry) => entry.entity === owner.entity && entry.activityId === start.activityId,
    )
  const initial = activation(gate)
  assert(
    initial &&
      !initial.aborted &&
      gate.lifecycle.scene === owner.scene &&
      initial.sceneSession === gate.lifecycle.sceneSession,
    'settled wait gate lacks live scene activation',
  )
  for (const event of events.filter(
    (event) => event.order >= gate.order && event.order < released.order,
  )) {
    assert.equal(event.scene, start.scene, 'held wait crossed scene')
    assert.equal(event.sceneVisit, start.sceneVisit, 'held wait crossed visit')
    assert.deepEqual(activation(event), initial, 'held wait lost activation ownership')
    assert.deepEqual(
      event.lifecycle.authority[owner.entity],
      taken.after,
      'held wait lost authority before release',
    )
    assert.equal(
      event.lifecycle.epochs[owner.entity],
      taken.epochAfter,
      'held wait authority epoch changed before release',
    )
  }
  assert.deepEqual(activation(ready), initial, 'released wait activation changed')
  assert.equal(
    ready.lifecycle.authority[owner.entity],
    undefined,
    'wake gate resumed before actual release',
  )
  assert.equal(
    ready.lifecycle.epochs[owner.entity],
    released.epochAfter,
    'wake gate release epoch differs',
  )
  assert.equal(ready.clock.frameId, released.clock.frameId, 'wake gate missed first release frame')
  assert.equal(
    after,
    worldRenders.find((draw) => draw.order > released.order),
    'authority release missed its first available draw',
  )
  return { gate, ready, take, release, taken, released, completed: completed[0], after }
}

export function verifyFadePaintGate(start, end, firstDraw, resumed, events) {
  assert.equal(leaf(start).dir, 'out', 'only a fade-out has a curtain paint gate')
  assert.equal(start.ms, 0, 'fade added gameplay waiting after its actual duration')
  const owned = events.filter(
    (event) => event.runId === start.runId && event.occurrence?.id === start.occurrence.id,
  )
  const phases = ['command', 'presentation-start', 'presentation-end', 'leaf-completed']
  const [command, begin, settlement, completion] = phases.map((phase) => {
    const matches = owned.filter((event) => event.phase === phase)
    assert.equal(matches.length, 1, `fade paint gate lacks a unique actual ${phase}`)
    return matches[0]
  })
  for (const event of owned) {
    assert(
      event.scene === start.scene &&
        event.sceneVisit === start.sceneVisit &&
        event.activityId === start.activityId &&
        same(event.occurrence, start.occurrence),
      'fade paint gate borrowed another owner, command or scene visit',
    )
  }
  assert(
    command.order < begin.order &&
      settlement.order < start.order &&
      end.order < completion.order &&
      completion.order < resumed.order &&
      same(command.clock, begin.clock) &&
      same(settlement.clock, start.clock) &&
      same(end.clock, completion.clock),
    'fade paint gate lost its actual effect/continuation order or clock',
  )
  assert.equal(begin.presentation.start, begin.clock.now, 'fade start lost its actual clock')
  const due = events.find(
    (event) =>
      event.phase === 'clock' &&
      event.order > begin.order &&
      !event.frozen &&
      event.now >= begin.presentation.start + leaf(command).ms,
  )
  assert(
    due && due.order < settlement.order && same(due.clock, settlement.clock),
    'fade did not settle on its first due gameplay frame',
  )
  const proof = checkPresentationEffects({ causes: [...owned, resumed] })
  assert.equal(
    proof.status,
    'proved',
    `fade paint gate lacks its actual effect: ${proof.witness?.rule}`,
  )
  assert(
    firstDraw &&
      firstDraw.order < end.order &&
      firstDraw.scene === start.scene &&
      firstDraw.sceneVisit === start.sceneVisit &&
      same(firstDraw.causalFrame, start.clock) &&
      end.clock.frameId === start.clock.frameId + 1,
    'fade continued without the first native curtain paint',
  )
  return { command: command.order, effect: begin.effectId, paint: firstDraw.order }
}
