import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { summarizeDocumentRegistry } from './document-registry.mjs'
import {
  assertRegistryConsumersReject,
  readRegistryJson,
  registryEntry,
  registryPackageFixture,
  writeRegistryJson,
} from './document-registry.test-support.mjs'

const modulePath = fileURLToPath(new URL('./document-registry.mjs', import.meta.url))

test('summary counts treat inherited property names as untrusted data without granting docType validity', () => {
  const entries = ['constructor', '__proto__', 'toString'].map((docType) => ({
    ...registryEntry('docs/ops/input.md'),
    docType,
  }))
  const summary = summarizeDocumentRegistry(entries)
  for (const docType of ['constructor', '__proto__', 'toString']) {
    assert.equal(Object.hasOwn(summary.byType, docType), true)
    assert.equal(summary.byType[docType], 1)
  }
})

const corruptions = [
  ['missing shard', /ENOENT.*document-registry\.ops\.json/, (f) => rmSync(f.shardPath)],
  [
    'changed bytes',
    /shard SHA drift/,
    (f) => writeFileSync(f.shardPath, `${readFileSync(f.shardPath)} `),
  ],
  [
    'forged descriptor hash',
    /shard SHA drift/,
    (f) => {
      const m = readRegistryJson(f.manifestPath)
      m.shards[0].sha256 = '0'.repeat(64)
      writeRegistryJson(f.manifestPath, m)
    },
  ],
  [
    'forged count',
    /descriptor total mismatch/,
    (f) => {
      const m = readRegistryJson(f.manifestPath)
      m.shards[0].total++
      writeRegistryJson(f.manifestPath, m)
    },
  ],
  [
    'forged summary',
    /summary mismatch/,
    (f) => {
      const m = readRegistryJson(f.manifestPath)
      m.summary.byType['guide-runbook']++
      writeRegistryJson(f.manifestPath, m)
    },
  ],
  [
    'duplicate position',
    /duplicate position 0/,
    (f) =>
      f.mutateShard((s) => {
        s.positions[1] = s.positions[0]
      }),
  ],
  [
    'missing position',
    /missing global positions/,
    (f) => {
      f.mutateShard((s) => {
        s.positions.pop()
        s.entries.pop()
      })
      const m = readRegistryJson(f.manifestPath)
      m.shards[0].total--
      writeRegistryJson(f.manifestPath, m)
    },
  ],
  ...[-1, 0.5, 3].map((position) => [
    `invalid position ${position}`,
    /position out of range/,
    (f) =>
      f.mutateShard((s) => {
        s.positions[0] = position
      }),
  ]),
  [
    'shard phase drift',
    /shard phase mismatch/,
    (f) =>
      f.mutateShard((s) => {
        s.phase = 'testing'
      }),
  ],
  [
    'entry phase drift',
    /entry phase mismatch/,
    (f) =>
      f.mutateShard((s) => {
        s.entries[0].phase = 'testing'
      }),
  ],
  [
    'duplicate document path',
    /duplicate document path: docs\/ops\/one\.md/,
    (f) =>
      f.mutateShard((s) => {
        s.entries[1].path = s.entries[0].path
      }),
  ],
  [
    'missing native field',
    /missing native reviewRecord/,
    (f) =>
      f.mutateShard((s) => {
        delete s.entries[0].reviewRecord
      }),
  ],
  [
    'duplicate shard alias',
    /duplicate shard path/,
    (f) => {
      const m = readRegistryJson(f.manifestPath)
      m.shards.push({ ...m.shards[0], key: 'alias' })
      writeRegistryJson(f.manifestPath, m)
    },
  ],
  ...[
    '../document-registry.ops.json',
    '/tmp/document-registry.ops.json',
    'sub/document-registry.ops.json',
    'sub\\document-registry.ops.json',
  ].map((path) => [
    `unsafe path ${path}`,
    /unsafe shard path/,
    (f) => {
      const m = readRegistryJson(f.manifestPath)
      m.shards[0].path = path
      writeRegistryJson(f.manifestPath, m)
    },
  ]),
  [
    'symlink shard',
    /ELOOP.*document-registry\.ops\.json/,
    (f) => {
      const bytes = readFileSync(f.shardPath)
      rmSync(f.shardPath)
      const outside = join(f.directory, 'outside.json')
      writeFileSync(outside, bytes)
      symlinkSync(outside, f.shardPath)
    },
  ],
  [
    'flat v1 live source',
    /live loader requires schemaVersion 2/,
    (f) => writeRegistryJson(f.manifestPath, { schemaVersion: 1, entries: f.entries }),
  ],
  [
    'duplicate decoded key',
    /duplicate decoded key/,
    (f) => {
      const raw = readFileSync(f.manifestPath, 'utf8')
      writeFileSync(
        f.manifestPath,
        raw.replace('"schemaVersion": 2', '"schemaVersion": 2, "schema\\u0056ersion": 2'),
      )
    },
  ],
  [
    'invalid UTF8',
    /invalid UTF8 bytes/,
    (f) =>
      writeFileSync(
        f.manifestPath,
        Buffer.concat([readFileSync(f.manifestPath), Buffer.from([0xff])]),
      ),
  ],
]
for (const [name, expected, mutate] of corruptions)
  test(`both real consumers reject ${name} before accepting a logical registry`, (t) => {
    const f = registryPackageFixture(t)
    mutate(f)
    assertRegistryConsumersReject(f, expected)
  })

test('a named pipe presented as a registry shard is rejected without waiting for a writer', (t) => {
  const f = registryPackageFixture(t)
  rmSync(f.shardPath)
  execFileSync('mkfifo', [f.shardPath])
  const loader = `
    const { loadDocumentRegistry } = await import(process.argv[1])
    console.log('enter registry loader')
    loadDocumentRegistry({ manifestPath: process.argv[2] })
  `
  const result = spawnSync(
    process.execPath,
    ['--input-type=module', '-e', loader, modulePath, f.manifestPath],
    { encoding: 'utf8', timeout: 5000 },
  )
  assert.equal(result.stdout, 'enter registry loader\n')
  assert.equal(result.error, undefined)
  assert.equal(result.status, 1)
  assert.match(result.stderr, /ordinary file required: .*document-registry\.ops\.json/)
  assert.equal(existsSync(`${f.manifestPath}.lock`), false)
})
