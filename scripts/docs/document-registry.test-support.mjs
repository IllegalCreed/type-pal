import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { installHistoricalLocationFixture } from './document-location.test-support.mjs'
import { loadDocumentRegistry, summarizeDocumentRegistry } from './document-registry.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const digest = (value) => createHash('sha256').update(value).digest('hex')
export const readRegistryJson = (path) => JSON.parse(readFileSync(path, 'utf8'))
export const writeRegistryJson = (path, value) =>
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`)

// Owned temporary docs schema fixtures only; never used by registry CLI consumers.
export function saveDocumentRegistryFixture(directory, entries) {
  const manifestPath = join(directory, 'docs/phase-governance/document-registry.json')
  mkdirSync(dirname(manifestPath), { recursive: true })
  const phases = [...new Set(entries.map((entry) => entry.phase))]
  if (!phases.length) phases.push('ops')
  const shards = phases.map((phase) => {
    const path = `document-registry.${phase}.json`
    const positions = entries.flatMap((entry, index) => (entry.phase === phase ? [index] : []))
    const bytes = `${JSON.stringify({ schemaVersion: 1, phase, positions, entries: positions.map((index) => entries[index]) }, null, 2)}
`
    writeFileSync(join(dirname(manifestPath), path), bytes)
    return {
      key: phase,
      phase,
      path,
      total: positions.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    }
  })
  writeFileSync(
    manifestPath,
    `${JSON.stringify({ schemaVersion: 2, storageProducer: 'owned-test-fixture', summary: summarizeDocumentRegistry(entries), shards }, null, 2)}
`,
  )
  return manifestPath
}

export const registryEntry = (path, phase = 'ops') => ({
  path,
  phase,
  docType: 'guide-runbook',
  templateId: 'guide-runbook-v1',
  templateCompliance: 'needs-migration',
  reviewStatus: 'partial-review-unknown',
  reviewRecord: 'fixture.json',
})
export function registryPackageFixture(t) {
  const directory = realpathSync(mkdtempSync('/tmp/type-pal-registry-storage-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const entries = [
    registryEntry('docs/ops/one.md'),
    registryEntry('docs/ops/two.md'),
    registryEntry('docs/phase2/three.md', 'phase2'),
  ]
  Object.assign(entries[0], {
    artifactOnly: true,
    historyOverlay: false,
    retentionException: { reason: 'fixture native object' },
  })
  const manifestPath = saveDocumentRegistryFixture(directory, entries)
  const shardPath = join(dirname(manifestPath), 'document-registry.ops.json')
  const mutateShard = (mutate) => {
    const shard = readRegistryJson(shardPath)
    mutate(shard)
    writeRegistryJson(shardPath, shard)
    const manifest = readRegistryJson(manifestPath)
    manifest.shards[0].sha256 = digest(readFileSync(shardPath))
    writeRegistryJson(manifestPath, manifest)
  }
  return { directory, entries, manifestPath, shardPath, mutateShard }
}
export function assertRegistryConsumersReject(f, expected) {
  assert.throws(() => loadDocumentRegistry(f), expected)
  cpSync(join(root, 'scripts/docs'), join(f.directory, 'scripts/docs'), { recursive: true })
  installHistoricalLocationFixture(f.directory)
  execFileSync('git', ['init', '-q'], { cwd: f.directory })
  for (const name of ['check-content-review', 'report-governance-progress']) {
    const result = spawnSync(process.execPath, [`scripts/docs/${name}.mjs`], {
      cwd: f.directory,
      encoding: 'utf8',
    })
    assert.equal(result.error, undefined)
    assert.equal(result.status, 1, result.stdout + result.stderr)
    assert.match(result.stderr, expected)
  }
}
