import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { verifyCommandOrigin } from './script-command-origin.mjs'

const leaf = (event) => event.occurrence?.command?.command
const identified = (value) => Number.isSafeInteger(value) && value > 0

function one(matches, label) {
  assert.equal(matches.length, 1, `replaced wait lacks unique ${label}`)
  return matches[0]
}

function commandCompletion(events, start, label) {
  const completed = one(
    events.filter(
      (event) =>
        event.phase === 'leaf-completed' &&
        event.runId === start.runId &&
        event.occurrence?.id === start.occurrence.id,
    ),
    label,
  )
  assert.equal(completed.source, 'script-runner-core', `${label} lacks its caller`)
  verifyCommandOrigin(start, completed)
  return completed
}

function originalBinding(events, start, owner) {
  const original = one(
    events.filter((event) => event.phase === 'run-started' && event.runId === start.runId),
    'original run',
  )
  assert.equal(original.runnerId, start.runnerId, 'original runner changed')
  assert(original.order < start.order, 'automatic run started after its timer')
  assert.equal(original.timing, 'auto', 'replacement original is not automatic')
  assert.deepEqual(original.self, owner, 'replacement original owner differs')
  assert.equal(original.activityId, start.activityId, 'replacement original activity differs')
  assert.equal(original.author?.kind, 'entity-behavior', 'replacement lacks original author')
  assert.equal(original.author.channel, 'auto')
  assert.equal(original.author.scene, owner.scene)
  assert.equal(original.author.entity, owner.entity)
  assert.equal(typeof original.author.behavior, 'string')
  assert.equal(typeof original.author.sceneSession, 'string')
  return original
}

function verifySelection(events, original, end, ended, draw) {
  const replacements = events.filter(
    (event) =>
      event.phase === 'command' &&
      event.order > end.order &&
      event.order < ended.order &&
      leaf(event)?.kind === 'selectEntityBehavior' &&
      leaf(event).channel === 'auto' &&
      same(leaf(event).target, original.self),
  )
  const replacement = one(replacements, 'binding replacement')
  assert.notEqual(replacement.runId, original.runId, 'automatic runner replaced itself')
  assert(
    identified(replacement.runId) &&
      identified(replacement.runnerId) &&
      identified(replacement.activityId),
    'replacement lacks a writer',
  )
  const selection = leaf(replacement).selection
  assert.equal(selection?.kind, 'use', 'unclassified automatic replacement')
  assert(
    typeof selection.value === 'string' && selection.value.length > 0,
    'missing successor behavior',
  )
  assert.notEqual(selection.value, original.author.behavior, 'automatic binding did not change')
  const completed = commandCompletion(events, replacement, 'replacement completion')
  assert(completed.order > replacement.order && completed.order < draw.order)
  const aborted = one(
    events.filter(
      (event) => event.phase === 'auto-aborted' && event.activationId === original.activityId,
    ),
    'activation cancellation',
  )
  assert.equal(aborted.entity, original.self.entity, 'cancelled another entity')
  assert.equal(aborted.sceneSession, original.author.sceneSession, 'cancelled another session')
  assert.equal(aborted.aborted, true)
  assert.equal(aborted.error, null, 'automatic replacement concealed an execution error')
  assert(aborted.order > replacement.order && aborted.order < ended.order)
  return { replacement, completed, selection, aborted }
}

function cancelledWake(events, start, end, ended, aborted) {
  const gate = one(
    events.filter(
      (event) =>
        event.phase === 'gate-wait' &&
        event.runId === start.runId &&
        event.order > end.order &&
        event.order < aborted.order,
    ),
    'settled wake gate',
  )
  assert(identified(gate.gateId), 'cancelled wake gate lacks identity')
  // ScriptRunnerCore returns from the wait before entering the next gate.
  // Reaching the timer deadline alone does not establish that control returned.
  const finished = commandCompletion(events, start, 'wait completion')
  assert(
    finished.order > end.order && finished.order < gate.order,
    'cancelled gate did not follow wait completion',
  )
  const rejected = one(
    events.filter(
      (event) =>
        ['gate-ready', 'gate-rejected'].includes(event.phase) && event.gateId === gate.gateId,
    ),
    'wake gate rejection',
  )
  assert.equal(rejected.phase, 'gate-rejected', 'cancelled automatic wake gate resumed')
  for (const event of [gate, rejected]) {
    verifyCommandOrigin(start, event)
    assert.equal(event.signalActivityId, start.activityId, 'cancelled gate signal changed')
  }
  assert(rejected.order > aborted.order && rejected.order < ended.order)
  assert.equal(rejected.aborted, true)
  return { gate, rejected, finished }
}

