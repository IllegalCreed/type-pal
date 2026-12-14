import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { documentLocationAdmission } from './document-location-admission.mjs'
import {
  testingBattleSessionCasualtyDialogueBase,
  testingBattleSessionSourcePath,
  testingProjectVictoryPublicationBase,
  testingProjectVictoryVersionPath,
} from './testing-battle-publication.mjs'
import {
  loadTestingBattlePublicationBase,
  loadTestingBattleSourceLineage,
} from './testing-battle-source-lineage.mjs'
import { loadTestingContentVersionRebinding } from './testing-content-version-rebinding.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const afterDisplay = '10378100a33013d8c2030ca266e125b913e9c6a7'

function publicationFixture(admission = documentLocationAdmission) {
  const cache = new Map()
  const loadTree = (revision) => ({
    read(path) {
      const object = `${revision}:${path}`
      if (!cache.has(object)) {
        cache.set(
          object,
          execFileSync('git', ['show', object], {
            cwd: root,
            maxBuffer: 16 * 1024 * 1024,
            stdio: ['ignore', 'pipe', 'pipe'],
          }),
        )
      }
      return Buffer.from(cache.get(object))
    },
  })
  const live = loadTree(afterDisplay).read
  const versionAdmission = admission.testingContentVersionRebinding
  const version = loadTestingContentVersionRebinding({
    admission: versionAdmission,
    readCurrent: live,
    readPredecessor: loadTree(versionAdmission.publicationBaseRevision).read,
    readAcceptedSource: loadTree(versionAdmission.baseRevision).read,
  })
  const readCurrent = (path) => version.restore(path, version.readPredecessorSource(path))
  const publication = loadTestingBattlePublicationBase(
    admission.testingCatalogBattlePublicationBaseRevision,
    loadTree(admission.testingAcquisitionSourceBaseRevision),
    loadTree,
  )
  const build = () =>
    loadTestingBattleSourceLineage({
      admission,
      publication,
      readCurrent,
      readBeforeVersionRebinding: live,
      loadTree,
    })
  return { build, live, loadTree, readCurrent }
}

test('the early battle chain reconstructs admitted execution bodies and the two acquisition source exceptions', () => {
  const fixture = publicationFixture()
  const lineage = fixture.build()
  const beforeDefeat = fixture.loadTree(testingBattleSessionCasualtyDialogueBase)
  for (const path of [
    'docs/testing/domains/runtime/battle/battle-host/evidence.json',
    'docs/testing/domains/runtime/world/world-runtime/evidence.json',
  ]) {
    const original = beforeDefeat.read(path)
    assert(!fixture.live(path).equals(original))
    assert(lineage.restore(path, fixture.readCurrent(path)).equals(original), path)
  }

  for (const [path, revision] of [
    [
      testingBattleSessionSourcePath,
      documentLocationAdmission.testingCatalogBattlePublicationBaseRevision,
    ],
    [testingProjectVictoryVersionPath, testingProjectVictoryPublicationBase],
  ]) {
    const original = fixture.loadTree(revision).read(path)
    assert(!fixture.live(path).equals(original))
    assert(lineage.readAcquisitionSource(path).equals(original), path)
  }
})

test('battle replay rejects a different fixed encounter revision and a skipped observation stage', () => {
  const wrongHandoff = publicationFixture({
    ...documentLocationAdmission,
    testingBattleHandoffSourceRevision:
      documentLocationAdmission.testingBattleVictorySourceRevision,
  })
  assert.throws(
    wrongHandoff.build,
    /hostile handoff source bridge requires the fixed Q2 successor/u,
  )
  const missingObservation = publicationFixture({
    ...documentLocationAdmission,
    testingBattleEnemyColorSourceRevision: undefined,
  })
  assert.throws(
    missingObservation.build,
    /summon playback source bridge requires the fixed preceding observation revision/u,
  )
})
