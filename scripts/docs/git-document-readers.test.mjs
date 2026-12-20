import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs, { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { test } from 'node:test'
import { readPinnedGitDocuments } from './git-document-batch.mjs'
import { readGitDocumentSource } from './git-document-source.mjs'
import { loadGitDocumentTree } from './git-document-tree.mjs'

function gitFixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'type-pal-git-document-source-'))
  t.after(() => rmSync(root, { recursive: true }))
  mkdirSync(join(root, 'docs'))
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
  git('init', '-q')
  const commit = () => {
    git(
      '-c',
      'user.name=Fixture',
      '-c',
      'user.email=fixture@example.invalid',
      'commit',
      '-qm',
      'pin',
    )
    return git('rev-parse', 'HEAD')
  }
  return { root, git, commit }
}

function pinDocument(t, path, bytes) {
  const { root, git, commit } = gitFixture(t)
  writeFileSync(join(root, path), bytes)
  git('-c', 'core.autocrlf=false', 'add', '--', path)
  return {
    root,
    git,
    commit,
    pin: {
      path,
      gitObject: git('rev-parse', `:${path}`),
      revision: commit(),
      sha256: createHash('sha256').update(bytes).digest('hex'),
    },
  }
}

test('the frozen JSON source requires an ordinary Git file even when another entry has the same blob', (t) => {
  const { root, git, commit } = gitFixture(t)
  const bytes = '{"note":"固定来源"}\n'
  const ordinary = 'docs/fixed.json'
  const linked = 'docs/linked.json'
  writeFileSync(join(root, ordinary), bytes)
  git('-c', 'core.autocrlf=false', 'add', '--', ordinary)
  const object = git('rev-parse', `:${ordinary}`)
  git('update-index', '--add', '--cacheinfo', `120000,${object},${linked}`)
  const revision = commit()

  assert.deepEqual(readGitDocumentSource(root, { revision, path: ordinary }), {
    text: bytes,
    gitObject: object,
  })
  assert.equal(readGitDocumentSource(root, { revision, path: linked }), undefined)
})

test('the batch reader preserves the entire NUL-delimited Git path', (t) => {
  const bytes = Buffer.from('{"note":"包括制表符"}\n')
  const { root, pin } = pinDocument(t, 'docs/fixed\tpart.json', bytes)
  const read = readPinnedGitDocuments(root, [pin])
  assert.deepEqual(read(pin)?.buffer, bytes)
})

test('the batch reader releases its own scratch directory when opening the input fails', (t) => {
  const { root, pin } = pinDocument(t, 'docs/fixed.json', '{"note":"read failure"}\n')
  const open = fs.openSync
  let spool
  const injected = t.mock.method(fs, 'openSync', (file, flags, ...options) => {
    if (
      typeof file === 'string' &&
      basename(file) === 'objects.txt' &&
      flags === (fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW)
    ) {
      spool = dirname(file)
      rmSync(file)
    }
    return open(file, flags, ...options)
  })
  syncBuiltinESMExports()
  try {
    assert.throws(() => readPinnedGitDocuments(root, [pin]), { code: 'ENOENT' })
    assert.ok(spool, 'the batch reader must reach its owned input file')
    assert.equal(fs.existsSync(spool), false, 'owned Git input spool was left behind')
  } finally {
    injected.mock.restore()
    syncBuiltinESMExports()
    if (spool) rmSync(spool, { recursive: true, force: true })
  }
})

test('a local Git replacement must not substitute another commit for a fixed document', async (t) => {
  const bytes = Buffer.from('{"value":"published"}\n')
  const { root, pin, git, commit } = pinDocument(t, 'docs/entry.json', bytes)
  writeFileSync(join(root, pin.path), '{"value":"local"}\n')
  git('add', '--', pin.path)
  const local = commit()
  git('replace', pin.revision, local)
  assert.equal(git('rev-parse', `refs/replace/${pin.revision}`), local)
  await t.test('tree', () => {
    assert.deepEqual(loadGitDocumentTree(root, pin.revision, [pin.path]).read(pin.path), bytes)
  })
  await t.test('single source', () => {
    assert.equal(readGitDocumentSource(root, pin)?.text, bytes.toString())
  })
  await t.test('pinned batch', () => {
    assert.deepEqual(readPinnedGitDocuments(root, [pin])(pin)?.buffer, bytes)
  })
})

test('an unrelated filename with a newline cannot interrupt a fixed tree read', (t) => {
  const { root, git, commit } = gitFixture(t)
  const path = 'docs/source.json'
  writeFileSync(join(root, path), '{}')
  writeFileSync(join(root, 'two\nlines'), 'other path')
  git('add', '--', path, 'two\nlines')
  const tree = loadGitDocumentTree(root, commit(), [])
  assert.equal(tree.read(path)?.toString(), '{}')
  assert.equal(tree.read('two\nlines')?.toString(), 'other path')
  assert.equal(tree.read('two'), undefined)
})
