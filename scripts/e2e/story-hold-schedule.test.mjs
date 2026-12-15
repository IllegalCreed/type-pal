import assert from 'node:assert/strict'
import test from 'node:test'
import { verifyStoryWaits, verifyStoryWorkIO } from './story-presentation-intent.mjs'

// Project the causal records used by the reader. The independent full-page case
// also observes clocks, pause and restore around the exit from s004.
function cancelledWait() {
  const owner = {
    engine: 'reforge',
    runId: 310,
    activityId: 289,
    waitId: 5423,
    occurrence: {
      id: 13263,
      timing: 'auto',
      self: { scene: 's004', entity: 'e82' },
      command: { kind: 'leaf', command: { kind: 'wait', ms: 280 } },
    },
  }
  return [
    { ...owner, order: 1, phase: 'wait-start', ms: 280, now: 0, deadline: 280 },
    {
      engine: 'reforge',
      order: 2,
      phase: 'auto-aborted',
      activationId: 289,
      entity: 'e82',
      aborted: true,
      error: null,
    },
    { ...owner, order: 3, phase: 'wait-end', reason: 'abort' },
  ]
}

const waits = (causes) => verifyStoryWaits({ causes, worldRenders: [] })

test('one cancelled timer has exactly one settlement even if the recording continues', () => {
  const causes = cancelledWait()
  assert.deepEqual(
    waits(causes).map(({ reason, end }) => [reason, end]),
    [['cancelled', 3]],
  )
  assert.throws(() => waits([...causes, { ...causes[2], order: 4 }]), /duplicate settlement/)
})

test('an activation abort cannot settle another invocation with the same timer ID', () => {
  const [start, abort, end] = cancelledWait()
  assert.equal(waits([start])[0].reason, 'recording-prefix')
  assert.throws(() => waits([start, abort, { ...end, runId: 311 }]), /timer abort owner/)
})

test('work IO requires a real receipt ID on both ends, including a single operation', () => {
  const binding = { runId: 320, occurrence: { id: 10605 } }
  const start = { ...binding, phase: 'work-io-start', order: 4144 }
  const end = { ...binding, phase: 'work-io-end', order: 4145 }
  const tagged = [start, end].map((event) => ({ ...event, workId: 95 }))
  assert.deepEqual(verifyStoryWorkIO({ causes: tagged }), {
    completed: [{ workId: 95, start: 4144, end: 4145 }],
    pending: [],
  })
  assert.throws(() => verifyStoryWorkIO({ causes: [start, end] }), /work IO identity missing/)
})

test('a pair of work IDs cannot stand in for the command that issued the IO', () => {
  const binding = { runId: 320, occurrence: {}, workId: 95 }
  const causes = [
    { ...binding, phase: 'work-io-start', order: 4144 },
    { ...binding, phase: 'work-io-end', order: 4145 },
  ]
  assert.throws(() => verifyStoryWorkIO({ causes }), /originating command/)
})
