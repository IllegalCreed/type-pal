import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { documentLocationAdmission } from './document-location-admission.mjs'
import { loadQ2EvidenceArchive } from './q2-evidence-archive.mjs'
import {
  loadBaiheReturnSourceBindings,
  loadBaiheSourceBindings,
  loadCapitalSourceBindings,
  loadGovernanceSourceBindings,
  loadGuiyinSourceBindings,
  loadJadeGateSourceBindings,
  loadMiaoSourceBindings,
  loadShushanSourceBindings,
  loadYangzhouSourceBindings,
} from './testing-governance-source-bindings.mjs'
import { readFixed } from './testing-publication.test-support.mjs'
import { testingCatalogPath } from './testing-published-source-bindings.mjs'
import {
  assertBaiheReturnStagePublication,
  assertBaiheStagePublication,
  assertCapitalStagePublication,
  assertGuiyinStagePublication,
  assertIngredientsStagePublication,
  assertJadeGateStagePublication,
  assertMiaoStagePublication,
  assertPrescriptionStagePublication,
  assertRecoveryStagePublication,
  assertShushanStagePublication,
  assertYangzhouStagePublication,
} from './testing-source-bridge.mjs'

const admission = documentLocationAdmission.testingGovernanceBindings
const base = (path) => readFixed(admission.baseRevision, path)
const root = new URL('../../', import.meta.url)
const read = (path) => readFileSync(new URL(path, root))
const sceneTest = 'packages/reforge/src/active-scene.test.ts'
const villageRevision = documentLocationAdmission.testingCatalogIngredientsBaseRevision
const gateRevision = documentLocationAdmission.testingCatalogJadeGateBaseRevision
const returnRevision = documentLocationAdmission.testingCatalogBaiheReturnBaseRevision
const miaoRevision = documentLocationAdmission.testingCatalogMiaoBaseRevision
const miaoBase = (path) => readFixed(miaoRevision, path)
const shushanRevision = documentLocationAdmission.testingCatalogShushanBaseRevision
const shushanBase = (path) => readFixed(shushanRevision, path)
const capitalRevision = documentLocationAdmission.testingCatalogCapitalBaseRevision
const capitalBase = (path) => readFixed(capitalRevision, path)
const yangzhouRevision = documentLocationAdmission.testingCatalogYangzhouBaseRevision
const yangzhouBase = (path) => readFixed(yangzhouRevision, path)
const guiyinRevision = documentLocationAdmission.testingCatalogGuiyinBaseRevision
const guiyinBase = (path) => readFixed(guiyinRevision, path)
const returnBase = (path) => readFixed(returnRevision, path)
const gateBase = (path) => readFixed(gateRevision, path)
const villageBase = (path) => readFixed(villageRevision, path)

function governanceReplay(current = read) {
  const miao = loadMiaoSourceBindings(miaoRevision, miaoBase, current)
  return loadGovernanceSourceBindings(admission, base, miao.readPrevious)
}

function latestChapters() {
  const miao = loadMiaoSourceBindings(miaoRevision, miaoBase, read)
  const shushan = loadShushanSourceBindings(shushanRevision, shushanBase, miao.readPrevious)
  const capital = loadCapitalSourceBindings(capitalRevision, capitalBase, shushan.readPrevious)
  const yangzhou = loadYangzhouSourceBindings(yangzhouRevision, yangzhouBase, capital.readPrevious)
  const guiyin = loadGuiyinSourceBindings(guiyinRevision, guiyinBase, yangzhou.readPrevious)
  const restore = (path) =>
    yangzhou.restore(
      path,
      capital.restore(path, shushan.restore(path, miao.restore(path, read(path)))),
    )
  return { miao, shushan, capital, yangzhou, guiyin, restore }
}

