import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  currentDocumentPath,
  documentLocationManifest,
  loadDocumentLocations,
} from './document-location.mjs'
import { checkMigratedDocument } from './document-model.mjs'
import { readGitDocumentSnapshot } from './git-document-snapshot.mjs'
import { loadReviewRecords } from './review-record-storage.mjs'
import {
  assertTestingSourceMaintenance,
  assertTestingSourceMaintenanceOwner,
} from './testing-source-maintenance.mjs'
import { testingSourceMaintenanceAdmissions } from './testing-source-maintenance-admission.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const sourceRevision = 'ca16167540d1f0f2030ebaf126d7533037f8d0b7'
const priorRevision = '43403a826edcaf40509f55b51e6f6214723252ed'
const plugin = 'scripts/e2e/opening-trace-plugin.mjs'
const renderFixture = 'scripts/e2e/opening-trace.test.mjs'
const initialAuditRevision = 'c01daf49034c4a066f199cb675cc1a0f3ac935d1'
const admittedAuditRevision = '406ccd8c7118103ad2e7117f855c188e99689847'
const admittedCatalogRevision = '98628aa7593a2d0867cb85b1d08f2be694e047d3'
const cases = [
  ['e2e-001', '264934dae710e736bfc01bd8a58c6cde2c4eb32392c2eb80f5a8bd17ca5efb0b'],
  ['e2e-common-issues', 'a958da3c07141ba0cd2f6fda9de19d6d12c211cbe945f181c398ee9e2c0d7c04'],
]
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const gitCache = new Map()
function pinned(path, revision = sourceRevision) {
  const key = `${revision}:${path}`
  if (!gitCache.has(key))
    gitCache.set(
      key,
      execFileSync('git', ['show', key], { cwd: root, maxBuffer: 32 * 1024 * 1024 }),
    )
  return Buffer.from(gitCache.get(key))
}
const registry = JSON.parse(
  readFileSync(resolve(root, 'docs/phase-governance/templates/registry.json')),
)
const group = loadReviewRecords({ root })
const originalReviews = JSON.stringify([...group.records])
const locationManifest = JSON.parse(pinned(documentLocationManifest))
const locations = {
  currentPath: currentDocumentPath,
  manifest: locationManifest,
  additions: new Map(locationManifest.additions.map((row) => [row.path, row])),
  changes: new Map(locationManifest.documents.map((row) => [row.path, row])),
}

function maintainedFixture(admission, revision) {
  const { path, source, afterSha256 } = admission
  const before = pinned(path, source.revision)
  const bytes = pinned(path, revision)
  assert.equal(hash(bytes), afterSha256, 'accepted carrier must match its admission')
  const candidate = JSON.parse(bytes)
  const audit = admission.kind === 'document-audit'
  const refs = audit
    ? candidate.sourceRefs
    : candidate.entries
        .filter(({ id }) => cases.some(([caseId]) => caseId === id))
        .flatMap(({ sourceRefs }) => sourceRefs)
  return {
    path,
    before,
    bytes,
    sources: new Map(refs.map((ref) => [ref.path, pinned(ref.path, revision)])),
    doc: {
      path,
      templateId: audit ? 'test-machine-evidence-v1' : 'governance-index-v1',
      variant: audit ? 'document-audit-v2' : 'current-governance-control-native-v1',
      historyOverlay: false,
    },
  }
}

function fixture([id, earlierSha256] = cases[0]) {
  const path = `docs/testing/e2e/evidence/${id}.json`
  const admission = testingSourceMaintenanceAdmissions.find((entry) => entry.path === path)
  assert.equal(hash(pinned(path, initialAuditRevision)), earlierSha256, 'initial carrier identity')
  return maintainedFixture(admission, admittedAuditRevision)
}

function catalogFixture() {
  const admission = testingSourceMaintenanceAdmissions.find(
    (entry) => entry.kind === 'testing-catalog',
  )
  return maintainedFixture(admission, admittedCatalogRevision)
}
function consume(f, overrides = new Map(), doc = f.doc) {
  const readBuffer = (path) =>
    overrides.get(path) ??
    (path === f.path ? f.bytes : f.sources.get(path)) ??
    readFileSync(resolve(root, path))
  return checkMigratedDocument(doc, registry, (path) => readBuffer(path).toString('utf8'), {
    root,
    readBuffer,
    reviewGroupReader: () => group,
    readSourceBuffer: (pin) => readGitDocumentSnapshot(root, pin),
    locations,
  })
}

