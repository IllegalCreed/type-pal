// Fixed Markdown/JSON roots only; the older generic JSON reader is not widened.
import { readOrdinaryGitBlobSnapshot } from './git-document-snapshot.mjs'
import { rollforwardReviewContract } from './rollforward-review-plan.mjs'

const revisions = new Set([
  rollforwardReviewContract.mainRevision,
  rollforwardReviewContract.integrationRevision,
  rollforwardReviewContract.authorCandidate,
  rollforwardReviewContract.acceptedBase,
])
export function readRollforwardGitSource(root, pin) {
  if (
    !revisions.has(pin?.revision) ||
    typeof pin?.path !== 'string' ||
    !/^docs\/[^:\\\0\r\n]+\.(?:md|json)$/u.test(pin.path) ||
    pin.path.split('/').some((p) => !p || p === '.' || p === '..')
  )
    return undefined
  return readOrdinaryGitBlobSnapshot(root, pin, 32 * 1024 * 1024)
}
