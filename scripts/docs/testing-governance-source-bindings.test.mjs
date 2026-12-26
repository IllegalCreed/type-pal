import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { documentLocationAdmission } from './document-location-admission.mjs'
import { loadQ2EvidenceArchive } from './q2-evidence-archive.mjs'
import {
  loadBaiheSourceBindings,
  loadGovernanceSourceBindings,
  loadJadeGateSourceBindings,
} from './testing-governance-source-bindings.mjs'
import { readFixed } from './testing-publication.test-support.mjs'
import { testingCatalogPath } from './testing-published-source-bindings.mjs'
import {
  assertBaiheStagePublication,
  assertIngredientsStagePublication,
  assertJadeGateStagePublication,
  assertPrescriptionStagePublication,
  assertRecoveryStagePublication,
} from './testing-source-bridge.mjs'

const admission = documentLocationAdmission.testingGovernanceBindings
const base = (path) => readFixed(admission.baseRevision, path)
const root = new URL('../../', import.meta.url)
const read = (path) => readFileSync(new URL(path, root))
const sceneTest = 'packages/reforge/src/active-scene.test.ts'
const villageRevision = documentLocationAdmission.testingCatalogIngredientsBaseRevision
const gateRevision = documentLocationAdmission.testingCatalogJadeGateBaseRevision
const gateBase = (path) => readFixed(gateRevision, path)
const villageBase = (path) => readFixed(villageRevision, path)

