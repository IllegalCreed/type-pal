import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { documentLocationAdmission } from './document-location-admission.mjs'
import { loadTestingQ2PublicationLineage } from './testing-q2-publication-lineage.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
// The state consumed by menu isolation includes the accepted display bindings.
const afterDisplay = '10378100a33013d8c2030ca266e125b913e9c6a7'
const beforeCoverage = '45e199287d99ed0e2e4ed3f0bb8dd716f6d9d335'
const reforgeMain = 'packages/reforge/src/main.ts'
const rewards = 'packages/content/src/rewards.ts'
const battleEvidence = 'docs/testing/domains/cross-phase/battle-foundation/evidence.json'

function fixedReader() {
  const cache = new Map()
  return (revision) => (path) => {
    const key = `${revision}:${path}`
    if (!cache.has(key)) {
      cache.set(
        key,
        execFileSync('git', ['show', key], {
          cwd: root,
          maxBuffer: 16 * 1024 * 1024,
          stdio: ['ignore', 'pipe', 'pipe'],
        }),
      )
    }
    return Buffer.from(cache.get(key))
  }
}

test('the admitted Q2 chain restores shared sources and battle evidence to the actual predecessor', () => {
  const read = fixedReader()
  const live = read(afterDisplay)
  const previous = read(beforeCoverage)
  const lineage = loadTestingQ2PublicationLineage({
    admission: documentLocationAdmission,
    precedingRevision: documentLocationAdmission.testingPartyPoseSourceRevision,
    readCurrent: live,
    readBeforeVersionRebinding: live,
    loadTree: (revision) => ({ read: read(revision) }),
  })
  assert.deepEqual(lineage.read(reforgeMain), previous(reforgeMain))
  assert.deepEqual(lineage.read(rewards), previous(rewards))
  assert.deepEqual(lineage.restore(battleEvidence, live(battleEvidence)), previous(battleEvidence))
})

test('a source stage cannot skip its immediate predecessor', () => {
  const admission = { ...documentLocationAdmission, testingQ2PalaceSourceRevision: undefined }
  const read = fixedReader()
  const live = read(afterDisplay)
  assert.throws(
    () =>
      loadTestingQ2PublicationLineage({
        admission,
        precedingRevision: documentLocationAdmission.testingPartyPoseSourceRevision,
        readCurrent: live,
        readBeforeVersionRebinding: live,
        loadTree: (revision) => ({ read: read(revision) }),
      }),
    /testingQ2DisplaySourceRevision/u,
  )
})
