import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, join } from 'node:path'
import { test } from 'node:test'
import { setTimeout } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import {
  documentRegistryLimit,
  loadDocumentRegistry,
  writeDocumentRegistry,
} from './document-registry.mjs'
import {
  assertRegistryConsumersReject,
  readRegistryJson,
  registryPackageFixture,
  writeRegistryJson,
} from './document-registry.test-support.mjs'

const modulePath = fileURLToPath(new URL('./document-registry.mjs', import.meta.url))
const digest = (value) => createHash('sha256').update(value).digest('hex')

function packageBytes(f) {
  return [
    f.manifestPath,
    ...readRegistryJson(f.manifestPath).shards.map((s) => join(dirname(f.manifestPath), s.path)),
  ].map((path) => [path, readFileSync(path).toString('base64')])
}

test('v2 roundtrip preserves native optional absence, false flags, keys and global order', (t) => {
  const f = registryPackageFixture(t)
  const loaded = loadDocumentRegistry(f)
  assert.equal(JSON.stringify(loaded.registry.entries), JSON.stringify(f.entries))
  assert.equal(Object.hasOwn(loaded.registry.entries[0], 'templateVersion'), false)
  loaded.registry.scopeNote = 'intentional caller update'
  const next = writeDocumentRegistry(loaded)
  assert.equal(JSON.stringify(next.registry.entries), JSON.stringify(f.entries))
  assert.equal(next.registry.scopeNote, 'intentional caller update')
  for (const input of next.loadedSource.files) {
    const bytes = readFileSync(input.path)
    assert(bytes.length < documentRegistryLimit)
    assert.equal(digest(bytes), input.sha256)
    const formatted = execFileSync(
      process.execPath,
      [
        createRequire(import.meta.url).resolve('@biomejs/biome/bin/biome'),
        'format',
        '--stdin-file-path',
        input.path,
      ],
      { input: bytes, encoding: 'utf8' },
    )
    assert.equal(formatted, bytes.toString('utf8'))
  }
  assert.equal(existsSync(`${f.manifestPath}.lock`), false)
})

test('writer rejects forged tokens, external source edits and reused stale snapshots without publication', (t) => {
  const f = registryPackageFixture(t)
  const first = loadDocumentRegistry(f)
  const stale = loadDocumentRegistry(f)
  const before = packageBytes(f)
  assert.throws(() => {
    first.loadedSource.files[0].sha256 = '0'.repeat(64)
  }, TypeError)
  assert.throws(() => {
    first.loadedSource.files.push({})
  }, TypeError)
  assert.throws(
    () =>
      writeDocumentRegistry({ registry: first.registry, loadedSource: { ...first.loadedSource } }),
    /public loader/,
  )
  assert.deepEqual(packageBytes(f), before)
  writeFileSync(f.shardPath, `${readFileSync(f.shardPath)} `)
  const external = packageBytes(f)
  assert.throws(() => writeDocumentRegistry(first), /source-conflict/)
  assert.deepEqual(packageBytes(f), external)
  writeFileSync(f.shardPath, Buffer.from(before[1][1], 'base64'))
  first.registry.scopeNote = 'first successful update'
  writeDocumentRegistry(first)
  const published = packageBytes(f)
  stale.registry.scopeNote = 'must not overwrite first update'
  assert.throws(() => writeDocumentRegistry(stale), /source-conflict/)
  assert.deepEqual(packageBytes(f), published)
  assert.equal(loadDocumentRegistry(f).registry.scopeNote, 'first successful update')
  assert.equal(existsSync(`${f.manifestPath}.lock`), false)
})

test('oversized output fails before publication and releases only its own lock', (t) => {
  const f = registryPackageFixture(t)
  const loaded = loadDocumentRegistry(f),
    before = packageBytes(f)
  loaded.registry.scopeNote = 'x'.repeat(documentRegistryLimit)
  assert.throws(() => writeDocumentRegistry(loaded), /1 MiB|format failed/)
  assert.deepEqual(packageBytes(f), before)
  assert.equal(existsSync(`${f.manifestPath}.lock`), false)
})

