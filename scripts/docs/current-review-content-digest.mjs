import { createHash } from 'node:crypto'
import { canonicalTerminalJson } from './terminal-json.mjs'

export function currentReviewContentDigest(row, publicationEventKind) {
  const content = structuredClone(row)
  const history = row.history ?? []
  const event = history.find((entry) => entry.kind === publicationEventKind)
  const withdrawal = row.claimCorrection ?? event?.priorClaimCorrection ?? null
  for (const field of [
    'afterSha256',
    'maintenanceDeltas',
    'currentIndependentAcceptance',
    'contentReviewStatus',
    'templateCompliance',
    'claimCorrection',
  ])
    delete content[field]
  content.history = history.filter((entry) => entry.kind !== publicationEventKind)
  return createHash('sha256').update(canonicalTerminalJson({ content, withdrawal })).digest('hex')
}
