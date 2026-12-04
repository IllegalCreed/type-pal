import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { loadDocumentRegistry } from './document-registry.mjs'
import { saveDocumentRegistryFixture } from './document-registry.test-support.mjs'
import { reviewStorageMarker } from './review-record-storage.mjs'

const repo = fileURLToPath(new URL('../../', import.meta.url))
const documentPath = 'docs/ops/sync-fixture.md'
const reviewDirectory = 'docs/phase-governance/reviews'

function checkout(t, prefix) {
  const root = mkdtempSync(join(tmpdir(), prefix))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  cpSync(join(repo, 'scripts/docs'), join(root, 'scripts/docs'), { recursive: true })
  symlinkSync(join(repo, 'node_modules'), join(root, 'node_modules'), 'dir')
  mkdirSync(join(root, reviewDirectory), { recursive: true })
  const manifestPath = saveDocumentRegistryFixture(root, [
    {
      path: documentPath,
      phase: 'ops',
      docType: 'guide-runbook',
      templateId: 'guide-runbook-v1',
      templateCompliance: 'needs-migration',
      reviewStatus: 'partial-review-unknown',
      reviewRecord: 'before.json',
    },
  ])
  const putReview = (name, entries) =>
    writeFileSync(
      join(root, reviewDirectory, `${name}.json`),
      JSON.stringify({
        schemaVersion: 1,
        id: name,
        reviewer: 'fixture',
        reviewDate: '2026-01-01',
        policy: 'test-owned registry synchronization',
        entries,
      }),
    )
  const sync = () =>
    spawnSync(process.execPath, ['scripts/docs/sync-governed-document-registry.mjs'], {
      cwd: root,
      encoding: 'utf8',
      timeout: 10_000,
    })
  const storageBytes = () => {
    const directory = join(root, 'docs/phase-governance')
    return readdirSync(directory)
      .filter((name) => name.startsWith('document-registry.'))
      .sort()
      .map((name) => [name, readFileSync(join(directory, name))])
  }
  return { root, manifestPath, putReview, storageBytes, sync }
}

const reviewed = {
  path: documentPath,
  contentReviewStatus: 'content-reviewed',
  reviewDepth: 'structured-content',
  templateCompliance: 'template-compliant',
}

test('the sync command publishes a unique review from a checkout with spaces', (t) => {
  const fixture = checkout(t, 'type-pal registry sync ')
  fixture.putReview('accepted', [reviewed])
  const run = fixture.sync()
  assert.equal(run.error, undefined)
  assert.equal(run.status, 0, run.stderr)
  assert.equal(run.stderr, '')
  const { registry } = loadDocumentRegistry(fixture)
  assert.deepEqual(registry.entries, [
    {
      path: documentPath,
      phase: 'ops',
      docType: 'guide-runbook',
      templateId: 'guide-runbook-v1',
      templateCompliance: 'template-compliant',
      reviewStatus: 'content-reviewed',
      reviewRecord: 'accepted.json',
      reviewDepth: 'structured-content',
    },
  ])
  assert.deepEqual(registry.summary.reviewStatus, { 'content-reviewed': 1 })
  assert.deepEqual(registry.summary.templateCompliance, { 'template-compliant': 1 })
})

test('ambiguous review ownership fails before changing any registry bytes', (t) => {
  const fixture = checkout(t, 'type-pal-registry-sync-')
  fixture.putReview('first', [reviewed])
  fixture.putReview('second', [{ ...reviewed, contentReviewStatus: 'blocked' }])
  const before = fixture.storageBytes()
  const run = fixture.sync()
  assert.equal(run.error, undefined)
  assert.equal(run.status, 1, run.stdout + run.stderr)
  assert.match(run.stderr, /duplicate content review record: docs\/ops\/sync-fixture\.md/)
  assert.deepEqual(fixture.storageBytes(), before)
})

test('real CLI guard: sync reads and validates the whole directory before any registry write', (t) => {
  const fixture = checkout(t, 'type-pal-registry-storage-')
  fixture.putReview('accepted', [reviewed])
  const unknownPath = join(fixture.root, reviewDirectory, 'unknown.json')
  const unknown = Buffer.from(
    JSON.stringify({ [reviewStorageMarker]: { producer: 'unregistered-fixture', shards: [] } }),
  )
  writeFileSync(unknownPath, unknown)
  const before = fixture.storageBytes()
  const run = fixture.sync()
  assert.equal(run.error, undefined)
  assert.equal(run.status, 1, run.stdout + run.stderr)
  assert.match(run.stderr, /review-record-storage: unknown producer: unregistered-fixture/)
  assert.deepEqual(fixture.storageBytes(), before)
  assert.deepEqual(readFileSync(unknownPath), unknown)
})
