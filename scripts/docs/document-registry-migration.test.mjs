import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { frozenRegistrySource, loadDocumentRegistry } from './document-registry.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const modulePath = fileURLToPath(new URL('./document-registry.mjs', import.meta.url))
const digest = (value) => createHash('sha256').update(value).digest('hex')
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))

test('migration CLI reserves a writable exclusive mapping output before touching the frozen source', (t) => {
  const directory = mkdtempSync('/tmp/type-pal-registry-output-preflight-')
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const manifestPath = join(directory, 'document-registry.json')
  const source = execFileSync(
    'git',
    ['show', `${frozenRegistrySource.revision}:${frozenRegistrySource.path}`],
    { cwd: root },
  )
  const existing = join(directory, 'existing.json')
  writeFileSync(existing, 'immutable existing artifact')
  for (const mapping of [existing, join(directory, 'absent-parent', 'mapping.json')]) {
    writeFileSync(manifestPath, source)
    const result = spawnSync(
      process.execPath,
      [
        join(root, 'scripts/docs/migrate-document-registry.mjs'),
        '--manifest',
        manifestPath,
        '--mapping',
        mapping,
      ],
      { encoding: 'utf8' },
    )
    assert.equal(result.status, 1)
    assert.deepEqual(readFileSync(manifestPath), source)
    assert.equal(
      readdirSync(directory).filter((name) => /^document-registry\..+\.json$/.test(name)).length,
      0,
    )
    assert.equal(readFileSync(existing, 'utf8'), 'immutable existing artifact')
    assert.equal(existsSync(`${manifestPath}.lock`), false)
  }
})

test('fixed-source migration CLI preserves all 2374 native entries, metadata and order with an explicit mapping', (t) => {
  const directory = mkdtempSync('/tmp/type-pal-registry-frozen-migration-')
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const source = execFileSync(
    'git',
    ['show', `${frozenRegistrySource.revision}:${frozenRegistrySource.path}`],
    { cwd: root },
  )
  const manifestPath = join(directory, 'document-registry.json'),
    mappingPath = join(directory, 'mapping.json')
  writeFileSync(manifestPath, source)
  const cli = spawnSync(
    process.execPath,
    [
      join(root, 'scripts/docs/migrate-document-registry.mjs'),
      '--manifest',
      manifestPath,
      '--mapping',
      mappingPath,
    ],
    { encoding: 'utf8' },
  )
  assert.equal(cli.status, 0, cli.stderr)
  const original = JSON.parse(source),
    { registry } = loadDocumentRegistry({ manifestPath }),
    mapping = readJson(mappingPath)
  assert.equal(JSON.stringify(registry.entries), JSON.stringify(original.entries))
  for (const key of Object.keys(original).filter(
    (key) => !['schemaVersion', 'entries'].includes(key),
  ))
    assert.equal(JSON.stringify(registry[key]), JSON.stringify(original[key]), key)
  assert.equal(registry.generatedBy, 'scripts/docs/classify-governed-documents.mjs')
  assert.equal(registry.shards.length, 7)
  assert.equal(mapping.entries.length, 2374)
  assert(
    mapping.entries.every(
      (item, index) =>
        item.nativeEqual &&
        item.sourceIndex === index &&
        item.sourceObjectSha256 === digest(JSON.stringify(original.entries[index])),
    ),
  )
  assert(mapping.nativeMetadata.every((item) => item.nativeEqual))
  assert.equal(mapping.nonAuthorReviewer, false)
  const before = readFileSync(manifestPath)
  const repeat = spawnSync(
    process.execPath,
    [
      join(root, 'scripts/docs/migrate-document-registry.mjs'),
      '--manifest',
      manifestPath,
      '--mapping',
      join(directory, 'second.json'),
    ],
    { encoding: 'utf8' },
  )
  assert.equal(repeat.status, 1)
  assert.match(repeat.stderr, /frozen v1 source SHA mismatch/)
  assert.deepEqual(readFileSync(manifestPath), before)
})

test('migration mapping stays bound to its published snapshot when a second real writer publishes after release', (t) => {
  const directory = mkdtempSync('/tmp/type-pal-registry-mapping-race-')
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const manifestPath = join(directory, 'document-registry.json')
  const mappingPath = join(directory, 'mapping.json')
  const original = execFileSync(
    'git',
    ['show', `${frozenRegistrySource.revision}:${frozenRegistrySource.path}`],
    { cwd: root },
  )
  writeFileSync(manifestPath, original)
  const childCode = `
    import { createRequire, syncBuiltinESMExports } from 'node:module';
    import { spawnSync } from 'node:child_process';
    const fs = createRequire(import.meta.url)('node:fs');
    const [modulePath, manifestPath, mappingPath] = process.argv.slice(2);
    const originalRemove = fs.rmSync;
    let intervened = false;
    fs.rmSync = (path, options) => {
      originalRemove(path, options);
      if (path === manifestPath + '.lock' && !intervened) {
        intervened = true;
        const code = "const {loadDocumentRegistry,writeDocumentRegistry}=await import(process.argv[1]);const loaded=loadDocumentRegistry({manifestPath:process.argv[2]});loaded.registry.entries.reverse();writeDocumentRegistry(loaded);";
        const other = spawnSync(process.execPath, ['--input-type=module', '-e', code, modulePath, manifestPath], {encoding:'utf8'});
        if (other.status !== 0) throw new Error(other.stderr);
      }
    };
    syncBuiltinESMExports();
    const {migrateFrozenDocumentRegistry} = await import(modulePath);
    const {mapping} = migrateFrozenDocumentRegistry({manifestPath});
    fs.writeFileSync(mappingPath, JSON.stringify(mapping));
    if (!intervened) throw new Error('release interposition did not run');
  `
  const childPath = join(directory, 'migration-race.mjs')
  writeFileSync(childPath, childCode)
  const result = spawnSync(process.execPath, [childPath, modulePath, manifestPath, mappingPath], {
    encoding: 'utf8',
  })
  assert.equal(result.status, 0, result.stderr)
  const source = JSON.parse(original),
    mapping = readJson(mappingPath),
    live = loadDocumentRegistry({ manifestPath })
  assert.equal(live.registry.entries[0].path, source.entries.at(-1).path)
  const phaseIndex = new Map()
  for (const [sourceIndex, originalEntry] of source.entries.entries()) {
    const targetIndex = phaseIndex.get(originalEntry.phase) ?? 0
    assert.equal(mapping.entries[sourceIndex].targetIndex, targetIndex)
    phaseIndex.set(originalEntry.phase, targetIndex + 1)
  }
  const oldOps = mapping.targets.find((file) => file.path.endsWith('document-registry.ops.json'))
  assert.notEqual(digest(readFileSync(oldOps.path)), oldOps.sha256)
})
