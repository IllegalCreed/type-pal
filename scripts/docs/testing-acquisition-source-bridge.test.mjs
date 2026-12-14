import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  assertTestingAcquisitionSourceBridge,
  testingAcquisitionSourceAction,
  testingAcquisitionSourceBase,
  testingAcquisitionSourceBindings,
  testingAcquisitionSourceReceipt,
} from './testing-acquisition-source-bridge.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
// The first accepted Q2 publication takes this exact acquisition result as input.
const acceptedRevision = '43fea71735236272cfb7f6a1c61c3ac2e691a349'
const catalogPath = 'docs/testing/catalog.json'
const versionPath = 'packages/content/src/character.ts'
const bytes = (value) => Buffer.from(JSON.stringify(value))
const fixedCache = new Map()
function readGit(revision, path) {
  const key = `${revision}:${path}`
  if (!fixedCache.has(key))
    fixedCache.set(
      key,
      execFileSync('git', ['show', key], {
        cwd: root,
        maxBuffer: 16 * 1024 * 1024,
      }),
    )
  return Buffer.from(fixedCache.get(key))
}
const readFixed = (path) => readGit(testingAcquisitionSourceBase, path)
const readAccepted = (path) => readGit(acceptedRevision, path)
const readRecord = (read, path) => JSON.parse(read(path))

function fixture() {
  const currentCatalog = readRecord(readAccepted, catalogPath)
  const evidence = new Map()
  const sources = new Map()
  const read = (path) => (sources.has(path) ? sources.get(path) : readAccepted(path))
  const fixed = { revision: testingAcquisitionSourceBase, readSource: readFixed }
  const readEvidence = (path) => {
    if (!evidence.has(path)) evidence.set(path, readRecord(readAccepted, path))
    return evidence.get(path)
  }
  const check = (path = catalogPath) =>
    assertTestingAcquisitionSourceBridge(
      path,
      readFixed(path),
      bytes(path === catalogPath ? currentCatalog : readEvidence(path)),
      read,
      fixed,
    )
  const binding = (id) => testingAcquisitionSourceBindings.find((row) => row.id === id)
  return {
    currentCatalog,
    sources,
    fixed,
    read,
    check,
    entry: (id) => currentCatalog.entries.find((entry) => entry.id === id),
    evidence: (id) => readEvidence(binding(id).path),
    path: (id) => binding(id).path,
  }
}

test('finite content23 successor accepts all real predecessor pairs without rewriting native facts', () => {
  const fixed = { revision: testingAcquisitionSourceBase, readSource: readFixed }
  const affectedEntries = readRecord(readAccepted, catalogPath).entries.filter(
    (entry) => entry.revision.history.at(-1)?.action === testingAcquisitionSourceAction,
  )
  assert.equal(affectedEntries.length, 22)
  const affectedReferences = affectedEntries.flatMap(
    (entry) => entry.revision.history.at(-1).previousSourceRefs,
  )
  assert.equal(affectedReferences.length, 41)
  const carriers = affectedEntries.map((entry) => `docs/testing/${entry.evidence}`)
  for (const path of [catalogPath, ...carriers]) {
    assertTestingAcquisitionSourceBridge(
      path,
      readFixed(path),
      readAccepted(path),
      readAccepted,
      fixed,
    )
  }
})

test('catalog and reference membership cannot omit, reorder or add an accepted member', () => {
  for (const [mutate, error] of [
    [
      (f) => {
        const index = f.currentCatalog.entries.findIndex((entry) => entry.id === 'e2e-001')
        f.currentCatalog.entries[index] = readRecord(readFixed, catalogPath).entries[index]
      },
      /requires every admitted ID/u,
    ],
    [
      (f) => {
        const entry = f.entry('e2e-002')
        const old = entry.revision.history.at(-1).previousSourceRefs[0]
        entry.sourceRefs[entry.sourceRefs.findIndex((reference) => reference.path === old.path)] =
          old
      },
      /must rebind every admitted source reference/u,
    ],
    [(f) => f.entry('e2e-002').sourceRefs.reverse(), /outside admitted acquisition bridge/u],
    [
      (f) => f.entry('e2e-002').sourceRefs.push(structuredClone(f.entry('e2e-002').sourceRefs[0])),
      /source reference membership changed/u,
    ],
  ]) {
    const f = fixture()
    mutate(f)
    assert.throws(f.check, error)
  }
})

test('changed references cannot escape the finite paths or rewrite a nonversion anchor', () => {
  const f = fixture()
  const unrelated = f
    .entry('e2e-001')
    .sourceRefs.find((reference) => reference.path !== versionPath)
  unrelated.sha256 = 'f'.repeat(64)
  assert.throws(f.check, /outside admitted acquisition bridge/)
  const g = fixture()
  g.entry('e2e-002').sourceRefs.find((reference) => reference.path === versionPath).anchor =
    'export const CONTENT_VERSION = 23'
  assert.throws(g.check, /only source SHA/)
})

test('the stage 009 content version anchor must advance from 22 to 23', () => {
  for (const anchor of ['export const CONTENT_VERSION = 22', 'export const CONTENT_VERSION = 24']) {
    const f = fixture()
    f.entry('e2e-009').sourceRefs.find((reference) => reference.path === versionPath).anchor =
      anchor
    assert.throws(f.check, /version anchor must advance exactly 22 to 23/)
  }
})

