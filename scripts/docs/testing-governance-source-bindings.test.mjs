import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { documentLocationAdmission } from './document-location-admission.mjs'
import { loadGovernanceSourceBindings } from './testing-governance-source-bindings.mjs'
import { readFixed } from './testing-publication.test-support.mjs'
import { testingCatalogPath } from './testing-published-source-bindings.mjs'

const admission = documentLocationAdmission.testingGovernanceBindings
const base = (path) => readFixed(admission.baseRevision, path)
const root = new URL('../../', import.meta.url)
const read = (path) => readFileSync(new URL(path, root))
const sceneTest = 'packages/reforge/src/active-scene.test.ts'

test('replays the seven published carriers and preserves the previous reader only for unchanged sources', () => {
  const replay = loadGovernanceSourceBindings(admission, base, read)
  const catalog = JSON.parse(read(testingCatalogPath))
  const previous = JSON.parse(base(testingCatalogPath))
  assert.deepEqual(
    replay.restore(testingCatalogPath, read(testingCatalogPath)),
    base(testingCatalogPath),
  )
  for (const id of ['runtime-active-scene', 'legacy-flat-audit', 'q2-battle-foundation']) {
    const entry = catalog.entries.find((row) => row.id === id)
    for (const carrier of [entry.canonical, entry.evidence]) {
      const path = `docs/testing/${carrier}`
      assert.deepEqual(replay.restore(path, read(path)), base(path))
    }
  }
  const scene = catalog.entries.find((row) => row.id === 'runtime-active-scene')
  const main = 'packages/reforge/src/main.ts'
  assert.deepEqual(
    replay.publishedEntry(scene, main),
    previous.entries.find((row) => row.id === scene.id),
  )
  assert.equal(replay.publishedEntry(scene, sceneTest), scene)
  const altered = { ...scene, title: 'different subject' }
  assert.equal(replay.publishedEntry(altered, main), altered)
  replay.assertUnchanged()
})

test('rejects stale claim coordinates even if the test source reference itself has been refreshed', () => {
  const replay = loadGovernanceSourceBindings(admission, base, read)
  const path = 'docs/testing/domains/runtime/scene/active-scene/evidence.json'
  const current = JSON.parse(read(path))
  const claim = current.claims.find((row) => row.id === 'runtime-active-scene-source-contract')
  const index = claim.evidence.indexOf(`${sceneTest}:54-79`)
  assert.notEqual(index, -1)
  claim.evidence[index] = `${sceneTest}:53-77`
  assert.throws(
    () => replay.restore(path, Buffer.from(JSON.stringify(current))),
    /evidence changed outside/,
  )
})

test('rejects a source that changes after admission even outside the cited range', () => {
  let bytes = read(sceneTest)
  const replay = loadGovernanceSourceBindings(admission, base, (path) =>
    path === sceneTest ? bytes : read(path),
  )
  bytes = Buffer.concat([bytes, Buffer.from('\n')])
  assert.throws(() => replay.assertUnchanged(), /source changed during read/)
})
