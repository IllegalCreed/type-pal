import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs, { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { loadPhaseLoreCatalog } from './phase-lore-catalog.mjs'

const phases = ['lore', 'phase1', 'phase2', 'phase3']
const digest = (path) => createHash('sha256').update(readFileSync(path)).digest('hex')
const entry = (phase) => ({
  id: `fixture-${phase}`,
  path: `docs/${phase}/fixture.md`,
  phase,
  module: 'fixture',
  capability: 'fixture',
  status: 'current',
  reviewStatus: 'reviewed',
  owner: 'test',
  sourceSha256: 'a'.repeat(64),
  afterSha256: 'b'.repeat(64),
  sourceRefs: ['fixture'],
  publicCallers: ['fixture'],
  legalInputs: ['fixture'],
  businessOracle: { assertions: ['fixture'] },
  dedupe: { result: 'reviewed' },
  revision: { currentSha: 'b'.repeat(64), history: [{ revision: 'fixture' }] },
  evidence: { kind: 'fixture', path: 'fixture' },
  history: [{ revision: 'fixture' }],
  supersedes: [],
  stopLine: 'fixture',
  lastReviewed: '2026-10-17',
})

function fixture(t, { mutate } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'phase-lore-catalog-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const directory = join(root, 'docs/phase-governance')
  mkdirSync(directory, { recursive: true })
  const shards = phases.map((phase) => {
    const shard = {
      schemaVersion: 1,
      id: `fixture-${phase}`,
      generatedBy: 'fixture',
      sourceRevision: 'fixture',
      phase,
      summary: { total: 1, byStatus: { current: 1 } },
      entries: [entry(phase)],
    }
    const path = join(directory, `catalog.${phase}.json`)
    writeFileSync(path, `${JSON.stringify(shard, null, 2)}\n`)
    return { phase, path: `catalog.${phase}.json`, sha256: digest(path), total: 1 }
  })
  const manifest = {
    schemaVersion: 2,
    id: 'fixture',
    generatedBy: 'fixture',
    sourceRevision: 'fixture',
    policy: 'fixture',
    summary: {
      total: 4,
      byPhase: { lore: 1, phase1: 1, phase2: 1, phase3: 1 },
      byStatus: { current: 4 },
    },
    maintenancePolicy: 'fixture',
    loader: { module: 'fixture', contract: 'fixture' },
    shards,
  }
  writeFileSync(join(directory, 'catalog.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  mutate?.({ directory, manifest })
  return { root, manifestPath: join(directory, 'catalog.json'), directory }
}

test('real phase/lore catalog merges 184 entries with a deterministic path order', () => {
  const catalog = loadPhaseLoreCatalog()
  assert.equal(catalog.entries.length, 184)
  assert.deepEqual(catalog.summary.byPhase, { lore: 14, phase1: 60, phase2: 105, phase3: 5 })
  // Native shards are the status oracle; a second dated distribution goes stale
  // when approved document governance changes historical classifications.
  const nativeEntries = phases.flatMap(
    (phase) =>
      JSON.parse(
        readFileSync(new URL(`../../docs/phase-governance/catalog.${phase}.json`, import.meta.url)),
      ).entries,
  )
  const nativeStatuses = Object.create(null)
  for (const item of nativeEntries)
    nativeStatuses[item.status] = (nativeStatuses[item.status] ?? 0) + 1
  assert.deepEqual(catalog.summary.byStatus, { ...nativeStatuses })
  assert.deepEqual(
    catalog.entries,
    nativeEntries.sort((a, b) => a.path.localeCompare(b.path, 'en')),
  )
})

test('loader rejects a shard SHA drift before exposing entries', (t) => {
  const fixtureData = fixture(t, {
    mutate: ({ directory }) => writeFileSync(join(directory, 'catalog.phase1.json'), '{}\n'),
  })
  assert.throws(
    () => loadPhaseLoreCatalog({ manifestPath: fixtureData.manifestPath }),
    /shard SHA drift/,
  )
})

test('loader exposes only the shard bytes it hashed when a new copy arrives during the read', (t) => {
  const data = fixture(t)
  const path = join(data.directory, 'catalog.phase1.json')
  const read = fs.readFileSync
  let replaced = false
  t.after(() => {
    fs.readFileSync = read
    syncBuiltinESMExports()
  })
  fs.readFileSync = (file, ...args) => {
    const bytes = read(file, ...args)
    if (file === path && !replaced) {
      replaced = true
      const shard = JSON.parse(bytes)
      shard.entries[0].module = 'replacement'
      writeFileSync(path, JSON.stringify(shard))
    }
    return bytes
  }
  syncBuiltinESMExports()
  const catalog = loadPhaseLoreCatalog({ manifestPath: data.manifestPath })
  assert.equal(catalog.entries.find((item) => item.phase === 'phase1').module, 'fixture')
  assert.equal(JSON.parse(read(path)).entries[0].module, 'replacement')
})

test('loader rejects a duplicate id across shards', (t) => {
  const fixtureData = fixture(t, {
    mutate: ({ directory }) => {
      const path = join(directory, 'catalog.phase1.json')
      const shard = JSON.parse(readFileSync(path, 'utf8'))
      shard.entries[0].id = 'fixture-lore'
      writeFileSync(path, `${JSON.stringify(shard, null, 2)}\n`)
      const manifestPath = join(directory, 'catalog.json')
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
      manifest.shards[1].sha256 = digest(path)
      writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
    },
  })
  assert.throws(
    () => loadPhaseLoreCatalog({ manifestPath: fixtureData.manifestPath }),
    /duplicate catalog id/,
  )
})

test('loader rejects a shard whose declared phase does not match', (t) => {
  const fixtureData = fixture(t, {
    mutate: ({ directory }) => {
      const path = join(directory, 'catalog.phase1.json')
      const shard = JSON.parse(readFileSync(path, 'utf8'))
      shard.phase = 'lore'
      writeFileSync(path, `${JSON.stringify(shard, null, 2)}\n`)
      const manifestPath = join(directory, 'catalog.json')
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
      manifest.shards[1].sha256 = digest(path)
      writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
    },
  })
  assert.throws(
    () => loadPhaseLoreCatalog({ manifestPath: fixtureData.manifestPath }),
    /shard phase mismatch/,
  )
})

test('loader rejects a missing shard and a manifest summary mismatch', (t) => {
  const missing = fixture(t, {
    mutate: ({ directory }) => {
      const manifestPath = join(directory, 'catalog.json')
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
      manifest.shards.pop()
      writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
    },
  })
  assert.throws(
    () => loadPhaseLoreCatalog({ manifestPath: missing.manifestPath }),
    /must declare four phase\/lore shards/,
  )

  const summary = fixture(t, {
    mutate: ({ directory }) => {
      const manifestPath = join(directory, 'catalog.json')
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
      manifest.summary.total = 3
      writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
    },
  })
  assert.throws(
    () => loadPhaseLoreCatalog({ manifestPath: summary.manifestPath }),
    /manifest summary total/,
  )
})