test('replays the catalog and each affected report and evidence pair and preserves the previous reader only for unchanged sources', () => {
  const replay = governanceReplay()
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
  const { miao, shushan, capital, yangzhou, guiyin, restore } = latestChapters()
  const chapter = loadBaiheReturnSourceBindings(returnRevision, returnBase, guiyin.readPrevious)
  const gate = loadJadeGateSourceBindings(gateRevision, gateBase, chapter.readPrevious)
  const bindings = loadBaiheSourceBindings(villageRevision, villageBase, gate.readPrevious)
  const ingredients = readFixed(
    documentLocationAdmission.testingCatalogRecoveryBaseRevision,
    testingCatalogPath,
  )
  const recovery = readFixed(
    documentLocationAdmission.testingCatalogJadeGateBaseRevision,
    testingCatalogPath,
  )
  const gateCatalog = returnBase(testingCatalogPath)
  const returnCatalog = guiyinBase(testingCatalogPath)
  const beforeMiao = miaoBase(testingCatalogPath)
  assertMiaoStagePublication(miao.publicationBase, current, additions)
  assert.deepEqual(miao.restore(testingCatalogPath, miao.publicationBase), beforeMiao)
  const bypass = JSON.parse(current)
  bypass.entries.at(-1).dependsOn = ['e2e-contract', 'e2e-097-120']
  assert.throws(
    () =>
      assertMiaoStagePublication(
        miao.publicationBase,
        Buffer.from(JSON.stringify(bypass)),
        additions,
      ),
    /Miao predecessor differs/,
  )
  const beforeTower = shushanBase(testingCatalogPath)
  assertShushanStagePublication(shushan.publicationBase, beforeMiao, additions)
  assert.deepEqual(shushan.restore(testingCatalogPath, shushan.publicationBase), beforeTower)
  const skipped = JSON.parse(beforeMiao)
  skipped.entries.at(-1).dependsOn = ['e2e-contract', 'e2e-082-096']
  assert.throws(
    () =>
      assertShushanStagePublication(
        shushan.publicationBase,
        Buffer.from(JSON.stringify(skipped)),
        additions,
      ),
    /Shushan predecessor differs/,
  )
  const priorCapital = capitalBase(testingCatalogPath)
  assertCapitalStagePublication(capital.publicationBase, beforeTower, additions)
  assert.deepEqual(capital.restore(testingCatalogPath, capital.publicationBase), priorCapital)
  const diverted = JSON.parse(beforeTower)
  diverted.entries.at(-1).dependsOn = ['e2e-contract', 'e2e-066-081']
  assert.throws(
    () =>
      assertCapitalStagePublication(
        capital.publicationBase,
        Buffer.from(JSON.stringify(diverted)),
        additions,
      ),
    /Capital predecessor differs/,
  )
  const priorCity = yangzhouBase(testingCatalogPath)
  assertYangzhouStagePublication(yangzhou.publicationBase, priorCapital, additions)
  assert.deepEqual(yangzhou.restore(testingCatalogPath, yangzhou.publicationBase), priorCity)
  assertGuiyinStagePublication(guiyin.publicationBase, priorCity, additions)
  assert.deepEqual(guiyin.restore(testingCatalogPath, guiyin.publicationBase), returnCatalog)
  assertBaiheReturnStagePublication(chapter.publicationBase, returnCatalog, additions)
  assert.deepEqual(chapter.restore(testingCatalogPath, chapter.publicationBase), gateCatalog)
  assertJadeGateStagePublication(gate.publicationBase, gateCatalog, additions)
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
      const published = archive.restoreReport(path, restore(path))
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
  const replay = governanceReplay()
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
  const replay = governanceReplay((path) => (path === sceneTest ? bytes : read(path)))
  bytes = Buffer.concat([bytes, Buffer.from('\n')])
  assert.throws(() => replay.assertUnchanged(), /source changed during read/)
})

test('the battle publication checks the current caller and replays only its original implementation', () => {
  const replay = governanceReplay()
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
  assert.throws(() => governanceReplay(changed), /hash mismatch.*battle-scenario-builder/)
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
  assert.throws(() => governanceReplay(altered), /battle tool projection/)
})

test('the current farewell oracle cannot replace the archived run or borrow its old location', () => {
  const replay = governanceReplay()
  const source = 'packages/reforge/src/pal-story-corrections.test.ts'
  const entry = JSON.parse(read(testingCatalogPath)).entries.find(
    (e) => e.id === 'game-script-corrections',
  )
  assert.equal(replay.publishedEntry(entry, source), entry)
  assert.deepEqual(replay.priorSource(source), base(source))
  const evidence = `docs/testing/${entry.evidence}`
  const { restore } = latestChapters()
  const doc = JSON.parse(restore(evidence))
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
    () => governanceReplay((path) => (path === source ? intermediate : read(path))),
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
  assert.throws(() => governanceReplay(old), /hash mismatch.*pal-story-corrections/)
})

