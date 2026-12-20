import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { fixedPublicationTree } from './testing-publication.test-support.mjs'
import { assertTestingChestSourceBridge, testingChestSourcePath } from './testing-source-bridge.mjs'

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')

const revision = '8f6c0033d7351454608f9507067db9dd75dc9c90'
const fixed = { revision, readSource: fixedPublicationTree(revision).read }
const catalogPath = 'docs/testing/catalog.json'
const receipt = 'docs/tasks/evidence/PAL-SHARED-CHEST-1-source-applicability.md'
const pathsById = new Map([
  ['runtime-active-scene', 'scene/active-scene'],
  ['runtime-battle-host', 'battle/battle-host'],
  ['runtime-world-owners', 'world/world-runtime'],
])
const baseCatalog = fixed.readSource(catalogPath)
const oldSource = fixed.readSource(testingChestSourcePath)
const currentSource = Buffer.concat([oldSource, Buffer.from('\n// Unrelated source change.\n')])
const encode = (value) => Buffer.from(JSON.stringify(value))
const find = (catalog, id) => catalog.entries.find((entry) => entry.id === id)
const reader = (source) => (path) =>
  path === testingChestSourcePath
    ? source
    : path === receipt
      ? Buffer.from('# Receipt\n')
      : undefined
const rebound = (source) => {
  const catalog = JSON.parse(baseCatalog)
  for (const id of pathsById.keys()) {
    const entry = find(catalog, id)
    const refs = entry.sourceRefs.filter((reference) => reference.path === testingChestSourcePath)
    const previousSourceRefs = structuredClone(refs)
    for (const ref of refs) ref.sha256 = hash(source)
    entry.revision.history.push({
      date: '2026-11-07',
      action: 'source-binding',
      base: revision,
      previousSourceRefs,
      scope: 'Refresh the caller file digest only.',
      evidence: receipt,
    })
  }
  return catalog
}
function checkCatalog(catalog, source = currentSource) {
  assertTestingChestSourceBridge(catalogPath, baseCatalog, encode(catalog), reader(source), fixed)
}

test('the chest publication preserves stages, other source paths and old runtime facts', () => {
  const accepted = rebound(currentSource)
  checkCatalog(accepted)
  const catalogMutants = [
    [
      (value) => {
        find(value, 'e2e-010').status = 'rework'
      },
      /ID\/order outside admitted bridge/,
    ],
    [
      (value) => {
        find(value, 'runtime-active-scene').revision.minimumSaveVersion += 1
      },
      /unrelated native facts/,
    ],
    [
      (value) => {
        find(value, 'runtime-battle-host').publicCallers = ['a different caller']
      },
      /unrelated native facts/,
    ],
    [
      (value) => {
        find(value, 'runtime-world-owners').revision.history[0].action = 'rewrite'
      },
      /old history changed/,
    ],
    [
      (value) => {
        const entry = find(value, 'runtime-active-scene')
        entry.sourceRefs.find((ref) => ref.path.endsWith('world-camera.test.ts')).sha256 =
          '0'.repeat(64)
      },
      /outside admitted bridge/,
    ],
    [
      (value) => {
        find(value, 'runtime-battle-host').sourceRefs[0].lines = '1242-1260'
      },
      /retain the caller range/,
    ],
    [
      (value) => {
        find(value, 'runtime-world-owners').revision.history.at(-1).base = '0'.repeat(40)
      },
      /source bridge history must name the fixed base/,
    ],
  ]
  for (const [mutate, diagnostic] of catalogMutants) {
    const changed = structuredClone(accepted)
    mutate(changed)
    assert.throws(() => checkCatalog(changed), diagnostic)
  }
})

test('an active scene with two caller ranges must rebind both even with a matching partial history', () => {
  const partial = rebound(currentSource)
  const scene = find(partial, 'runtime-active-scene')
  const changed = scene.revision.history.at(-1).previousSourceRefs
  assert.equal(changed.length, 2)
  const omitted = changed.pop()
  const restored = scene.sourceRefs.find(
    (ref) => ref.path === omitted.path && ref.lines === omitted.lines,
  )
  restored.sha256 = omitted.sha256
  assert.throws(() => checkCatalog(partial), /must rebind every admitted main\.ts reference/)
})

test('a fresh hash cannot authorize an edit within the referenced caller', () => {
  const editedCaller = Buffer.from(
    currentSource
      .toString('utf8')
      .replace(
        'const activeScene = new ActiveScene',
        'const activeScene = new ActiveScene /* changed in declared range */',
      ),
  )
  assert(!editedCaller.equals(currentSource))
  assert.throws(
    () => checkCatalog(rebound(editedCaller), editedCaller),
    /changed the referenced caller bytes/,
  )
})

for (const [id, directory] of pathsById) {
  test(`chest evidence rebinds ${id} without claiming another execution`, () => {
    const accepted = rebound(currentSource)
    const path = `docs/testing/domains/runtime/${directory}/evidence.json`
    const base = fixed.readSource(path)
    const entry = find(accepted, id)
    const evidence = {
      ...JSON.parse(base),
      sourceRefs: entry.sourceRefs,
      history: entry.revision.history,
    }
    const checkEvidence = (value) =>
      assertTestingChestSourceBridge(path, base, encode(value), reader(currentSource), fixed)
    checkEvidence(evidence)
    const executed = structuredClone(evidence)
    executed.runtimeExecution.performed = true
    assert.throws(() => checkEvidence(executed), /unrelated native facts/)
  })
}

test('the predecessor stage itself cannot use the runtime chest bridge', () => {
  const accepted = rebound(currentSource)
  assert.throws(
    () =>
      assertTestingChestSourceBridge(
        'docs/testing/e2e/evidence/e2e-010.json',
        baseCatalog,
        encode(accepted),
        reader(currentSource),
        fixed,
      ),
    /unadmitted chest source bridge path/,
  )
})
