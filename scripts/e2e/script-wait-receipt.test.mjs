import assert from 'node:assert/strict'
import test from 'node:test'
import { indexWaitReceipts, verifyOpeningWaitReceipt } from './script-wait-receipt.mjs'

test('a deadline settlement cannot borrow the eligible frame number with a different gameplay time', () => {
  const identity = { engine: 'reforge', scene: 's001', sceneVisit: 1 }
  const owner = {
    ...identity,
    runId: 5,
    waitId: 1,
    occurrence: {
      id: 16,
      timing: 'interactive',
      self: null,
      command: { kind: 'leaf', command: { kind: 'wait', ms: 100 } },
    },
  }
  const clock = (frameId, now) => ({
    engine: 'reforge',
    frameId,
    now,
    realNow: now,
    frozen: false,
    stepping: false,
  })
  const start = {
    ...owner,
    phase: 'wait-start',
    order: 2,
    ms: 100,
    now: 500,
    deadline: 600,
    clock: clock(1, 500),
  }
  const end = {
    ...owner,
    phase: 'wait-end',
    order: 5,
    reason: 'deadline',
    now: 600,
    clock: clock(2, 600),
  }
  const events = [
    { ...identity, phase: 'clock', order: 1, now: 500, frozen: false, clock: clock(1, 500) },
    start,
    { ...identity, phase: 'clock', order: 4, now: 600, frozen: false, clock: clock(2, 600) },
    end,
    { ...identity, phase: 'command', order: 6, runId: 5, clock: clock(2, 600) },
  ]
  const draws = [
    { ...identity, order: 3, causalFrame: clock(1, 500) },
    { ...identity, order: 7, causalFrame: clock(2, 600) },
  ]
  const verify = (rows) =>
    verifyOpeningWaitReceipt(start, rows, draws, undefined, undefined, {
      waitIndex: indexWaitReceipts(rows, draws),
    })
  assert.equal(verify(events).after, draws[1])
  assert.throws(
    () => verify(events.with(3, { ...end, now: 500, clock: clock(2, 500) })),
    /settlement clock/,
  )
})
