import { describe, expect, test } from 'vitest'
import { type Locale, lookupText } from './locale.js'
import { validateLocale } from './validate.js'

const L: Locale = { 'name.youhun': '游魂', 'dlg.x.0': '活人气味', silent: '' }

describe('lookupText', () => {
  test('命中 → 返回译文', () => {
    expect(lookupText('name.youhun', L)).toBe('游魂')
    expect(lookupText('silent', L)).toBe('') // An authored empty translation is present, not missing.
  })

  test('未命中 → 回退返回 id 本身(开发期可见)', () => {
    expect(lookupText('dlg.missing', L)).toBe('dlg.missing')
  })

  test('未定义的 constructor 回退文本 ID，不返回继承函数', () => {
    expect(lookupText('constructor', {})).toBe('constructor')
  })

  test('工程真正定义的 constructor 空译文保持为空串', () => {
    expect(lookupText('constructor', { constructor: '' })).toBe('')
  })
})

test('rejects a non-text string table entry even when soft wraps are allowed', () => {
  expect(() => validateLocale({ caption: 1 }, { allowSoftWrap: true })).toThrow(
    new Error('locale: 键 "caption" 的值非string'),
  )
})

test('keeps existing loader soft wraps only when explicitly enabled', () => {
  const locale = { caption: '第一行\n第二行' }
  expect(() => validateLocale(locale)).toThrow(
    new Error('locale: 键 "caption" 含换行；请拆成 DialogueCue.rows'),
  )
  expect(validateLocale(locale, { allowSoftWrap: true })).toEqual({
    caption: '第一行\n第二行',
  })
})
