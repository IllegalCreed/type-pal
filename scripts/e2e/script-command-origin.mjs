import assert from 'node:assert/strict'

// A single script command may emit several observations. Match the recording
// identity here; each consumer checks its own ordering and clock boundaries.
export function verifyCommandOrigin(source, event) {
  for (const field of ['runId', 'runnerId', 'activityId', 'scene', 'sceneVisit']) {
    assert.equal(event[field], source[field], `${event.phase} changed ${field}`)
  }
  assert.deepEqual(event.occurrence, source.occurrence, `${event.phase} changed occurrence`)
}