function successorBinding(events, original, change, draw) {
  const { selection, aborted, completed } = change
  const owner = original.self
  const successor = one(
    events.filter(
      (event) =>
        event.phase === 'run-started' &&
        event.timing === 'auto' &&
        same(event.self, owner) &&
        event.author?.behavior === selection.value &&
        event.order > aborted.order &&
        event.order < draw.order,
    ),
    'successor automatic run',
  )
  assert(
    identified(successor.activityId) &&
      identified(successor.runnerId) &&
      identified(successor.runId),
    'successor lacks actual activity',
  )
  assert.notEqual(
    successor.activityId,
    original.activityId,
    'replacement reused cancelled activity',
  )
  assert.equal(successor.author.kind, 'entity-behavior')
  assert.equal(successor.author.channel, 'auto')
  assert.equal(successor.author.scene, owner.scene)
  assert.equal(successor.author.entity, owner.entity)
  assert.equal(successor.author.sceneSession, original.author.sceneSession)

  // restartAutoRunner aborts the old signal and installs the new one before
  // the script that selected the behavior returns to its caller.
  const activation = one(
    events.filter(
      (event) => event.phase === 'auto-started' && event.activationId === successor.activityId,
    ),
    'successor activation',
  )
  assert.equal(activation.entity, owner.entity, 'successor activation targets another entity')
  assert.equal(
    activation.sceneSession,
    original.author.sceneSession,
    'successor activation session changed',
  )
  assert(
    aborted.order < activation.order &&
      activation.order < successor.order &&
      activation.order < completed.order,
    'successor activation outside restart',
  )
  return { activation, successor }
}

/** A real binding replacement can retire a timer after settlement, without leaving
 * the scene. This certifies the cancelled activation, never an extra resumed leaf. */
export function verifyReplacedAutomaticWait(start, end, ended, draw, events) {
  const owner = start.occurrence?.self
  assert(owner && owner.scene === start.scene, 'replacement lacks a local automatic owner')
  assert(
    identified(start.runId) && identified(start.runnerId) && identified(start.activityId),
    'replacement lacks owned activity',
  )
  const original = originalBinding(events, start, owner)
  const change = verifySelection(events, original, end, ended, draw)
  const { replacement, completed, aborted } = change
  const { gate, rejected, finished } = cancelledWake(events, start, end, ended, aborted)
  const { activation, successor } = successorBinding(events, original, change, draw)
  verifyCommandOrigin(start, end)
  verifyCommandOrigin(start, ended)
  assert.equal(ended.resolved, false, 'cancelled run resolved')
  for (const event of [
    start,
    original,
    end,
    finished,
    gate,
    replacement,
    aborted,
    rejected,
    activation,
    successor,
    ended,
    completed,
  ]) {
    assert.equal(event.engine, 'reforge', `${event.phase} engine changed`)
    assert.equal(event.scene, start.scene, `${event.phase} scene changed`)
    assert.equal(event.sceneVisit, start.sceneVisit, `${event.phase} visit changed`)
    if (event !== start && event !== original)
      assert.equal(event.clock?.frameId, end.clock.frameId, `${event.phase} missed settled frame`)
  }
  assert(
    !events.some(
      (event) =>
        event.runId === start.runId &&
        event.order > end.order &&
        ['command', 'stage-settled', 'gate-ready'].includes(event.phase),
    ),
    'cancelled automatic runner executed after settlement',
  )
  return {
    replacement: replacement.order,
    completed: completed.order,
    aborted: aborted.order,
    rejected: rejected.order,
    successor: successor.order,
  }
}
