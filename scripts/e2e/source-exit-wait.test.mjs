import assert from 'node:assert/strict'
import test from 'node:test'
import { verifySourceExitGateCancellation } from './source-exit-wait.mjs'

// 004, kitchen exit: e25's wait completes and its gate is rejected
// in s001. The run-ended event already sees the hall in s003.
function kitchenExit() {
  const owner = {
    scene: 's001',
    sceneVisit: 1,
    runId: 64,
    runnerId: 65,
    activityId: 63,
    occurrence: {
      id: 2020,
      path: ['initial', 0, 'body', 1],
      timing: 'auto',
      scope: 'flow',
      command: { kind: 'leaf', command: { kind: 'wait', ms: 100 } },
      self: { scene: 's001', entity: 'e25' },
    },
  }
  const start = {
    ...owner,
    order: 1400,
    clock: { frameId: 6098 },
    phase: 'wait-start',
    waitId: 892,
  }
  const due = { frameId: 6105 }
  const end = {
    ...owner,
    order: 1435,
    clock: due,
    phase: 'wait-end',
    waitId: 892,
    reason: 'deadline',
  }
  const completed = {
    ...structuredClone(owner),
    order: 1437,
    clock: { ...due },
    phase: 'leaf-completed',
    source: 'script-runner-core',
  }
  const gate = {
    ...owner,
    order: 1440,
    clock: due,
    phase: 'gate-wait',
    gateId: 893,
    signalActivityId: 63,
  }
  const clock = { frameId: 6151 }
  const abort = { order: 1675, clock, phase: 'auto-aborted', activationId: 63, aborted: true }
  const rejected = { ...gate, order: 1676, clock, phase: 'gate-rejected', aborted: true }
  const arrival = { scene: 's003', sceneVisit: 3 }
  const exit = { ...owner, ...arrival, order: 1815, clock, phase: 'run-ended', aborted: true }
  const events = [start, end, completed, gate, abort, rejected, exit]
  const proof = { gate, finish: { order: 1666 }, abort, after: { ...arrival, order: 1819 } }
  return {
    completed,
    rejected,
    verify: () => verifySourceExitGateCancellation(start, end, exit, events, proof),
  }
}

test('the wait completes in the departing scene even when run-ended observes the hall', () => {
  const { verify, completed, rejected } = kitchenExit()
  const result = verify()
  assert.equal(result.completed, completed)
  assert.equal(result.rejected, rejected)
})

for (const [key, value, reason] of [
  ['runnerId', 66, /leaf-completed changed runnerId/],
  ['sceneVisit', 3, /leaf-completed changed sceneVisit/],
  ['source', 'draw', /source exit wait completion source/],
  ['clock', { frameId: 6106 }, /source exit wait completion clock/],
]) {
  test(`the kitchen gate cannot borrow a wait completion with a different ${key}`, () => {
    const { completed, verify } = kitchenExit()
    completed[key] = value
    assert.throws(verify, reason)
  })
}
