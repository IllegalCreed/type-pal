import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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
