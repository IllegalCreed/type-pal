import assert from 'node:assert/strict'
import { test } from 'node:test'
import { markdownLinks, withoutFences } from './markdown.mjs'

const mixed = [
  '中文导语，不是链接。',
  '```md',
  '[假](fence.md)',
  '```',
  '<!-- 注释 [假](comment.md) -->',
  '见 [指南][guide]',
  '与 [正文](./真实.md)。',
  '',
  '[guide]: ./定义.md',
].join('\n')

test('Chinese multiline fences and comments keep link lines and positions in the original text', () => {
  const hidden = withoutFences(mixed)
  assert.equal(hidden.length, mixed.length)
  assert.equal(hidden.split('\n').length, mixed.split('\n').length)
  assert.equal(hidden.split('\n')[1], ' '.repeat(mixed.split('\n')[1].length))
  assert.equal(hidden.split('\n')[4], ' '.repeat(mixed.split('\n')[4].length))
  assert.equal(hidden.split('\n')[6], mixed.split('\n')[6])

  const definitionAt = mixed.indexOf('./定义.md')
  const directAt = mixed.indexOf('./真实.md')

  const positioned = markdownLinks(mixed, { positions: true })
  assert.deepEqual(positioned, [
    {
      target: './定义.md',
      line: 9,
      start: definitionAt,
      end: definitionAt + './定义.md'.length,
    },
    {
      target: './定义.md',
      line: 6,
      start: definitionAt,
      end: definitionAt + './定义.md'.length,
    },
    {
      target: './真实.md',
      line: 7,
      start: directAt,
      end: directAt + './真实.md'.length,
    },
  ])
  for (const link of positioned) assert.equal(mixed.slice(link.start, link.end), link.target)
  assert.notEqual(positioned[1].line, positioned[0].line)
  assert.equal(positioned[1].start, positioned[0].start)
  assert.ok(positioned[1].start > mixed.indexOf('[指南][guide]'))

  assert.deepEqual(
    markdownLinks(mixed),
    positioned.map(({ target, line }) => ({ target, line })),
  )
})

test('unmatched literal delimiters inside fenced code or HTML comments cannot hide later links', () => {
  const text = [
    '~~~md',
    '<!-- example opening marker',
    '~~~',
    '[kept](first.md)',
    '<!--',
    '~~~md',
    '[ignored](example.md)',
    '-->',
    'A marker in inline code is literal: `<!--`.',
    '[also kept](second.md)',
  ].join('\n')
  assert.deepEqual(markdownLinks(text), [
    { target: 'first.md', line: 4 },
    { target: 'second.md', line: 10 },
  ])
})

test('links handle nested labels, code labels, spaces, balanced paths, titles and references', () => {
  const text = [
    '[`code`](../code.ts#L2) [a [nested] label](<../some file.md> "title")',
    '[x](../file(with-parentheses).md) ![image](./picture.png)',
    '[long][guide] [Guide][] [guide]',
    '[guide]: ../guide.md "A guide"',
  ].join('\n')
  assert.deepEqual(
    markdownLinks(text)
      .map((link) => link.target)
      .sort(),
    [
      '../code.ts#L2',
      '../some file.md',
      '../file(with-parentheses).md',
      './picture.png',
      '../guide.md',
      '../guide.md',
      '../guide.md',
      '../guide.md',
    ].sort(),
  )
})

test('fenced, quoted-fenced, inline code and escaped examples do not become live links', () => {
  const text = [
    '```md',
    '[fake](missing.md)',
    '```',
    '> ~~~~text',
    '> [fake](also-missing.md)',
    '> ~~~~',
    '`[fake](inline.md)` and ``one ` [fake](two.md)``',
    '<!-- [fake](comment.md) -->',
    '\\[fake](escaped.md)',
    '[real](exists.md)',
  ].join('\n')
  assert.deepEqual(markdownLinks(text), [{ target: 'exists.md', line: 10 }])
})

test('prose after array brackets and incomplete destinations are not parsed as valid links', () => {
  assert.deepEqual(
    markdownLinks('InputSnapshot[](向右走 3 步) rgTrail[5](P0.d 已建) [x](unfinished'),
    [],
  )
  assert.deepEqual(markdownLinks('[x](foo.md "valid title") [y](foo.md invalid title)'), [
    { target: 'foo.md', line: 1 },
  ])
})