test('history must append one accurate event after every original event', () => {
  for (const mutate of [
    (history) => history.pop(),
    (history) => history.push(structuredClone(history.at(-1))),
    (history) => {
      history[0].action = 'rewritten-original'
    },
    (history) => {
      history.at(-1).base = 'a'.repeat(40)
    },
    (history) => {
      history.at(-1).action = 'unrelated-action'
    },
    (history) => {
      history.at(-1).evidence = 'docs/tasks/evidence/unadmitted.md'
    },
    (history) => history.at(-1).previousSourceRefs.reverse(),
  ]) {
    const f = fixture()
    mutate(f.entry('e2e-002').revision.history)
    assert.throws(f.check, /history|previousSourceRefs|admitted receipt|fixed base/)
  }
})

test('real native execution candidate, versions, artifacts and claims remain immutable', () => {
  for (const mutate of [
    (evidence) => {
      evidence.candidateSha = 'a'.repeat(40)
    },
    (evidence) => {
      evidence.versions.content = 23
    },
    (evidence) => {
      evidence.runtimeExecution.performed = false
    },
    (evidence) => {
      evidence.claims[0].result = 'source-backed'
    },
    (evidence) => {
      evidence.artifacts[0].sha256 = 'a'.repeat(64)
    },
  ]) {
    const f = fixture()
    mutate(f.evidence('e2e-009'))
    assert.throws(() => f.check(f.path('e2e-009')), /changed publication, execution or unrelated/)
  }
  const f = fixture()
  f.entry('e2e-009').revision.contentVersion = 23
  assert.throws(f.check, /changed publication, execution or unrelated/)
})

test('both old and current source bytes and ranges must substantiate their fingerprints', () => {
  const f = fixture()
  f.fixed.readSource = (path) =>
    path === versionPath ? Buffer.from('corrupted old source\n') : readFixed(path)
  assert.throws(f.check, /sourceRef hash mismatch packages\/content\/src\/character\.ts/u)
  const g = fixture()
  g.sources.set(versionPath, Buffer.from('corrupted current source\n'))
  assert.throws(g.check, /sourceRef hash mismatch packages\/content\/src\/character\.ts/u)
  const h = fixture()
  h.entry('e2e-contract').sourceRefs.find((reference) => reference.path === versionPath).lines = '1'
  assert.throws(h.check, /anchor/)
})

test('only existing battle and form source pointers follow their declared moved ranges', () => {
  for (const [id, movedPointer, stalePointer] of [
    [
      'runtime-battle-session-owners',
      'packages/reforge/src/battle/battle-session.ts:210-212',
      'packages/reforge/src/battle/battle-session.ts:209-211',
    ],
    [
      'editor-command-form-families',
      'packages/editor/src/ui/command-form-contract.ts:99-114',
      'packages/editor/src/ui/command-form-contract.ts:98-113',
    ],
  ]) {
    const f = fixture()
    const evidence = f.evidence(id)
    f.check(f.path(id))
    const claim = evidence.claims.find((claim) => claim.id === `${id}-source-contract`)
    const pointerIndex = claim.evidence.indexOf(movedPointer)
    assert(pointerIndex >= 0)
    claim.evidence[pointerIndex] = stalePointer
    assert.throws(() => f.check(f.path(id)), /source claim pointer/u)
  }
})

test('predecessor bytes and commit cannot be substituted or inferred from current evidence', () => {
  const f = fixture()
  f.fixed.revision = 'a'.repeat(40)
  assert.throws(f.check, /fixed accepted predecessor/)
  const g = fixture()
  assert.throws(
    () =>
      assertTestingAcquisitionSourceBridge(
        catalogPath,
        bytes(g.currentCatalog),
        bytes(g.currentCatalog),
        g.read,
        g.fixed,
      ),
    /predecessor differs from its fixed Git object/,
  )
  g.sources.set(testingAcquisitionSourceReceipt, undefined)
  assert.throws(g.check, /bridge evidence missing/)
})

test('the three published Markdown reports update only their exact source metadata', () => {
  const f = fixture()
  for (const path of [
    'docs/testing/e2e/stages/007-island-entrance/report.md',
    'docs/testing/e2e/stages/008-fairy-island-maze/report.md',
    'docs/testing/e2e/stages/009-fairy-island-pool/report.md',
  ]) {
    const before = readFixed(path)
    const published = readAccepted(path)
    const text = published.toString('utf8')
    const match = /<!-- testing-meta\s*(\{[\s\S]*?\})\s*-->/u.exec(text)
    const metadata = JSON.parse(match[1])
    const render = (next) => Buffer.from(text.replace(match[1], JSON.stringify(next)))
    const check = (current) =>
      assertTestingAcquisitionSourceBridge(path, before, current, f.read, f.fixed)
    check(published)
    assert.throws(
      () => check(Buffer.concat([published, Buffer.from('\nA new assertion.\n')])),
      /changed body outside metadata/,
    )
    const changedVersion = structuredClone(metadata)
    changedVersion.revision.contentVersion = 23
    assert.throws(() => check(render(changedVersion)), /metadata outside source bindings/)
    assert.throws(
      () => check(Buffer.concat([published, Buffer.from(`\n${match[0]}`)])),
      /exactly one metadata block/,
    )
  }
  const path = 'docs/testing/e2e/stages/010-water-moon-palace/report.md'
  assert.throws(
    () =>
      assertTestingAcquisitionSourceBridge(path, readFixed(path), readFixed(path), f.read, f.fixed),
    /unadmitted acquisition source bridge path/,
  )
})
