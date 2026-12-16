import assert from 'node:assert/strict'
import test from 'node:test'
import { indexWaitReceipts, verifyOpeningWaitReceipt } from './script-wait-receipt.mjs'

// Synthetic receipt for a timer that becomes due just before its binding is
// replaced. The timer finishes, but the runner loses its next wake gate.
function receipt() {
  const self = { scene: 's004', entity: 'e88' }
  const author = (behavior) => ({
    kind: 'entity-behavior',
    ...self,
    channel: 'auto',
    behavior,
    sceneSession: 's004:2',
  })
  const before = { runId: 2, runnerId: 3, activityId: 1 }
  const wait = {
    ...before,
    occurrence: {
      id: 3,
      self,
      timing: 'auto',
      command: { kind: 'leaf', command: { kind: 'wait', ms: 100 } },
    },
  }
  const gate = { ...wait, signalActivityId: 1, gateId: 5 }
  const selection = {
    runId: 5,
    runnerId: 6,
    activityId: 4,
    occurrence: {
      id: 20,
      timing: 'interactive',
      self: { scene: 's004', entity: 'e87' },
      command: {
        kind: 'leaf',
        command: {
          kind: 'selectEntityBehavior',
          target: self,
          channel: 'auto',
          selection: { kind: 'use', value: 'after' },
        },
      },
    },
  }
  const event = (order, phase, fields = {}) =>
    structuredClone({
      engine: 'reforge',
      scene: self.scene,
      sceneVisit: 4,
      clock: order < 4 ? { frameId: 1, now: 20 } : { frameId: 2, now: 120 },
      order,
      phase,
      ...fields,
    })
  const start = event(2, 'wait-start', { ...wait, waitId: 4, now: 20, ms: 100, deadline: 120 })
  const activation = { entity: self.entity, sceneSession: 's004:2', error: null }
  const events = [
    event(1, 'run-started', { ...before, self, timing: 'auto', author: author('before') }),
    start,
    event(4, 'clock', { now: 120, frozen: false }),
    event(5, 'wait-end', { ...wait, waitId: 4, now: 120, reason: 'deadline' }),
    event(6, 'leaf-completed', { ...wait, source: 'script-runner-core' }),
    event(7, 'gate-wait', gate),
    event(8, 'command', selection),
    event(9, 'auto-aborted', { ...activation, activationId: 1, aborted: true }),
    event(10, 'gate-rejected', { ...gate, aborted: true }),
    event(11, 'auto-started', { ...activation, activationId: 7, aborted: false }),
    event(12, 'run-started', {
      runId: 8,
      runnerId: 9,
      activityId: 7,
      self,
      timing: 'auto',
      author: author('after'),
    }),
    event(14, 'leaf-completed', { ...selection, source: 'script-runner-core' }),
    event(15, 'run-ended', { ...wait, aborted: true, resolved: false }),
  ]
  const draws = [event(3, 'world-render'), event(16, 'world-render')]
  return { start, events, draws }
}

function verify({ start, events, draws }) {
  const waitIndex = indexWaitReceipts(events, draws)
  return verifyOpeningWaitReceipt(start, events, draws, undefined, undefined, { waitIndex })
}

test('same-scene replacement may start the successor before the selecting script returns', () => {
  const result = verify(receipt())
  assert.equal(result.resumed.phase, 'run-ended')
  assert.deepEqual(result.replacement, {
    replacement: 8,
    completed: 14,
    aborted: 9,
    rejected: 10,
    successor: 12,
  })
})

test('cancellation needs the original timer, completed wait and rejected wake', async (t) => {
  for (const [phase, field, value, expected] of [
    ['auto-aborted', 'activationId', 4, /unique activation cancellation/],
    ['gate-rejected', 'gateId', 11, /unique wake gate rejection/],
    ['gate-wait', 'runnerId', 6, /gate-wait changed runnerId/],
    ['wait-end', 'activityId', 4, /wait-end changed activityId/],
    ['run-ended', 'sceneVisit', 5, /run-ended changed sceneVisit/],
    ['run-ended', 'resolved', true, /cancelled run resolved/],
  ])
    await t.test(`${phase} ${field}`, () => {
      const input = receipt()
      input.events.find((row) => row.phase === phase)[field] = value
      assert.throws(() => verify(input), expected)
    })
  await t.test('missing completed wait', () => {
    const input = receipt()
    input.events.splice(
      input.events.findIndex((row) => row.phase === 'leaf-completed'),
      1,
    )
    assert.throws(() => verify(input), /unique wait completion/)
  })
  await t.test('another command issued by the cancelled runner', () => {
    const input = receipt()
    input.events.push({ ...input.events.find((e) => e.phase === 'command'), runId: 2, order: 17 })
    assert.throws(() => verify(input), /executed after settlement/)
  })
})

test('the replacement must install the selected binding for the same entity', async (t) => {
  for (const [label, mutate, expected] of [
    [
      'selection incomplete',
      (events) =>
        events.splice(
          events.findLastIndex((e) => e.phase === 'leaf-completed'),
          1,
        ),
      /unique replacement completion/,
    ],
    [
      'wrong actor',
      (events) => {
        events.find((e) => e.phase === 'command').occurrence.command.command.target.entity = 'e87'
      },
      /automatic exit wait lacks its same-frame source fade/,
    ],
    [
      'stale behavior',
      (events) => {
        events.findLast((e) => e.phase === 'run-started').author.behavior = 'before'
      },
      /unique successor automatic run/,
    ],
    [
      'substituted writer',
      (events) => {
        events.findLast((e) => e.phase === 'leaf-completed').runnerId = 3
      },
      /leaf-completed changed runnerId/,
    ],
    [
      'cancelled run reused',
      (events) => {
        events.findLast((e) => e.phase === 'run-started').runId = 2
      },
      /unique original run/,
    ],
    [
      'unrelated activation',
      (events) => {
        events.find((e) => e.phase === 'auto-started').entity = 'e87'
      },
      /successor activation targets/,
    ],
  ])
    await t.test(label, () => {
      const input = receipt()
      mutate(input.events)
      assert.throws(() => verify(input), expected)
    })
})
