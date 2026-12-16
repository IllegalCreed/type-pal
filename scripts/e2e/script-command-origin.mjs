import assert from 'node:assert/strict'

// Run-start precedes the first command. Receipts within one command must
// also match its occurrence. Consumers check their own order and clocks.
export function verifyRunOrigin(source, event) {
  for (const field of ['runId', 'runnerId', 'activityId', 'scene', 'sceneVisit']) {
    assert.equal(event[field], source[field], `${event.phase} changed ${field}`)
  }
}

export function verifyCommandOrigin(source, event) {
  verifyRunOrigin(source, event)
  assert.deepEqual(event.occurrence, source.occurrence, `${event.phase} changed occurrence`)
}
