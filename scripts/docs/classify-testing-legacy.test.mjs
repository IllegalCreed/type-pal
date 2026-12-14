import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { buildClassification, classifyPath } from './classify-testing-legacy.mjs'

test('legacy classification keeps agent provenance out of canonical target', () => {
  const migrated = classifyPath(
    'architecture-regression-lab-codex-r10-review.md',
    'document',
    'a'.repeat(64),
    {
      movedTo:
        'archive/architecture-regression-lab/architecture-regression-lab-codex-r10-review.md',
      canonicalTarget: 'archive/architecture-regression-lab-history.md',
    },
  )
  assert.equal(migrated.provenance, 'Codex')
  assert.equal(migrated.disposition, 'migrated')
  assert.equal(migrated.canonicalTarget, 'archive/architecture-regression-lab-history.md')
  assert.doesNotMatch(migrated.canonicalTarget, /codex/i)
})

test('unmigrated files are classified by domain and capability', () => {
  const result = classifyPath('battle-host-refactor-mutants.mjs', 'tool', 'b'.repeat(64))
  assert.equal(result.domain, 'runtime')
  assert.equal(result.module, 'battle')
  assert.equal(result.disposition, 'retain-legacy')
})

test('a classification uses the closeout plan belonging to the supplied testing root', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'type-pal-legacy-classification-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const path = 'battle-observer-review-fixture.md'
  const leaf = 'archive/migrations/legacy-full-closeout-plan.json'
  mkdirSync(join(root, 'archive/migrations'), { recursive: true })
  writeFileSync(join(root, path), '# Observer disposition\n')
  writeFileSync(
    join(root, 'legacy-flat.json'),
    JSON.stringify({ entries: [{ path, kind: 'document' }] }),
  )
  writeFileSync(
    join(root, leaf),
    JSON.stringify({
      entries: [
        {
          path,
          resolution: 'retain-legacy-with-stopline',
          reason: 'Retain the source transcript',
          stopLine: 'Historical observation only',
        },
      ],
    }),
  )
  const [entry] = buildClassification(root).entries
  assert.equal(entry.classificationBasis, 'legacy-full-closeout-review')
  assert.equal(entry.canonicalTarget, leaf)
  assert.equal(entry.stopLine, 'Historical observation only')
})

test('a linked classifier CLI writes the classification next to its own manifest', (t) => {
  const project = mkdtempSync(join(tmpdir(), 'legacy-cli-'))
  t.after(() => rmSync(project, { recursive: true, force: true }))
  const root = join(project, 'docs/testing')
  const tool = join(project, 'scripts/docs/classify-testing-legacy.mjs')
  const linked = join(project, 'run.mjs')
  mkdirSync(root, { recursive: true })
  mkdirSync(join(project, 'scripts/docs'), { recursive: true })
  copyFileSync(fileURLToPath(new URL('./classify-testing-legacy.mjs', import.meta.url)), tool)
  symlinkSync(tool, linked)
  writeFileSync(join(root, 'legacy-flat.json'), JSON.stringify({ entries: [], retired: [] }))
  const result = spawnSync(process.execPath, [linked], { cwd: project, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stderr, '')
  assert.match(result.stdout, /classification written: 0 entries/)
  const output = JSON.parse(readFileSync(join(root, 'legacy-flat-classification.json'), 'utf8'))
  assert.deepEqual(output.entries, [])
})