const worker = `
const fs = await import('node:fs');
const { createRequire, syncBuiltinESMExports } = await import('node:module');
const require = createRequire(import.meta.url), mutable = require('node:fs');
const [modulePath, manifestPath, prefix, mode] = process.argv.slice(2);
const pause = (path) => { while (!fs.existsSync(path)) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10) };
let renameCount = 0;
const originalRename = mutable.renameSync;
mutable.renameSync = (...args) => {
  renameCount++;
  if ((mode === 'hold' && renameCount === 1) || (mode === 'interrupt' && renameCount === 2)) {
    fs.writeFileSync(prefix + '.publishing', String(renameCount));
    pause(prefix + '.continue');
  }
  return originalRename(...args);
};
syncBuiltinESMExports();
const { loadDocumentRegistry, writeDocumentRegistry } = await import(modulePath);
const loaded = loadDocumentRegistry({ manifestPath });
loaded.registry.scopeNote = prefix;
if (mode === 'interrupt') loaded.registry.entries[0].templateVersion = '1.0.0';
fs.writeFileSync(prefix + '.loaded', 'loaded');
pause(prefix + '.start');
try { writeDocumentRegistry(loaded); console.log('published'); }
catch (error) { console.error(error.message); process.exitCode = 1; }
`
function startWorker(t, f, name, mode) {
  const path = join(f.directory, `${name}.mjs`),
    prefix = join(f.directory, name)
  writeFileSync(path, worker)
  const child = spawn(process.execPath, [path, modulePath, f.manifestPath, prefix, mode])
  let stdout = '',
    stderr = ''
  let spawnError
  child.on('error', (error) => {
    spawnError = error
  })
  child.stdout.on('data', (bytes) => {
    stdout += bytes
  })
  child.stderr.on('data', (bytes) => {
    stderr += bytes
  })
  const done = new Promise((resolve) =>
    child.once('close', (code, signal) =>
      resolve(
        spawnError
          ? { code, signal, stdout, stderr, spawnError }
          : { code, signal, stdout, stderr },
      ),
    ),
  )
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
    await done
  })
  return { child, prefix, done }
}
async function waitFile(path) {
  const deadline = Date.now() + 10_000
  while (!existsSync(path) && Date.now() < deadline) await setTimeout(10)
  assert(existsSync(path), `worker did not reach ${path}`)
}
const release = (prefix, suffix) => writeFileSync(`${prefix}.${suffix}`, 'continue')

test('two actual writer processes loaded from one source serialize and cannot lose the first update', async (t) => {
  const f = registryPackageFixture(t),
    a = startWorker(t, f, 'writer-a', 'hold'),
    b = startWorker(t, f, 'writer-b', 'normal')
  await Promise.all([waitFile(`${a.prefix}.loaded`), waitFile(`${b.prefix}.loaded`)])
  release(a.prefix, 'start')
  await waitFile(`${a.prefix}.publishing`)
  assert.throws(() => loadDocumentRegistry(f), /busy/)
  release(b.prefix, 'start')
  const rejected = await b.done
  assert.equal(rejected.code, 1)
  assert.equal(rejected.signal, null)
  assert.match(rejected.stderr, /writer busy/)
  release(a.prefix, 'continue')
  assert.deepEqual(await a.done, { code: 0, signal: null, stdout: 'published\n', stderr: '' })
  assert.equal(loadDocumentRegistry(f).registry.scopeNote, a.prefix)
})

test('actual mid-publication SIGKILL retains lock, every previous byte and recovery hashes; consumers fail closed', async (t) => {
  const f = registryPackageFixture(t),
    before = packageBytes(f),
    a = startWorker(t, f, 'interrupted', 'interrupt')
  await waitFile(`${a.prefix}.loaded`)
  release(a.prefix, 'start')
  await waitFile(`${a.prefix}.publishing`)
  a.child.kill('SIGKILL')
  assert.equal((await a.done).signal, 'SIGKILL')
  assert.deepEqual(readFileSync(f.manifestPath).toString('base64'), before[0][1])
  assert.notEqual(readFileSync(f.shardPath).toString('base64'), before[1][1])
  const oldManifest = JSON.parse(Buffer.from(before[0][1], 'base64'))
  assert.notEqual(digest(readFileSync(f.shardPath)), oldManifest.shards[0].sha256)
  const mixed = registryPackageFixture(t)
  for (const [path] of before) cpSync(path, join(dirname(mixed.manifestPath), basename(path)))
  assertRegistryConsumersReject(mixed, /shard SHA drift/)
  const lock = `${f.manifestPath}.lock`,
    recovery = readRegistryJson(join(lock, 'recovery.json'))
  assert.equal(recovery.token, readRegistryJson(join(lock, 'owner.json')).token)
  assert.equal(recovery.publicationOrder.at(-1), f.manifestPath)
  for (const [path, bytes] of before) {
    const retained = recovery.previous.find((item) => item.path === path)
    assert(retained)
    const old = readFileSync(join(lock, retained.retainedPath))
    assert.equal(old.toString('base64'), bytes)
    assert.equal(digest(old), retained.sha256)
  }
  assertRegistryConsumersReject(f, /busy or interrupted/)
  assert.equal(existsSync(lock), true)
  // No automatic stale-lock cleanup, even if a retained owner PID is no longer alive.
  const owner = readRegistryJson(join(lock, 'owner.json'))
  owner.pid = -1
  writeRegistryJson(join(lock, 'owner.json'), owner)
  assert.throws(() => loadDocumentRegistry(f), /busy or interrupted/)
  assert.equal(existsSync(lock), true)
})
