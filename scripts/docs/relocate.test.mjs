import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  linkSync,
  lstatSync,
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
import {
  applyRelocation,
  digest,
  rewriteLinks,
  rewriteRepositoryPaths,
  validateMoves,
} from './relocate.mjs'

test('relocation CLI performs the dry run and explicit write through a checkout alias', (t) => {
  const temporary = mkdtempSync(join(tmpdir(), 'type-pal-doc-move-cli-'))
  t.after(() => rmSync(temporary, { recursive: true, force: true }))
  const checkout = join(temporary, 'owned-checkout')
  const alias = join(temporary, 'checkout-alias')
  mkdirSync(join(checkout, 'scripts/docs'), { recursive: true })
  for (const name of ['relocate.mjs', 'markdown.mjs']) {
    cpSync(new URL(`./${name}`, import.meta.url), join(checkout, 'scripts/docs', name))
  }
  symlinkSync(checkout, alias, 'dir')
  const body = '# Owned document\n'
  const from = 'source.md'
  const to = 'archive/destination.md'
  writeFileSync(join(checkout, from), body)
  writeFileSync(
    join(checkout, 'plan.json'),
    JSON.stringify({
      entries: [{ from, to, sha256: digest(body) }],
    }),
  )
  const run = (...flags) => {
    const result = spawnSync(
      process.execPath,
      [join(alias, 'scripts/docs/relocate.mjs'), 'plan.json', ...flags],
      { cwd: checkout, encoding: 'utf8', timeout: 5000 },
    )
    assert.equal(result.error, undefined)
    assert.equal(result.status, 0, result.stderr)
    assert.equal(result.stderr, '')
    assert.ok(result.stdout, 'the command must report an actual relocation result')
    return JSON.parse(result.stdout)
  }
  assert.deepEqual(run(), { mode: 'dry-run', files: 1, moved: 1 })
  assert.equal(readFileSync(join(checkout, from), 'utf8'), body)
  assert.equal(existsSync(join(checkout, to)), false)
  assert.deepEqual(run('--write'), { mode: 'write', files: 1, moved: 1 })
  assert.equal(existsSync(join(checkout, from)), false)
  assert.equal(readFileSync(join(checkout, to), 'utf8'), body)
})

test('relocation edits only destinations, preserving formula text, labels, titles and code', () => {
  const input =
    '# Audit\n`trail[m](=leader+offset)`\n[label [nested]](../b.md#proof "Evidence")\n![图](<../asset image.png>)\n```md\n[example](../old.md)\n```\n'
  const out = rewriteLinks(
    input,
    'docs/old/a.md',
    'docs/archive/a.md',
    new Map([['docs/b.md', 'docs/specs/b.md']]),
  )
  assert.equal(out, input.replace('../b.md#proof', '../specs/b.md#proof'))
})

test('reference definitions are rewritten once and keep explanation and all usages', () => {
  const input = '[ref]: old.md "Title"\n[one][ref] [ref][] [ref]\n'
  assert.equal(
    rewriteLinks(input, 'docs/a.md', 'docs/new/a.md', new Map([['docs/old.md', 'docs/b.md']])),
    '[ref]: ../b.md "Title"\n[one][ref] [ref][] [ref]\n',
  )
})

test('repository paths update once and preserve Git historical object identities', () => {
  const map = new Map([
    ['docs/a.md', 'docs/archive/a.md'],
    ['docs/folder', 'docs/archive/folder'],
  ])
  assert.equal(
    rewriteRepositoryPaths(
      'docs/a.md:15; f1466374^:docs/a.md; docs/a.md.bak; docs/folder/x.md',
      map,
    ),
    'docs/archive/a.md:15; f1466374^:docs/a.md; docs/a.md.bak; docs/archive/folder/x.md',
  )
})

