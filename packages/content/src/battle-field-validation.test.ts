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

test('keeps black and asset backgrounds distinct at both ends of the id range', () => {
  const input = [
    { ...field(), id: 0 },
    { ...field(), id: Number.MAX_SAFE_INTEGER, background: 'battle.river', screenWave: 2 },
  ]
  const expected = [
    {
      id: 0,
      name: '山道',
      screenWave: 0,
      magicEffect: { wind: -1, thunder: 0, water: 0, fire: 0, earth: 0 },
    },
    {
      id: Number.MAX_SAFE_INTEGER,
      name: '山道',
      background: 'battle.river',
      screenWave: 2,
      magicEffect: { wind: -1, thunder: 0, water: 0, fire: 0, earth: 0 },
    },
  ]
  expect(validateBattleFields(input)).toStrictEqual(expected)
  expect(input).toStrictEqual(expected)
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
  [{ screenWave: '2' }, '.screenWave: 期望有限数'],
  [{ typo: true }, '.typo: 未知字段'],
])('rejects an invalid root field %j', (patch, error) => {
  expectRejectUnchanged(validateBattleFields, [{ ...field(), ...patch }], `battleFields[0]${error}`)
})

const { earth: _earth, ...withoutEarth } = field().magicEffect
test.each([
  ['missing earth', withoutEarth, ': 缺键 "earth"'],
  ['extra metal', { ...field().magicEffect, metal: 0 }, '.metal: 未知字段'],
  ['non-finite wind', { ...field().magicEffect, wind: Infinity }, '.wind: 期望有限数'],
])('rejects invalid element modifiers (%s)', (_reason, magicEffect, error) => {
  expectRejectUnchanged(
    validateBattleFields,
    [{ ...field(), magicEffect }],
    `battleFields[0].magicEffect${error}`,
  )
})