test('the form bridge preserves the previous callers and rejects a stale location or changed author claim', () => {
  const replay = governanceReplay()
  const entry = JSON.parse(read(testingCatalogPath)).entries.find(
    (row) => row.id === 'editor-command-form-families',
  )
  const source = 'packages/editor/src/ui/CommandForm.tsx'
  const contract = 'packages/editor/src/ui/command-form-contract.ts'
  const evidence = `docs/testing/${entry.evidence}`
  const report = `docs/testing/${entry.canonical}`
  const { restore } = latestChapters()
  const doc = JSON.parse(restore(evidence))
  const event = doc.history.at(-1)
  assert.equal(event.base, '84e65b5c5a759000517996f3038cdfce48caaa82')
  for (const path of [source, contract]) {
    assert.deepEqual(replay.priorSource(path), readFixed(event.base, path))
    assert.equal(replay.publishedEntry(entry, path), entry)
  }
  const text = restore(report).toString()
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
    () => governanceReplay((path) => (path === source ? base(source) : read(path))),
    /hash mismatch.*CommandForm/,
  )
})

test('the reward binding retains the original run and the last published half-recovery reference', () => {
  const source = 'packages/content/src/rewards.ts'
  const file = 'docs/testing/domains/cross-phase/battle-foundation/evidence.json'
  const revision = '41335ebc9236463c2bfaabc03d41a739d1beecb1'
  const prior = JSON.parse(readFixed(revision, file))
  const current = JSON.parse(latestChapters().shushan.restore(file, read(file)))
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
  const replay = governanceReplay()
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
  const replay = loadJadeGateSourceBindings(gateRevision, gateBase, returnBase)
  const old = JSON.parse(gateBase(testingCatalogPath))
  for (const id of ['e2e-038', 'e2e-039']) {
    const stage = old.entries.find((row) => row.id === id)
    const evidence = `docs/testing/${stage.evidence}`
    const report = `docs/testing/${stage.canonical}`
    for (const p of [report, evidence])
      assert.deepEqual(replay.restore(p, returnBase(p)), gateBase(p))
    const proof = JSON.parse(returnBase(evidence))
    const event = proof.history.at(-1)
    assert.equal(event.base, gateRevision)
    const [ref] = event.previousSourceRefs
    assert.deepEqual(replay.readPrevious(ref.path), gateBase(ref.path))
    assert.throws(
      () =>
        loadJadeGateSourceBindings(gateRevision, gateBase, (p) =>
          p === ref.path ? gateBase(p) : returnBase(p),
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
    returnBase('scripts/e2e/baihe-farmer.mjs'),
  )
  replay.assertUnchanged()
})

test('the Baihe chapter replays the changed references and leaves the five accepted runs intact', () => {
  const replay = loadBaiheReturnSourceBindings(returnRevision, returnBase, guiyinBase)
  const previous = JSON.parse(returnBase(testingCatalogPath))
  const sources = new Set()
  for (const id of ['e2e-037', 'e2e-038', 'e2e-039', 'e2e-040', 'e2e-041']) {
    const entry = previous.entries.find((row) => row.id === id)
    const path = `docs/testing/${entry.evidence}`
    for (const p of [path, `docs/testing/${entry.canonical}`])
      assert.deepEqual(replay.restore(p, guiyinBase(p)), returnBase(p))
    const proof = JSON.parse(guiyinBase(path))
    const event = proof.history.at(-1)
    const changed = entry.sourceRefs.filter(
      (ref) => !guiyinBase(ref.path).equals(returnBase(ref.path)),
    )
    assert.equal(event.base, returnRevision)
    assert.deepEqual(event.previousSourceRefs, changed)
    for (const ref of changed) {
      sources.add(ref.path)
      assert.deepEqual(replay.readPrevious(ref.path), returnBase(ref.path))
    }
    proof.runtimeExecution.performed = false
    assert.throws(
      () => replay.restore(path, Buffer.from(JSON.stringify(proof))),
      /evidence changed outside/,
    )
  }
  assert.equal(sources.size, 11)
  assert(sources.has('scripts/e2e/baihe-recovery-dialogue.mjs'))
  const advisory = 'docs/tasks/evidence/E2E-CH3-1-revisit-20261227.md'
  assert.throws(
    () =>
      loadBaiheReturnSourceBindings(returnRevision, returnBase, (p) =>
        p === advisory ? undefined : guiyinBase(p),
      ),
    /missing stage comparison receipt/,
  )
  replay.assertUnchanged()
})

test('Baihe patrol callers must match their own generation through the final read', () => {
  const patrol = 'scripts/e2e/baihe-background.mjs'
  const { guiyin } = latestChapters()
  let bytes = guiyin.readPrevious(patrol)
  const load = () =>
    loadBaiheReturnSourceBindings(returnRevision, returnBase, (path) =>
      path === patrol ? bytes : guiyin.readPrevious(path),
    )
  const chapter = load()
  const gate = loadJadeGateSourceBindings(gateRevision, gateBase, chapter.readPrevious)
  assert.deepEqual(gate.readPrevious(patrol), gateBase(patrol))
  const farmer = 'scripts/e2e/baihe-farmer.mjs'
  const village = loadBaiheSourceBindings(villageRevision, villageBase, gate.readPrevious)
  assert.deepEqual(gate.readPrevious(farmer), gateBase(farmer))
  assert.deepEqual(village.readPrevious(farmer), villageBase(farmer))
  assert.throws(
    () =>
      loadBaiheSourceBindings(villageRevision, villageBase, (path) =>
        path === farmer ? read(farmer) : gate.readPrevious(path),
      ),
    /hash mismatch.*baihe-farmer/,
  )
  bytes = returnBase(patrol)
  assert.throws(load, /hash mismatch.*baihe-background/)
  assert.throws(() => chapter.assertUnchanged(), /source changed during read.*baihe-background/)
})

test('040 keeps the walk and recovery checks distinct even though they share a source hash', () => {
  const { guiyin } = latestChapters()
  const chapter = loadBaiheReturnSourceBindings(returnRevision, returnBase, guiyin.readPrevious)
  const catalog = JSON.parse(chapter.publicationBase)
  const stage = catalog.entries.find((entry) => entry.id === 'e2e-040')
  const refs = stage.sourceRefs.filter((ref) => ref.path === 'scripts/e2e/baihe-recovery-state.mjs')
  assert.deepEqual(
    refs.map(({ anchor, lines }) => [anchor, lines]),
    [
      ['export function verifyWalk', '6-13'],
      ['export function recoveryState', '78-85'],
    ],
  )
  const [walk, state] = refs
  assert.equal(walk.sha256, state.sha256)
  state.lines = walk.lines
  assert.throws(
    () => chapter.restore(testingCatalogPath, Buffer.from(JSON.stringify(catalog))),
    /catalog changed outside/,
  )
})

test('Guiyin rebinds only the courtyard and chapter split callers without replacing either run', () => {
  const previous = JSON.parse(guiyinBase(testingCatalogPath))
  const split = 'scripts/e2e/continuous-story-split.mjs'
  let bytes = yangzhouBase(split)
  const open = () =>
    loadGuiyinSourceBindings(guiyinRevision, guiyinBase, (path) =>
      path === split ? bytes : yangzhouBase(path),
    )
  const replay = open()
  for (const [id, source] of [
    ['e2e-038', 'scripts/e2e/baihe-prescription-draws.mjs'],
    ['e2e-042-052', split],
  ]) {
    const entry = previous.entries.find((row) => row.id === id)
    const path = `docs/testing/${entry.evidence}`
    for (const carrier of [path, `docs/testing/${entry.canonical}`])
      assert.deepEqual(replay.restore(carrier, yangzhouBase(carrier)), guiyinBase(carrier))
    const proof = JSON.parse(yangzhouBase(path))
    const event = proof.history.at(-1)
    assert.equal(event.base, guiyinRevision)
    assert.deepEqual(
      event.previousSourceRefs,
      entry.sourceRefs.filter((ref) => ref.path === source),
    )
    assert.deepEqual(replay.readPrevious(source), guiyinBase(source))
    const restore = () => replay.restore(path, Buffer.from(JSON.stringify(proof)))
    const prior = event.previousSourceRefs.pop()
    assert.throws(restore, /evidence changed outside/)
    event.previousSourceRefs.push(prior)
    proof.runtimeExecution.performed = false
    assert.throws(restore, /evidence changed outside/)
  }
  replay.assertUnchanged()
  bytes = guiyinBase(split)
  assert.throws(open, /hash mismatch.*continuous-story-split/)
  assert.throws(
    () => replay.assertUnchanged(),
    /source changed during read.*continuous-story-split/,
  )
})

test('both city and mountain publications preserve the split and its earlier native callers', () => {
  const prior = JSON.parse(yangzhouBase(testingCatalogPath))
  const next = JSON.parse(capitalBase(testingCatalogPath))
  const path = 'scripts/e2e/continuous-story-split.mjs'
  let bytes = capitalBase(path)
  const load = () =>
    loadYangzhouSourceBindings(yangzhouRevision, yangzhouBase, (p) =>
      p === path ? bytes : capitalBase(p),
    )
  const replay = load()
  for (const id of [
    'editor-command-form-families',
    'game-script-corrections',
    'e2e-042-052',
    'e2e-053-065',
  ]) {
    const before = prior.entries.find((item) => item.id === id)
    const after = next.entries.find((item) => item.id === id)
    const event = after.revision.history.at(-1)
    assert.equal(event.base, yangzhouRevision)
    const changed = before.sourceRefs.filter((ref, i) => ref.sha256 !== after.sourceRefs[i].sha256)
    assert.deepEqual(changed, event.previousSourceRefs)
    for (const ref of changed) {
      assert.equal(replay.publishedEntry(after, ref.path), after)
      assert.deepEqual(replay.readPrevious(ref.path), yangzhouBase(ref.path))
    }
    for (const p of [before.canonical, before.evidence]) {
      const file = `docs/testing/${p}`
      assert.deepEqual(replay.restore(file, capitalBase(file)), yangzhouBase(file))
    }
  }
  const stages = next.entries.slice(-2)
  const additions = new Map(
    stages.flatMap(({ canonical, index, evidence }) =>
      [
        [canonical, 'test-run-report-v1'],
        [index, 'test-e2e-stage-v1'],
        [evidence, 'test-machine-evidence-v1'],
      ].map(([p, templateId]) => [`docs/testing/${p}`, { templateId }]),
    ),
  )
  const publish = () =>
    assertYangzhouStagePublication(
      replay.publicationBase,
      Buffer.from(JSON.stringify(next)),
      additions,
    )
  publish()
  stages[1].dependsOn = stages[0].dependsOn
  assert.throws(publish, /e2e-066-081/)
  replay.assertUnchanged()
  bytes = yangzhouBase(path)
  assert.throws(load, /hash mismatch.*continuous-story-split/)
  assert.throws(
    () => replay.assertUnchanged(),
    /source changed during read.*continuous-story-split/,
  )
})

test('Capital keeps every prior caller and rejects a later duplicate bootstrap call', () => {
  const bootstrap = 'packages/game/src/shell/bootstrap.ts'
  const split = 'scripts/e2e/continuous-story-split.mjs'
  const history = new Map([
    ['game-script-corrections', [bootstrap]],
    ['e2e-038', ['scripts/e2e/baihe-background.mjs']],
    ['e2e-042-052', [split]],
    ['e2e-053-065', [split]],
    ['e2e-066-081', [split]],
    [
      'e2e-082-096',
      ['scripts/e2e/mountain-dialogue.mjs', 'scripts/e2e/continuous-media-probe.mjs', split],
    ],
  ])
  const prior = JSON.parse(capitalBase(testingCatalogPath))
  const current = JSON.parse(shushanBase(testingCatalogPath))
  let bytes = shushanBase(bootstrap)
  const load = () =>
    loadCapitalSourceBindings(capitalRevision, capitalBase, (p) =>
      p === bootstrap ? bytes : shushanBase(p),
    )
  const replay = load()
  for (const [id, paths] of history) {
    const old = prior.entries.find((x) => x.id === id)
    const entry = current.entries.find((x) => x.id === id)
    const event = entry.revision.history.at(-1)
    assert.equal(event.base, capitalRevision)
    const refs = old.sourceRefs.filter((ref) => paths.includes(ref.path))
    assert.deepEqual(
      refs.map((ref) => ref.path),
      paths,
    )
    assert.deepEqual(event.previousSourceRefs, refs)
    for (const path of paths) {
      assert.equal(replay.publishedEntry(entry, path), entry)
      assert.deepEqual(replay.readPrevious(path), capitalBase(path))
    }
    const other = old.sourceRefs.find((ref) => !paths.includes(ref.path)).path
    assert.deepEqual(replay.publishedEntry(entry, other), old)
    const changed = { ...entry, title: 'changed' }
    assert.equal(replay.publishedEntry(changed, other), changed)
    for (const carrier of [old.canonical, old.evidence]) {
      const path = `docs/testing/${carrier}`
      assert.deepEqual(replay.restore(path, shushanBase(path)), capitalBase(path))
    }
  }
  const path = 'docs/testing/e2e/evidence/e2e-082-096.json'
  const priorRun = JSON.parse(shushanBase(path))
  priorRun.history.at(-1).previousSourceRefs.reverse()
  assert.throws(
    () => replay.restore(path, Buffer.from(JSON.stringify(priorRun))),
    /evidence changed outside/,
  )
  const records = JSON.parse(replay.publicationBase)
  const ref = records.entries
    .find((x) => x.id === 'game-script-corrections')
    .sourceRefs.find((r) => r.path === bootstrap)
  const duplicate =
    bytes
      .toString()
      .split('\n')
      .findLastIndex((line) => line.includes(ref.anchor)) + 1
  assert(duplicate > Number(ref.lines))
  ref.lines = String(duplicate)
  assert.throws(
    () => replay.restore(testingCatalogPath, Buffer.from(JSON.stringify(records))),
    /catalog changed outside/,
  )
  replay.assertUnchanged()
  bytes = capitalBase(bootstrap)
  assert.throws(load, /hash mismatch.*bootstrap/)
  assert.throws(() => replay.assertUnchanged(), /source changed during read.*bootstrap/)
})

test('Shushan binds the original battle queue and every inherited chapter caller', () => {
  const split = 'scripts/e2e/continuous-story-split.mjs'
  const ending = 'scripts/e2e/capital-sacrifice.mjs'
  const menu = 'scripts/e2e/capital-split.mjs'
  const queue = 'packages/game/src/core/battle/battle-system.ts'
  const history = new Map([
    ['game-script-corrections', ['packages/game/src/shell/bootstrap.ts']],
    ['q2-battle-foundation', [queue]],
    ['e2e-042-052', [split]],
    ['e2e-053-065', [split]],
    ['e2e-066-081', [split]],
    ['e2e-082-096', [split]],
    ['e2e-097-120', [ending, 'scripts/e2e/suzhou-encounter-handoff.mjs', menu, split]],
  ])
  const prior = JSON.parse(shushanBase(testingCatalogPath))
  const current = JSON.parse(miaoBase(testingCatalogPath))
  let bytes = miaoBase(split)
  const load = () =>
    loadShushanSourceBindings(shushanRevision, shushanBase, (p) =>
      p === split ? bytes : miaoBase(p),
    )
  const replay = load()
  for (const [id, paths] of history) {
    const old = prior.entries.find((x) => x.id === id)
    const entry = current.entries.find((x) => x.id === id)
    const event = entry.revision.history.at(-1)
    assert.equal(event.base, shushanRevision)
    assert.deepEqual(entry.revision.history.slice(0, -1), old.revision.history)
    const previous = old.sourceRefs.filter((r) => paths.includes(r.path))
    assert.deepEqual(
      previous.map((r) => r.path),
      paths,
    )
    assert.deepEqual(event.previousSourceRefs, previous)
    for (const path of paths) {
      assert.equal(replay.publishedEntry(entry, path), entry)
      assert.deepEqual(replay.readPrevious(path), shushanBase(path))
    }
    const other = old.sourceRefs.find((r) => !paths.includes(r.path)).path
    assert.deepEqual(replay.publishedEntry(entry, other), old)
    for (const carrier of [entry.canonical, entry.evidence]) {
      const p = `docs/testing/${carrier}`
      assert.deepEqual(replay.restore(p, miaoBase(p)), shushanBase(p))
    }
  }
  const capital = current.entries.find((e) => e.id === 'e2e-097-120')
  assert.equal(capital.sourceRefs.find((r) => r.path === split).anchor, 'const finalControl =')
  const path = 'docs/testing/e2e/evidence/e2e-097-120.json'
  const altered = JSON.parse(miaoBase(path))
  altered.history.at(-1).previousSourceRefs.reverse()
  assert.throws(
    () => replay.restore(path, Buffer.from(JSON.stringify(altered))),
    /evidence changed outside/,
  )
  const incorrect = JSON.parse(replay.publicationBase)
  incorrect.entries
    .find((e) => e.id === 'e2e-042-052')
    .sourceRefs.find((r) => r.path === split).lines = '49-57'
  assert.throws(
    () => replay.restore(testingCatalogPath, Buffer.from(JSON.stringify(incorrect))),
    /catalog changed outside/,
  )
  replay.assertUnchanged()
  bytes = shushanBase(split)
  assert.throws(load, /hash mismatch.*continuous-story-split/)
  assert.throws(
    () => replay.assertUnchanged(),
    /source changed during read.*continuous-story-split/,
  )
})

test('Miao replays the eight affected records and rejects a mixed chapter cut or patrol owner', () => {
  const split = 'scripts/e2e/continuous-story-split.mjs'
  const sounds = 'scripts/e2e/yangzhou-ambient.mjs'
  const cast = 'scripts/e2e/guiyin-hike-cast.mjs'
  const patrol = 'scripts/e2e/baihe-background.mjs'
  const corrections = 'packages/reforge/src/pal-story-corrections.test.ts'
  const history = new Map([
    ['game-script-corrections', [corrections]],
    ['e2e-038', [patrol]],
    ['e2e-042-052', [split]],
    ['e2e-053-065', [cast, split]],
    ['e2e-066-081', [sounds, split]],
    ['e2e-082-096', [sounds, split]],
    ['e2e-097-120', [split]],
    ['e2e-121-157', [split]],
  ])
  const before = JSON.parse(miaoBase(testingCatalogPath))
  const current = JSON.parse(read(testingCatalogPath))
  const sources = new Map()
  const load = () =>
    loadMiaoSourceBindings(miaoRevision, miaoBase, (path) => sources.get(path) ?? read(path))
  const replay = load()
  for (const [id, paths] of history) {
    const prior = before.entries.find((row) => row.id === id)
    const active = current.entries.find((row) => row.id === id)
    const event = active.revision.history.at(-1)
    assert.equal(event.base, miaoRevision)
    const selected = prior.sourceRefs.filter((ref) => paths.includes(ref.path))
    assert.deepEqual(
      selected.map((ref) => ref.path),
      paths,
    )
    assert.deepEqual(event.previousSourceRefs, selected)
    for (const p of paths) {
      assert.equal(replay.publishedEntry(active, p), active)
      assert.deepEqual(replay.readPrevious(p), miaoBase(p))
    }
    const retained = prior.sourceRefs.find((ref) => !paths.includes(ref.path))
    assert.deepEqual(replay.publishedEntry(active, retained.path), prior)
    for (const rel of [active.canonical, active.evidence]) {
      const path = `docs/testing/${rel}`
      assert.deepEqual(replay.restore(path, read(path)), miaoBase(path))
    }
  }
  const candidate = JSON.parse(replay.publicationBase)
  const selection = (id) =>
    candidate.entries.find((row) => row.id === id).sourceRefs.find((ref) => ref.path === split)
  selection('e2e-121-157').lines = selection('e2e-066-081').lines
  assert.throws(
    () => replay.restore(testingCatalogPath, Buffer.from(JSON.stringify(candidate))),
    /catalog changed outside/,
  )
  const stale = JSON.parse(read('docs/testing/e2e/evidence/e2e-053-065.json'))
  const oldCast = stale.history.at(-1).previousSourceRefs.find((ref) => ref.path === cast)
  stale.sourceRefs.find((ref) => ref.path === cast).lines = oldCast.lines
  assert.throws(
    () =>
      replay.restore(
        'docs/testing/e2e/evidence/e2e-053-065.json',
        Buffer.from(JSON.stringify(stale)),
      ),
    /evidence changed outside/,
  )
  const path = 'docs/testing/e2e/evidence/e2e-066-081.json'
  const changed = JSON.parse(read(path))
  changed.history.at(-1).previousSourceRefs.reverse()
  assert.throws(
    () => replay.restore(path, Buffer.from(JSON.stringify(changed))),
    /evidence changed outside/,
  )
  replay.assertUnchanged()
  for (const caller of [corrections, patrol, cast, sounds, split]) {
    sources.set(caller, miaoBase(caller))
    assert.throws(load, /hash mismatch/)
    assert.throws(() => replay.assertUnchanged(), /source changed during read/)
    sources.clear()
  }
  replay.assertUnchanged()
})