test('unsafe, colliding and overlapping paths fail before writes', (t) => {
  for (const path of ['/docs/a.md', 'docs\\a.md', 'docs//a.md', 'docs/.git/a.md', 'docs/../a.md']) {
    assert.throws(() => validateMoves([{ from: path, to: 'docs/b.md' }]), /Unsafe/)
    assert.throws(() => validateMoves([{ from: 'docs/a.md', to: path }]), /Unsafe/)
  }
  assert.throws(
    () =>
      validateMoves([
        { from: 'docs/a.md', to: 'docs/b.md' },
        { from: 'docs/c.md', to: 'docs/b.md' },
      ]),
    /Duplicate/,
  )
  const dir = mkdtempSync(join(tmpdir(), 'type-pal-doc-move-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, 'a.md'), 'original')
  writeFileSync(join(dir, 'b.md'), 'other')
  const entries = [
    { from: 'a.md', to: 'next/a.md', sha256: digest('original') },
    { from: 'b.md', to: 'next/b.md', sha256: digest('stale') },
  ]
  assert.throws(
    () => applyRelocation(dir, entries, new Map(), { write: true }),
    /changed since planning/,
  )
  assert.equal(readFileSync(join(dir, 'a.md'), 'utf8'), 'original')
  assert.equal(existsSync(join(dir, 'next/a.md')), false)
})

test('dry-run preserves files and write keeps every payload while rebasing links', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'type-pal-doc-move-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, 'a.md'), '[b](b.md)')
  writeFileSync(join(dir, 'b.md'), 'history [5] (=value)')
  const entries = [
    { from: 'a.md', to: 'archive/a.md', sha256: digest('[b](b.md)') },
    { from: 'b.md', to: 'b.md', sha256: digest('history [5] (=value)') },
  ]
  applyRelocation(dir, entries, new Map(entries.map((entry) => [entry.from, entry.to])))
  assert.equal(existsSync(join(dir, 'archive/a.md')), false)
  applyRelocation(dir, entries, new Map(entries.map((entry) => [entry.from, entry.to])), {
    write: true,
  })
  assert.equal(readFileSync(join(dir, 'archive/a.md'), 'utf8'), '[b](../b.md)')
  assert.equal(readFileSync(join(dir, 'b.md'), 'utf8'), 'history [5] (=value)')
  assert.equal(existsSync(join(dir, 'a.md')), false)
})

test('suffix-distinct document paths validate and the entries array stays intact', () => {
  const entries = [
    { from: 'docs/a.md', to: 'docs/archive/a.md' },
    { from: 'docs/a.md.bak', to: 'docs/archive/a.md.bak' },
  ]
  const before = structuredClone(entries)
  assert.equal(validateMoves(entries), undefined)
  assert.deepEqual(entries, before)
})

test('repository path rewrite prefers the longest valid key and preserves SHA and unmatched suffixes', () => {
  const mapping = new Map([
    ['docs/old', 'docs/archive/old'],
    ['docs/old/deep', 'docs/archive/deep'],
  ])
  const before = structuredClone([...mapping])
  const input = [
    'docs/old/deep/file.md',
    'docs/old/note.md',
    'abcdef0:docs/old/deep/file.md',
    'docs/other/deep-extra.md',
  ].join('\n')
  assert.equal(
    rewriteRepositoryPaths(input, mapping),
    [
      'docs/archive/deep/file.md',
      'docs/archive/old/note.md',
      'abcdef0:docs/old/deep/file.md',
      'docs/other/deep-extra.md',
    ].join('\n'),
  )
  assert.deepEqual([...mapping], before)

  assert.equal(
    rewriteRepositoryPaths('docs/old/deep-extra.md', mapping),
    'docs/archive/old/deep-extra.md',
  )
  const deepOnly = new Map([['docs/old/deep', 'docs/archive/deep']])
  const beforeDeep = structuredClone([...deepOnly])
  assert.equal(rewriteRepositoryPaths('docs/old/deep-extra.md', deepOnly), 'docs/old/deep-extra.md')
  assert.deepEqual([...deepOnly], beforeDeep)
})

test('link rewrite changes destinations only, encoding bare spaces and keeping angle-bracket spaces', () => {
  const mapping = new Map([['docs/old/my file.md', 'docs/specs/my file.md']])
  const before = structuredClone([...mapping])
  const input = '正文不动 [标签](my%20file.md?x=1#p "标题") 以及 [角](<my file.md>)\n'
  assert.equal(
    rewriteLinks(input, 'docs/old/a.md', 'docs/archive/a.md', mapping),
    '正文不动 [标签](../specs/my%20file.md?x=1#p "标题") 以及 [角](<../specs/my file.md>)\n',
  )
  assert.deepEqual([...mapping], before)
})

test('existing destination and overlapping swaps fail on an isolated tree with zero writes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'type-pal-doc-security-'))
  try {
    writeFileSync(join(dir, 'a.md'), 'alpha')
    writeFileSync(join(dir, 'b.md'), 'beta')
    const beforeA = readFileSync(join(dir, 'a.md'), 'utf8')
    const beforeB = readFileSync(join(dir, 'b.md'), 'utf8')
    assert.throws(
      () =>
        applyRelocation(
          dir,
          [{ from: 'a.md', to: 'b.md', sha256: digest('alpha') }],
          new Map([['a.md', 'b.md']]),
          { write: true },
        ),
      /Destination exists|Overlapping/,
    )
    assert.throws(
      () =>
        applyRelocation(
          dir,
          [
            { from: 'a.md', to: 'b.md', sha256: digest('alpha') },
            { from: 'b.md', to: 'a.md', sha256: digest('beta') },
          ],
          new Map([
            ['a.md', 'b.md'],
            ['b.md', 'a.md'],
          ]),
          { write: true },
        ),
      /Overlapping/,
    )
    assert.equal(readFileSync(join(dir, 'a.md'), 'utf8'), beforeA)
    assert.equal(readFileSync(join(dir, 'b.md'), 'utf8'), beforeB)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('rejects a linked destination directory before moving any planned files', (t) => {
  const temporary = mkdtempSync(join(tmpdir(), 'type-pal-doc-move-'))
  t.after(() => rmSync(temporary, { recursive: true, force: true }))
  const dir = join(temporary, 'checkout')
  const unrelated = join(temporary, 'unrelated')
  mkdirSync(dir)
  mkdirSync(unrelated)
  writeFileSync(join(dir, 'first.md'), 'first')
  writeFileSync(join(dir, 'second.md'), 'second')
  symlinkSync(unrelated, join(dir, 'linked'), 'dir')
  const entries = [
    { from: 'first.md', to: 'archive/first.md', sha256: digest('first') },
    { from: 'second.md', to: 'linked/second.md', sha256: digest('second') },
  ]
  assert.throws(
    () => applyRelocation(dir, entries, new Map(), { write: true }),
    /ordinary directory: linked/,
  )
  assert.equal(readFileSync(join(dir, 'first.md'), 'utf8'), 'first')
  assert.equal(readFileSync(join(dir, 'second.md'), 'utf8'), 'second')
  assert.equal(existsSync(join(dir, 'archive')), false)
  assert.equal(existsSync(join(unrelated, 'second.md')), false)
})

test('rejects links at the source file and destination file before replacing either entry', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'type-pal-doc-move-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const source = join(dir, 'source.md')
  writeFileSync(source, 'original')
  symlinkSync(source, join(dir, 'source-link.md'), 'file')
  symlinkSync(join(dir, 'missing.md'), join(dir, 'destination-link.md'), 'file')
  assert.throws(
    () =>
      applyRelocation(
        dir,
        [{ from: 'source-link.md', to: 'elsewhere.md', sha256: digest('original') }],
        new Map(),
        { write: true },
      ),
    /ordinary file: source-link\.md/,
  )
  assert.throws(
    () =>
      applyRelocation(
        dir,
        [{ from: 'source.md', to: 'destination-link.md', sha256: digest('original') }],
        new Map(),
        { write: true },
      ),
    /ordinary file: destination-link\.md/,
  )
  assert.equal(readFileSync(source, 'utf8'), 'original')
  assert.equal(lstatSync(join(dir, 'source-link.md')).isSymbolicLink(), true)
  assert.equal(lstatSync(join(dir, 'destination-link.md')).isSymbolicLink(), true)
})

test('rejects one planned destination as the parent of another before moving either file', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'type-pal-doc-move-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, 'first.md'), 'one')
  writeFileSync(join(dir, 'second.md'), 'two')
  const entries = [
    { from: 'first.md', to: 'archive', sha256: digest('one') },
    { from: 'second.md', to: 'archive/second.md', sha256: digest('two') },
  ]
  assert.throws(
    () => applyRelocation(dir, entries, new Map(), { write: true }),
    /Destination is also a parent: archive/,
  )
  assert.equal(readFileSync(join(dir, 'first.md'), 'utf8'), 'one')
  assert.equal(readFileSync(join(dir, 'second.md'), 'utf8'), 'two')
  assert.equal(existsSync(join(dir, 'archive')), false)
})

test('refuses ambiguous destination names on case-insensitive checkouts', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'type-pal-doc-move-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, 'first.md'), 'one')
  writeFileSync(join(dir, 'second.md'), 'two')
  const entries = [
    { from: 'first.md', to: 'archive/Notes.md', sha256: digest('one') },
    { from: 'second.md', to: 'archive/notes.md', sha256: digest('two') },
  ]
  assert.throws(
    () => applyRelocation(dir, entries, new Map(), { write: true }),
    /Duplicate document move/,
  )
  assert.equal(readFileSync(join(dir, 'first.md'), 'utf8'), 'one')
  assert.equal(readFileSync(join(dir, 'second.md'), 'utf8'), 'two')
  assert.equal(existsSync(join(dir, 'archive')), false)
})

test('refuses a rewrite of bytes shared with a file outside the checkout', (t) => {
  const temporary = mkdtempSync(join(tmpdir(), 'type-pal-doc-move-'))
  t.after(() => rmSync(temporary, { recursive: true, force: true }))
  const dir = join(temporary, 'checkout')
  mkdirSync(dir)
  const outside = join(temporary, 'shared.md')
  writeFileSync(outside, '[target](target.md)')
  linkSync(outside, join(dir, 'a.md'))

  assert.throws(
    () =>
      applyRelocation(
        dir,
        [{ from: 'a.md', to: 'archive/a.md', sha256: digest('[target](target.md)') }],
        new Map(),
        { write: true },
      ),
    /Cannot rewrite a file with other hard links: a\.md/,
  )
  assert.equal(readFileSync(outside, 'utf8'), '[target](target.md)')
  assert.equal(readFileSync(join(dir, 'a.md'), 'utf8'), '[target](target.md)')
  assert.equal(existsSync(join(dir, 'archive/a.md')), false)
})
