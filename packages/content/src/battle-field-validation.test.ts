import { expect, test } from 'vitest'
import { expectRejectUnchanged } from './__tests__/validation-assertions.js'
import type { BattleFieldDef } from './enemy.js'
import { validateBattleFields } from './validate.js'

function field(): BattleFieldDef {
  return {
    id: 24,
    name: '山道',
    screenWave: 0,
    magicEffect: { wind: -1, thunder: 0, water: 0, fire: 0, earth: 0 },
  }
}

test('preserves a field with a black background and signed element modifiers', () => {
  const input = [field()]
  expect(validateBattleFields(input)).toEqual([
    {
      id: 24,
      name: '山道',
      screenWave: 0,
      magicEffect: { wind: -1, thunder: 0, water: 0, fire: 0, earth: 0 },
    },
  ])
  expect(input[0]).not.toHaveProperty('background')
})

test.each([-1, 1.5, Number.MAX_SAFE_INTEGER + 1])('rejects the invalid field id %j', (id) => {
  expectRejectUnchanged(
    validateBattleFields,
    [{ ...field(), id }],
    'battleFields[0].id: 期望非负安全整数',
  )
})

test('rejects a duplicate identity even when the field names differ', () => {
  expectRejectUnchanged(
    validateBattleFields,
    [field(), { ...field(), name: '河边' }],
    'battleFields[1].id: 重复战场 id 24',
  )
})

test.each([
  [{ bg: 'battle/bg/006.png' }, '.bg: 旧路径字段已退役，请升级为 background AssetId'],
  [{ background: 6 }, '.background: 期望非空 AssetId'],
  [{ typo: true }, '.typo: 未知字段'],
])('rejects an invalid root field %j', (patch, error) => {
  expectRejectUnchanged(validateBattleFields, [{ ...field(), ...patch }], `battleFields[0]${error}`)
})

test.each([
  [({ earth: _missing, ...effect }: BattleFieldDef['magicEffect']) => effect, ': 缺键 "earth"'],
  [(effect: BattleFieldDef['magicEffect']) => ({ ...effect, metal: 0 }), '.metal: 未知字段'],
])('requires exactly the five element modifiers: %s', (edit, error) => {
  expectRejectUnchanged(
    validateBattleFields,
    [{ ...field(), magicEffect: edit(field().magicEffect) }],
    `battleFields[0].magicEffect${error}`,
  )
})