test('replays the catalog and each affected report and evidence pair and preserves the previous reader only for unchanged sources', () => {
  const replay = loadGovernanceSourceBindings(admission, base, read)
  const locations = JSON.parse(read('docs/phase-governance/document-locations.json'))
  const archive = loadQ2EvidenceArchive(
    fileURLToPath(root),
    documentLocationAdmission.q2EvidenceRevision,
    locations.artifacts,
  )
  const current = read(testingCatalogPath)
  const publishedCatalog = readFixed(
    documentLocationAdmission.testingCatalogBaiheBaseRevision,
    testingCatalogPath,
  )
  const village = readFixed(
    documentLocationAdmission.testingCatalogPrescriptionBaseRevision,
    testingCatalogPath,
  )
  const prescription = villageBase(testingCatalogPath)
  const additions = new Map(locations.additions.map((row) => [row.path, row]))
  const gate = loadJadeGateSourceBindings(gateRevision, gateBase, read)
  const bindings = loadBaiheSourceBindings(villageRevision, villageBase, gate.readPrevious)
  const ingredients = readFixed(
    documentLocationAdmission.testingCatalogRecoveryBaseRevision,
    testingCatalogPath,
  )
  const recovery = readFixed(
    documentLocationAdmission.testingCatalogJadeGateBaseRevision,
    testingCatalogPath,
  )
  assertJadeGateStagePublication(gate.publicationBase, current, additions)
  assert.deepEqual(gate.restore(testingCatalogPath, gate.publicationBase), recovery)
  assertRecoveryStagePublication(ingredients, recovery, additions)
  assertIngredientsStagePublication(bindings.publicationBase, ingredients, additions)
  assert.deepEqual(bindings.restore(testingCatalogPath, bindings.publicationBase), prescription)
  assertPrescriptionStagePublication(village, prescription, additions)
  assertBaiheStagePublication(publishedCatalog, village, additions)
  const catalog = JSON.parse(current)
  const previous = JSON.parse(base(testingCatalogPath))
  assert.deepEqual(replay.restore(testingCatalogPath, publishedCatalog), base(testingCatalogPath))
  for (const id of [
    'runtime-active-scene',
    'editor-command-form-families',
    'legacy-flat-audit',
    'q2-battle-foundation',
    'game-script-corrections',
  ]) {
    const entry = catalog.entries.find((row) => row.id === id)
    for (const carrier of [entry.canonical, entry.evidence]) {
      const path = `docs/testing/${carrier}`
      const published = archive.restoreReport(path, read(path))
      assert.deepEqual(replay.restore(path, published), base(path))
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

test('the battle publication checks the current caller and replays only its original implementation', () => {
  const replay = loadGovernanceSourceBindings(admission, base, read)
  const entry = JSON.parse(read(testingCatalogPath)).entries.find(
    (row) => row.id === 'q2-battle-foundation',
  )
  const old = 'scripts/e2e/battle-foundation-scenarios.mjs'
  const revised = 'scripts/e2e/battle-scenario-builder.mjs'
  assert(
    entry.sourceRefs.some(
      (ref) => ref.path === revised && ref.anchor === 'export function defineSetup(',
    ),
  )
  assert.deepEqual(replay.priorSource(old), base(old))
  assert.equal(replay.priorSource(revised), undefined)
  assert.equal(replay.priorSource('scripts/e2e/battle-trace-contract.test.mjs'), undefined)
  assert.equal(replay.publishedEntry(entry, revised), entry)
  const changed = (path) =>
    path === revised ? Buffer.concat([read(path), Buffer.from('\n')]) : read(path)
  assert.throws(
    () => loadGovernanceSourceBindings(admission, base, changed),
    /hash mismatch.*battle-scenario-builder/,
  )
})

test('a self-consistent change to an adapter reference cannot replace the reviewed battle projection', () => {
  const target = 'scripts/e2e/battle-reforge-adapter.mjs'
  const catalog = JSON.parse(read(testingCatalogPath))
  const entry = catalog.entries.find((row) => row.id === 'q2-battle-foundation')
  const ref = entry.sourceRefs.find((row) => row.path === target)
  ref.anchor = 'runBattleTrial('
  assert(read(target).toString().split('\n')[Number(ref.lines) - 1].includes(ref.anchor))
  const altered = (path) =>
    path === testingCatalogPath ? Buffer.from(JSON.stringify(catalog)) : read(path)
  assert.throws(
    () => loadGovernanceSourceBindings(admission, base, altered),
    /battle tool projection/,
  )
})

test('the current farewell oracle cannot replace the archived run or borrow its old location', () => {
  const replay = loadGovernanceSourceBindings(admission, base, read)
  const source = 'packages/reforge/src/pal-story-corrections.test.ts'
  const entry = JSON.parse(read(testingCatalogPath)).entries.find(
    (e) => e.id === 'game-script-corrections',
  )
  assert.equal(replay.publishedEntry(entry, source), entry)
  assert.deepEqual(replay.priorSource(source), base(source))
  const evidence = `docs/testing/${entry.evidence}`
  const doc = JSON.parse(read(evidence))
  const handover = doc.history.at(-1)
  const previous = doc.history.at(-2).previousSourceRefs[0]
  assert.equal(handover.action, 'insect-handover-source-rebinding')
  assert.equal(handover.base, '722323eb41943b45a04386d4ef383b1baaac466b')
  const intermediate = readFixed(handover.base, source)
  assert.deepEqual(
    handover.previousSourceRefs,
    JSON.parse(readFixed(handover.base, evidence)).sourceRefs.filter((r) => r.path === source),
  )
  assert.equal(
    intermediate.toString().split('\n').slice(4, 17).join('\n'),
    read(source).toString().split('\n').slice(4, 17).join('\n'),
  )
  assert.throws(
    () =>
      loadGovernanceSourceBindings(admission, base, (path) =>
        path === source ? intermediate : read(path),
      ),
    /hash mismatch.*pal-story-corrections/,
  )
  assert.equal(previous.lines, '13-13')
  const ref = doc.sourceRefs.find((row) => row.path === source)
  assert.equal(ref.lines, '5-5')
  assert.equal(read(source).toString().split('\n')[4], base(source).toString().split('\n')[12])
  ref.lines = previous.lines
  assert.throws(
    () => replay.restore(evidence, Buffer.from(JSON.stringify(doc))),
    /evidence changed outside/,
  )
  const old = (path) => (path === source ? base(path) : read(path))
  assert.throws(
    () => loadGovernanceSourceBindings(admission, base, old),
    /hash mismatch.*pal-story-corrections/,
  )
})

test('the form bridge preserves the previous callers and rejects a stale location or changed author claim', () => {
  const replay = loadGovernanceSourceBindings(admission, base, read)
  const entry = JSON.parse(read(testingCatalogPath)).entries.find(
    (row) => row.id === 'editor-command-form-families',
  )
  const source = 'packages/editor/src/ui/CommandForm.tsx'
  const contract = 'packages/editor/src/ui/command-form-contract.ts'
  const evidence = `docs/testing/${entry.evidence}`
  const report = `docs/testing/${entry.canonical}`
  const doc = JSON.parse(read(evidence))
  const event = doc.history.at(-1)
  assert.equal(event.base, '84e65b5c5a759000517996f3038cdfce48caaa82')
  for (const path of [source, contract]) {
    assert.deepEqual(replay.priorSource(path), readFixed(event.base, path))
    assert.equal(replay.publishedEntry(entry, path), entry)
  }
  const text = read(report).toString()
  assert(text.includes(`${source}:43-120`))
  const stale = text.replace(`${source}:43-120`, `${source}:50-135`)
  assert.throws(() => replay.restore(report, Buffer.from(stale)), /report text changed/)
  const claim = doc.claims.find((row) => row.id === 'editor-command-form-families-source-contract')
  const slot = claim.evidence.indexOf(`${contract}:62-73`)
  assert.notEqual(slot, -1)
  claim.evidence[slot] = `${contract}:66-78`
  assert.throws(
    () => replay.restore(evidence, Buffer.from(JSON.stringify(doc))),
    /evidence changed outside/,
  )
  assert.throws(
    () =>
      loadGovernanceSourceBindings(admission, base, (path) =>
        path === source ? base(source) : read(path),
      ),
    /hash mismatch.*CommandForm/,
  )
})

test('the reward binding retains the original run and the last published half-recovery reference', () => {
  const source = 'packages/content/src/rewards.ts'
  const file = 'docs/testing/domains/cross-phase/battle-foundation/evidence.json'
  const revision = '41335ebc9236463c2bfaabc03d41a739d1beecb1'
  const prior = JSON.parse(readFixed(revision, file))
  const current = JSON.parse(read(file))
  const oldRef = prior.sourceRefs.find((ref) => ref.path === source)
  const ref = current.sourceRefs.find((row) => row.path === source)
  assert.equal(ref.lines, '304-309')
  assert.equal(oldRef.lines, '271')
  assert.deepEqual(
    read(source).toString().split('\n').slice(303, 309),
    readFixed(revision, source).toString().split('\n').slice(270, 276),
  )
  const event = current.history.at(-1)
  assert.equal(event.base, revision)
  assert.deepEqual(event.previousSourceRefs, [oldRef])
  const replay = loadGovernanceSourceBindings(admission, base, read)
  const bytes = () => Buffer.from(JSON.stringify(current))
  event.previousSourceRefs[0] = ref
  assert.throws(() => replay.restore(file, bytes()), /evidence changed outside/)
  event.previousSourceRefs[0] = oldRef
  current.history.pop()
  Object.assign(ref, oldRef)
  assert.deepEqual(current, prior)
})

test('village comparisons preserve the accepted executions and reject stale or altered bindings', () => {
  const source = 'scripts/e2e/baihe-background.mjs'
  let current = gateBase(source)
  const open = () =>
    loadBaiheSourceBindings(villageRevision, villageBase, (p) =>
      p === source ? current : gateBase(p),
    )
  const replay = open()
  const before = JSON.parse(villageBase(testingCatalogPath))
  for (const id of ['e2e-037', 'e2e-038']) {
    const entry = before.entries.find((row) => row.id === id)
    const report = `docs/testing/${entry.canonical}`
    const path = `docs/testing/${entry.evidence}`
    for (const p of [report, path]) assert.deepEqual(replay.restore(p, gateBase(p)), villageBase(p))
    const doc = JSON.parse(gateBase(path))
    const event = doc.history.at(-1)
    const prior = entry.sourceRefs.filter(({ role }) => ['draws', 'actor'].includes(role))
    assert.deepEqual(event.previousSourceRefs, prior)
    assert.equal(event.base, villageRevision)
    const restore = () => replay.restore(path, Buffer.from(JSON.stringify(doc)))
    event.previousSourceRefs.pop()
    assert.throws(restore, /evidence changed outside/)
    event.previousSourceRefs.push(prior[1])
    doc.runtimeExecution.performed = false
    assert.throws(restore, /evidence changed outside/)
    const text = gateBase(report).toString().replace(prior[1].anchor, 'export function wrongActor')
    assert.throws(() => replay.restore(report, Buffer.from(text)), /metadata changed outside/)
  }
  replay.assertUnchanged()
  current = villageBase(source)
  assert.throws(open, /hash mismatch.*baihe-background/)
  assert.throws(() => replay.assertUnchanged(), /source changed during read/)
})

test('041 restores both comparison callers without carrying the new proof into the old run', () => {
  const replay = loadJadeGateSourceBindings(gateRevision, gateBase, read)
  const old = JSON.parse(gateBase(testingCatalogPath))
  for (const id of ['e2e-038', 'e2e-039']) {
    const stage = old.entries.find((row) => row.id === id)
    const evidence = `docs/testing/${stage.evidence}`
    const report = `docs/testing/${stage.canonical}`
    for (const p of [report, evidence]) assert.deepEqual(replay.restore(p, read(p)), gateBase(p))
    const proof = JSON.parse(read(evidence))
    const event = proof.history.at(-1)
    assert.equal(event.base, gateRevision)
    const [ref] = event.previousSourceRefs
    assert.deepEqual(replay.readPrevious(ref.path), gateBase(ref.path))
    assert.throws(
      () =>
        loadJadeGateSourceBindings(gateRevision, gateBase, (p) =>
          p === ref.path ? gateBase(p) : read(p),
        ),
      /hash mismatch/,
    )
    const restore = () => replay.restore(evidence, Buffer.from(JSON.stringify(proof)))
    event.previousSourceRefs.pop()
    assert.throws(restore, /evidence changed outside/)
    event.previousSourceRefs.push(ref)
    proof.runtimeExecution.performed = false
    assert.throws(restore, /evidence changed outside/)
  }
  assert.deepEqual(
    replay.readPrevious('scripts/e2e/baihe-farmer.mjs'),
    read('scripts/e2e/baihe-farmer.mjs'),
  )
  replay.assertUnchanged()
})
