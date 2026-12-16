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

export function commandCompletion(events, start, label) {
  const matches = events.filter(
    (event) =>
      event.phase === 'leaf-completed' &&
      event.runId === start.runId &&
      event.occurrence?.id === start.occurrence.id,
  )
  assert.equal(matches.length, 1, `lacks unique ${label}`)
  const [completed] = matches
  assert.equal(completed.source, 'script-runner-core', `${label} lacks its caller`)
  verifyCommandOrigin(start, completed)
  return completed
}
