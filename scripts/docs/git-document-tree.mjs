import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'

export const gitBlobObjectId = (bytes) =>
  createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')
/** Index one immutable Git commit and give callers copies of its ordinary blobs. */
export function loadGitDocumentTree(root, revision, requiredPaths) {
  assert(/^[a-f\d]{40}$/u.test(revision), 'document location: fixed commit required')
  // Local refs/replace must not redirect admitted commit, tree or blob identities.
  const env = { ...process.env, GIT_NO_REPLACE_OBJECTS: '1' }
  const run = (args) => execFileSync('git', args, { cwd: root, env, maxBuffer: 32 * 1024 * 1024 })
  assert.equal(
    run(['cat-file', '-t', revision]).toString().trim(),
    'commit',
    'document location: source revision is not a commit',
  )
  const entries = new Map()
  const tree = run(['ls-tree', '-rlz', '--full-tree', revision])
  for (const row of new TextDecoder('utf-8', { fatal: true }).decode(tree).split('\0')) {
    if (!row) continue
    const match = /^(\d{6}) (\w+) ([a-f\d]{40}) +(-|\d+)\t(.+)$/su.exec(row)
    assert(match && !entries.has(match[5]), 'document location: invalid fixed tree')
    entries.set(match[5], {
      mode: match[1],
      type: match[2],
      object: match[3],
      bytes: match[4] === '-' ? undefined : Number(match[4]),
    })
  }
  const cache = new Map()
  const blobLimit = 32 * 1024 * 1024,
    cacheLimit = 128 * 1024 * 1024,
    cacheCountLimit = 4096,
    batchCountLimit = 512
  let cachedBytes = 0
  const remember = (object, bytes) => {
    while (cache.size >= cacheCountLimit || cachedBytes + bytes.length > cacheLimit) {
      const oldest = cache.keys().next().value
      cachedBytes -= cache.get(oldest).length
      cache.delete(oldest)
    }
    cache.set(object, bytes)
    cachedBytes += bytes.length
  }
  const batch = (wanted) => {
    if (!wanted.length) return
    const result = spawnSync('git', ['cat-file', '--batch'], {
      cwd: root,
      env,
      input: `${wanted.map((entry) => entry.object).join('\n')}\n`,
      stdio: ['pipe', 'pipe', 'pipe'],
      maxBuffer: blobLimit + batchCountLimit * 128,
    })
    assert(
      !result.error && !result.signal && result.status === 0 && result.stderr.length === 0,
      'document location: fixed Git batch failed or emitted diagnostics',
    )
    let offset = 0
    for (const entry of wanted) {
      const end = result.stdout.indexOf(10, offset)
      const header =
        end >= 0 &&
        /^([a-f\d]{40}) blob (0|[1-9]\d*)$/u.exec(result.stdout.subarray(offset, end).toString())
      assert(
        header && header[1] === entry.object,
        'document location: fixed Git batch framing/object differs',
      )
      const length = Number(header[2])
      assert(
        Number.isSafeInteger(length) && length <= blobLimit && length === entry.bytes,
        'document location: fixed Git batch extent differs',
      )
      const bytes = result.stdout.subarray(end + 1, end + 1 + length)
      assert(
        bytes.length === length && result.stdout[end + 1 + length] === 10,
        'document location: fixed Git batch payload truncated',
      )
      assert.equal(
        gitBlobObjectId(bytes),
        entry.object,
        'document location: fixed Git batch content drift',
      )
      remember(entry.object, Buffer.from(bytes))
      offset = end + 2 + length
    }
    assert.equal(offset, result.stdout.length, 'document location: trailing Git batch payload')
  }
  // Only this admitted manifest's mandatory reads are prefetched. Bound both
  // retained bytes and each subprocess; unrelated paths still use the lazy read.
  const prefetch = (paths) => {
    const wanted = new Map()
    let prefetchedBytes = 0
    for (const path of paths) {
      const entry = entries.get(path)
      if (
        entry?.mode !== '100644' ||
        entry.type !== 'blob' ||
        wanted.has(entry.object) ||
        wanted.size >= cacheCountLimit ||
        !Number.isSafeInteger(entry.bytes) ||
        entry.bytes < 0 ||
        entry.bytes > blobLimit ||
        prefetchedBytes + entry.bytes > cacheLimit
      )
        continue
      wanted.set(entry.object, entry)
      prefetchedBytes += entry.bytes
    }
    let pending = [],
      pendingBytes = 0
    for (const entry of wanted.values()) {
      if (cache.has(entry.object)) {
        const bytes = cache.get(entry.object)
        cache.delete(entry.object)
        cache.set(entry.object, bytes)
        continue
      }
      if (pending.length === batchCountLimit || pendingBytes + entry.bytes > blobLimit) {
        batch(pending)
        pending = []
        pendingBytes = 0
      }
      pending.push(entry)
      pendingBytes += entry.bytes
    }
    batch(pending)
  }
  prefetch(requiredPaths)
  const read = (path) => {
    const entry = entries.get(path)
    if (!entry) return undefined
    assert(entry.mode === '100644' && entry.type === 'blob', `nonordinary source: ${path}`)
    if (!cache.has(entry.object)) {
      const bytes = run(['cat-file', 'blob', entry.object])
      assert.equal(gitBlobObjectId(bytes), entry.object, `fixed source object drift: ${path}`)
      remember(entry.object, bytes)
    }
    return Buffer.from(cache.get(entry.object))
  }
  return { entries, read, prefetch }
}
