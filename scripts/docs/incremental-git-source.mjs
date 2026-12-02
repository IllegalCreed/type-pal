import assert from 'node:assert/strict'
import { readPinnedGitDocuments } from './git-document-batch.mjs'
import { readGitDocumentSnapshot, readOrdinaryGitBlobSnapshot } from './git-document-snapshot.mjs'
import { incrementalReviewAdmission } from './incremental-review-admission.mjs'

/** Batch only the protected caller's closed fixed-main pool; unknown paths keep the old reader. */
export function createIncrementalGitSourceReader(root, getSourcePins) {
  assert.equal(typeof getSourcePins, 'function', 'protected source-pool provider required')
  let batch
  return (pin) => {
    if (pin?.revision !== incrementalReviewAdmission.sourceRevision || typeof pin.path !== 'string')
      return readIncrementalGitSource(root, pin)
    if (!batch) {
      const pins = getSourcePins()
      if (!pins) return readIncrementalGitSource(root, pin)
      assert(
        Array.isArray(pins) &&
          pins.length > 0 &&
          pins.length <= incrementalReviewAdmission.entryCount &&
          pins.every((source) => source?.revision === incrementalReviewAdmission.sourceRevision),
        'bounded fixed-main source pool required',
      )
      batch = readPinnedGitDocuments(root, pins)
    }
    return batch(pin) ?? readIncrementalGitSource(root, pin)
  }
}

/** Fixed-main Markdown companion; existing JSON readers keep their narrower contract. */
export function readIncrementalGitSource(root, pin) {
  if (pin?.revision !== incrementalReviewAdmission.sourceRevision || typeof pin.path !== 'string')
    return undefined
  if (pin.path.endsWith('.json')) return readGitDocumentSnapshot(root, pin)
  if (
    !/^docs\/[^:\\\0\r\n]+\.md$/u.test(pin.path) ||
    pin.path.split('/').some((part) => !part || part === '.' || part === '..')
  )
    return undefined
  return readOrdinaryGitBlobSnapshot(root, pin, 16 * 1024 * 1024)
}