function mutate(f, edit) {
  const value = JSON.parse(f.bytes)
  edit(value)
  return new Map([[f.path, Buffer.from(`${JSON.stringify(value, null, 2)}\n`)]])
}

function locationFixture(t) {
  const directory = mkdtempSync('/tmp/type-pal-testing-source-maintenance-')
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const write = (path, bytes) => {
    mkdirSync(dirname(resolve(directory, path)), { recursive: true })
    writeFileSync(resolve(directory, path), bytes)
  }
  const fixtures = [...cases.map(fixture), catalogFixture()]
  for (const f of fixtures) {
    write(f.path, f.before)
    for (const [path, bytes] of f.sources) write(path, bytes)
  }
  const other = 'docs/testing/e2e/evidence/unadmitted.json'
  write(other, '{"runtimeExecution":{"performed":false}}\n')
  const git = (...args) => execFileSync('git', args, { cwd: directory, encoding: 'utf8' }).trim()
  git('init', '-q')
  git('add', '.')
  git(
    '-c',
    'user.name=Fixture',
    '-c',
    'user.email=fixture@example.invalid',
    'commit',
    '-qm',
    'fixed originals',
  )
  const baseRevision = git('rev-parse', 'HEAD')
  const manifest = Buffer.from(
    `${JSON.stringify({
      schemaVersion: 1,
      kind: 'document-location-migration',
      baseRevision,
      documents: [],
      additions: [],
      retired: [],
      routing: {
        entry: 'AGENTS.md',
        entrySection: '操作与必读',
        forwardingEntries: [],
        routes: [],
      },
    })}\n`,
  )
  write(documentLocationManifest, manifest)
  for (const f of fixtures) write(f.path, f.bytes)
  return {
    write,
    fixtures,
    other,
    locations: loadDocumentLocations(directory, { baseRevision, manifestSha256: hash(manifest) }),
  }
}

test('the real document consumer accepts admitted source maintenance without changing signed history', () => {
  for (const item of cases) assert.deepEqual(consume(fixture(item)), [])
  assert.deepEqual(consume(catalogFixture()), [])
  assert.equal(JSON.stringify([...group.records]), originalReviews)
})

test('document audits reject new execution, claim/governance edits and replacement of old findings', () => {
  const f = fixture()
  for (const [edit, error] of [
    [
      (v) => {
        v.runtimeExecution.performed = true
      },
      /cannot grant execution/u,
    ],
    [
      (v) => {
        v.claims = ['invented acceptance']
      },
      /fields outside sourceRefs and findings/u,
    ],
    [
      (v) => {
        v._governance.owner = 'Changed'
      },
      /fields outside sourceRefs and findings/u,
    ],
    [
      (v) => {
        v.findings[v.findings.length - 1] = 'rewritten history'
      },
      /exact suffix/u,
    ],
    [
      (v) => {
        v.sourceRefs[0].anchor = 'another anchor'
      },
      /only sourceRefs sha256/u,
    ],
  ])
    assert.match(consume(f, mutate(f, edit)).join('\n'), error)
})

test('catalog maintenance preserves all other entries, governance, claims and old review scopes', () => {
  const f = catalogFixture()
  for (const [edit, error] of [
    [
      (v) => {
        v._governance.runtimeExecutionPerformed = true
      },
      /catalog governance/u,
    ],
    [
      (v) => {
        v.entries[0].status = 'verified'
      },
      /unadmitted catalog entry/u,
    ],
    [
      (v) => {
        v.entries.find((e) => e.id === 'e2e-001').lastVerified = '2026-11-05'
      },
      /catalog fields outside/u,
    ],
    [
      (v) => {
        v.entries.find((e) => e.id === 'e2e-001').reviewScope = 'replacement'
      },
      /exact prefix/u,
    ],
  ])
    assert.match(consume(f, mutate(f, edit)).join('\n'), error)
})

test('an otherwise allowed new prefix is not a new independently admitted candidate', () => {
  const f = fixture()
  assert.match(
    consume(
      f,
      mutate(f, (v) => v.findings.unshift('Another source note')),
    ).join('\n'),
    /candidate bytes are not independently admitted/u,
  )
})

