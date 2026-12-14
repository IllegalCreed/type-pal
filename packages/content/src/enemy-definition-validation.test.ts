import { test } from 'vitest'
import { createEnemyReferenceProject } from './__tests__/reference-project.js'
import { expectAcceptsUnchanged, expectRejectUnchanged } from './__tests__/validation-assertions.js'
import type { EnemyDef } from './enemy.js'
import { validateAuthorEnemies } from './validate-author.js'

const cases: {
  field: string
  edit: (enemy: EnemyDef) => unknown
  diagnostic: string
}[] = [
  {
    field: 'stats',
    edit: (enemy) => ({ ...enemy, stats: null }),
    diagnostic: '期望对象',
  },
  {
    field: 'stats.health',
    edit: (enemy) => ({ ...enemy, stats: { ...enemy.stats, health: '100' } }),
    diagnostic: '期望有限数',
  },
  {
    field: 'stats.dexterity',
    edit: (enemy) => ({ ...enemy, stats: { ...enemy.stats, dexterity: Infinity } }),
    diagnostic: '期望有限数',
  },
  {
    field: 'stats.elemResistance.water',
    edit: (enemy) => ({
      ...enemy,
      stats: {
        ...enemy.stats,
        elemResistance: { wind: 0, thunder: 0, fire: 0, earth: 0 },
      },
    }),
    diagnostic: '期望有限数',
  },
  {
    field: 'stats.dualMove',
    edit: (enemy) => ({ ...enemy, stats: { ...enemy.stats, dualMove: 1 } }),
    diagnostic: '期望 boolean',
  },
  {
    field: 'steal.count',
    edit: (enemy) => ({ ...enemy, steal: { itemId: '0', count: '2' } }),
    diagnostic: '期望有限数',
  },
  {
    field: 'attackEquivItem.rate',
    edit: (enemy) => ({ ...enemy, attackEquivItem: { itemId: 'herb', rate: '3' } }),
    diagnostic: '期望有限数',
  },
]

test.each(cases)('rejects an invalid enemy definition at $field', ({ field, edit, diagnostic }) => {
  const { enemy } = createEnemyReferenceProject()
  expectRejectUnchanged(validateAuthorEnemies, [edit(enemy)], `enemies[0].${field}: ${diagnostic}`)
})

test('preserves signed combat fields, zero rewards and the existing steal-money item marker', () => {
  const { enemy } = createEnemyReferenceProject()
  expectAcceptsUnchanged(validateAuthorEnemies, [
    {
      ...enemy,
      stats: { ...enemy.stats, defense: -32, exp: 0, cash: 0 },
      steal: { itemId: '0', count: 10 },
      attackEquivItem: { itemId: 'herb', rate: 0 },
    },
  ])
})

test('rejects the retired numeric sound protocol with otherwise valid enemy data', () => {
  const { enemy } = createEnemyReferenceProject()
  expectRejectUnchanged(
    validateAuthorEnemies,
    [{ ...enemy, sounds: { magic: -47 } }],
    'enemies[0].sounds.magic: 期望非空 AssetId',
  )
})
