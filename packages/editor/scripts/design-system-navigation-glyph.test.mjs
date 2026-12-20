import assert from 'node:assert/strict'
import { expect, test } from 'vitest'
import {
  findEmbeddedNavigationGlyphActions,
  isEmbeddedNavigationGlyphAction,
} from './design-system-audit.mjs'

const source = [
  'export function Fixture() {',
  '  return (',
  '    <section>',
  '      <DsButton>前往预览 ↗</DsButton>',
  '      <button>跳转 →</button>',
  '      <DsButton aria-label="向右上">↗</DsButton>',
  '      <DsReferenceRow>打开 ↗</DsReferenceRow>',
  '    </section>',
  '  )',
  '}',
].join('\n')

test('a self-contained TSX scan returns only matching navigation tags with their lines', () => {
  assert.equal(isEmbeddedNavigationGlyphAction('button', '<button>跳转 →</button>'), false)
  assert.equal(
    isEmbeddedNavigationGlyphAction('DsButton', '<DsButton aria-label="向右上">↗</DsButton>'),
    false,
  )
  assert.deepEqual(findEmbeddedNavigationGlyphActions(source), [
    { line: 4, tag: 'DsButton' },
    { line: 7, tag: 'DsReferenceRow' },
  ])
})

test('rejects navigation glyphs embedded in standard action labels without blocking direction controls', () => {
  expect(isEmbeddedNavigationGlyphAction('DsReferenceRow', '打开 ↗')).toBe(true)
  expect(isEmbeddedNavigationGlyphAction('DsButton', '← 返回')).toBe(true)
  expect(isEmbeddedNavigationGlyphAction('DsButton', '跳转 →')).toBe(true)
  expect(
    findEmbeddedNavigationGlyphActions(
      `<DsDiagnosticRow action={{ label: '跳转 ↗', onActivate }} />`,
    ),
  ).toEqual([{ line: 1, tag: 'DsDiagnosticRow' }])
})