test('the document model checks actual source bytes for audit and catalog templates', () => {
  for (const f of [fixture(), catalogFixture()]) {
    for (const [path, bytes] of [
      [plugin, pinned(plugin, priorRevision)],
      [renderFixture, pinned(renderFixture)],
    ]) {
      const stale = new Map([[path, bytes]])
      assert.match(consume(f, stale).join('\n'), /source bytes differ/u)
    }
  }
})

test('owner, position, source and variant cannot borrow the exact path admission', () => {
  const f = fixture()
  const a = testingSourceMaintenanceAdmissions[0]
  const original = {
    doc: f.doc,
    row: group.records.get(a.owner).entries[a.index],
    owner: a.owner,
    index: a.index,
    template: registry.types.find((entry) => entry.templateId === f.doc.templateId),
  }
  for (const [edit, error] of [
    [
      (v) => {
        v.owner = 'another-owner'
      },
      /original owner, position or source differs/u,
    ],
    [
      (v) => {
        v.index += 1
      },
      /original owner, position or source differs/u,
    ],
    [
      (v) => {
        v.row.primarySource[0].revision = sourceRevision
      },
      /original audit source pin differs/u,
    ],
    [
      (v) => {
        v.doc.variant = 'execution-v1'
      },
      /original template\/variant contract differs/u,
    ],
    [
      (v) => {
        v.doc.path = 'docs/testing/e2e/evidence/another.json'
      },
      /path is not admitted/u,
    ],
  ]) {
    const candidate = structuredClone(original)
    edit(candidate)
    assert.throws(() => assertTestingSourceMaintenanceOwner(candidate), error)
  }
  assert.match(
    consume(f, new Map(), { ...f.doc, variant: 'execution-v1' }).join('\n'),
    /template\/variant\/role differs/u,
  )
  assert.throws(
    () =>
      assertTestingSourceMaintenance({
        path: f.path,
        before: Buffer.from('{}'),
        current: f.bytes,
        readBuffer: (path) => f.sources.get(path),
      }),
    /actual original bytes differ/u,
  )
})

test('the actual filesystem location consumer retains old review pins and revalidates sources', (t) => {
  const f = locationFixture(t)
  for (const candidate of f.fixtures) {
    const result = f.locations.assertCurrent(candidate.path, hash(candidate.before))
    assert(result.previous.equals(candidate.before))
    assert(result.current.equals(candidate.bytes))
    assert.throws(
      () => f.locations.assertCurrent(candidate.path, '0'.repeat(64)),
      /historical review\/source drift/u,
    )
  }
  f.locations.assertUnchanged()
  f.write(plugin, pinned(plugin, priorRevision))
  assert.throws(() => f.locations.assertUnchanged(), /source bytes differ/u)
})

test('location admission cannot cover other carriers or unaccepted candidate bytes', (t) => {
  const f = locationFixture(t)
  f.write(f.other, '{"runtimeExecution":{"performed":true}}\n')
  assert.throws(() => f.locations.assertCurrent(f.other), /unreviewed body drift/u)
  const candidate = f.fixtures[0]
  f.write(candidate.path, Buffer.concat([candidate.bytes, Buffer.from('\n')]))
  assert.throws(
    () => f.locations.assertCurrent(candidate.path),
    /candidate bytes are not independently admitted/u,
  )
})

test('the location consumer reports malformed catalog bodies before admission', (t) => {
  const f = locationFixture(t)
  const catalog = catalogFixture()
  f.write(catalog.path, Buffer.from('null\n'))
  assert.throws(
    () => f.locations.assertCurrent(catalog.path),
    /testing source maintenance: catalog governance, shape or execution changed/u,
  )
})

test('the location consumer reports a missing review entry in an otherwise shaped catalog', (t) => {
  const f = locationFixture(t)
  const catalog = catalogFixture()
  const candidate = JSON.parse(catalog.bytes)
  const entry = candidate.entries.findIndex(({ id }) => id === 'e2e-001')
  assert.notEqual(entry, -1)
  candidate.entries[entry] = null
  f.write(catalog.path, Buffer.from(JSON.stringify(candidate)))
  assert.throws(
    () => f.locations.assertCurrent(catalog.path),
    /testing source maintenance: original reviewScope must remain an exact prefix/u,
  )
})
