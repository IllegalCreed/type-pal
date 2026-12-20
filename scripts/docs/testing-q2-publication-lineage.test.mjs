import assert from 'node:assert/strict'
import { test } from 'node:test'
import { documentLocationAdmission } from './document-location-admission.mjs'
import { fixedPublicationTree } from './testing-publication.test-support.mjs'
import { loadTestingQ2PublicationLineage } from './testing-q2-publication-lineage.mjs'

// The state consumed by menu isolation includes the accepted display bindings.
const afterDisplay = '10378100a33013d8c2030ca266e125b913e9c6a7'
const beforeCoverage = '45e199287d99ed0e2e4ed3f0bb8dd716f6d9d335'
const reforgeMain = 'packages/reforge/src/main.ts'
const rewards = 'packages/content/src/rewards.ts'
const battleEvidence = 'docs/testing/domains/cross-phase/battle-foundation/evidence.json'

function replay(admission, readBeforeVersionRebinding = fixedPublicationTree(afterDisplay).read) {
  return loadTestingQ2PublicationLineage({
    admission,
    precedingRevision: admission.testingPartyPoseSourceRevision,
    readCurrent: fixedPublicationTree(afterDisplay).read,
    readBeforeVersionRebinding,
    loadTree: fixedPublicationTree,
  })
}

test('the admitted Q2 chain restores changed shared sources and battle evidence to the actual predecessor', () => {
  const live = fixedPublicationTree(afterDisplay).read
  const previous = fixedPublicationTree(beforeCoverage).read
  const lineage = replay(documentLocationAdmission)
  for (const path of [reforgeMain, rewards]) {
    assert(!live(path).equals(previous(path)), path)
    assert.deepEqual(lineage.read(path), previous(path), path)
  }
  const published = live(battleEvidence)
  assert(!published.equals(previous(battleEvidence)))
  assert.deepEqual(lineage.restore(battleEvidence, published), previous(battleEvidence))
})

test('display evidence must still check its caller before content-version rebinding', () => {
  const live = fixedPublicationTree(afterDisplay).read
  const changed = (path) =>
    path === reforgeMain ? Buffer.concat([live(path), Buffer.from('\n')]) : live(path)
  const lineage = replay(documentLocationAdmission, changed)
  assert.throws(
    () => lineage.restore(battleEvidence, live(battleEvidence)),
    /sourceRef hash mismatch packages\/reforge\/src\/main\.ts/,
  )
})

test('display cannot skip the immediately preceding palace publication', () => {
  const admission = { ...documentLocationAdmission, testingQ2PalaceSourceRevision: undefined }
  assert.throws(() => replay(admission), /testingQ2DisplaySourceRevision/u)
})
