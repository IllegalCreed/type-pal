import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { documentLocationAdmission } from './document-location-admission.mjs'
import { loadQ2EvidenceArchive } from './q2-evidence-archive.mjs'
import { readFixed } from './testing-publication.test-support.mjs'

test('the retained-artifact command validates arguments when launched through a linked directory', (t) => {
  const temp = mkdtempSync(join(tmpdir(), 'type-pal-retained-artifact-'))
  t.after(() => rmSync(temp, { recursive: true }))
  const actual = fileURLToPath(new URL('.', import.meta.url))
  const linked = join(temp, 'docs-tools')
  symlinkSync(actual, linked, process.platform === 'win32' ? 'junction' : 'dir')
  const filename = 'read-retained-artifact.mjs'

  for (const directory of [actual, linked]) {
    const result = spawnSync(process.execPath, [join(directory, filename)], { encoding: 'utf8' })
    assert.ifError(result.error)
    assert.equal(result.status, 1, directory)
    assert.match(result.stderr, /Usage: node scripts\/docs\/read-retained-artifact\.mjs/u)
    assert.equal(result.stdout, '')
  }
})

test('the fixed Q2 inventory resolves historical bytes only and preserves the published report', () => {
  const root = fileURLToPath(new URL('../../', import.meta.url))
  const revision = documentLocationAdmission.q2EvidenceRevision
  const { artifacts } = JSON.parse(
    readFileSync(join(root, 'docs/phase-governance/document-locations.json')),
  )
  const archive = loadQ2EvidenceArchive(root, revision, artifacts)
  const first = 'docs/tasks/evidence/E2E-Q2-1-battle-foundation-20261107.tar.gz'
  const retained = 'docs/tasks/evidence/E2E-Q2-1-cliff-sword-saint-walk-20261119.tar.gz'
  assert.equal(archive.read(retained), undefined)
  assert.equal(archive.read(`${first}.bak`), undefined)
  assert.equal(artifacts.filter(({ path }) => archive.has(path)).length, 228)
  const row = artifacts.find(({ path }) => path === first)
  const bytes = archive.read(first)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), row.sha256)
  const report = 'docs/testing/domains/cross-phase/battle-foundation/report.md'
  // The governance replay test covers today's report through the chapter
  // source bindings. This archive handles only the preceding link migration.
  const migrated = readFixed(documentLocationAdmission.testingCatalogShushanBaseRevision, report)
  const current = readFileSync(join(root, report))
  const original = execFileSync('git', ['--no-replace-objects', 'show', `${revision}:${report}`], {
    cwd: root,
  })
  assert.deepEqual(archive.restoreReport(report, migrated), original)
  assert.throws(() => archive.restoreReport(report, current), /unexpected report or link change/u)
  assert.throws(() => archive.restoreReport(report, original), /unexpected report or link change/u)
  assert.throws(
    () => archive.restoreReport(report, Buffer.concat([migrated, Buffer.from('!')])),
    /unexpected report or link change/u,
  )
  assert.throws(
    () =>
      loadQ2EvidenceArchive(
        root,
        revision,
        artifacts.filter((candidate) => candidate !== row),
      ),
    /missing receipt/u,
  )
  assert.throws(
    () =>
      loadQ2EvidenceArchive(
        root,
        revision,
        artifacts.map((candidate) =>
          candidate === row ? { ...row, sha256: '0'.repeat(64) } : candidate,
        ),
      ),
    /hashes differ/u,
  )
})
