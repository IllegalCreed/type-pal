import { expect, test } from 'vitest'
import { expectAcceptsUnchanged, expectRejectUnchanged } from './__tests__/validation-assertions.js'
import { deepSnapshot } from './__tests__/value-snapshot.js'
import type { AuthorItemData } from './author-item.js'
import { validateAuthorItems } from './validate-author.js'

function weapon() {
  return {
    id: 'weapon',
    name: '测试武器',
    desc: [],
    buyPrice: 0,
    sellPrice: 0,
    sellable: false,
    equip: { slot: 'weapon', equipableBy: ['hero', 'mage'], effects: [] },
  } satisfies AuthorItemData
}

function weaponWithEffects(effects: unknown[]) {
  const base = weapon()
  return { ...base, equip: { ...base.equip, effects } }
}

test('accepts an empty battle sprite map and separate overrides by actor', () => {
  const input = [
    weaponWithEffects([{ kind: 'battleSprite', byActor: {} }]),
    {
      ...weaponWithEffects([
        { kind: 'battleSprite', byActor: { hero: 'fighter-1', mage: 'fighter-2' } },
      ]),
      id: 'weapon-2',
    },
  ]
  const before = deepSnapshot(input)
  expect(validateAuthorItems(input)).toStrictEqual(before)
  expect(input).toStrictEqual(before)
})

test.each([
  [{ kind: 'battleSprite', sprite: 'fighter-1' }, '.sprite: 未知字段'],
  [
    { kind: 'battleSprite', byActor: { hero: '' } },
    '.byActor.hero: 期望非空且无首尾空格的 BattleSpriteDef.id',
  ],
  [
    { kind: 'battleSprite', byActor: { hero: 'fighter-1', mage: 'fighter-2 ' } },
    '.byActor.mage: 期望非空且无首尾空格的 BattleSpriteDef.id',
  ],
  [
    { kind: 'battleSprite', byActor: { ' hero ': 'fighter-1' } },
    '.byActor: ActorDef.id 必须非空且不得包含首尾空格',
  ],
])('rejects an invalid equipment sprite override %j', (effect, error) => {
  expectRejectUnchanged(
    validateAuthorItems,
    [weaponWithEffects([effect])],
    `items[0].equip.effects[0]${error}`,
  )
})

test('rejects multiple independent equipment sprite override effects on one item', () => {
  expectRejectUnchanged(
    validateAuthorItems,
    [
      weaponWithEffects([
        { kind: 'battleSprite', byActor: { hero: 'fighter-1' } },
        { kind: 'battleSprite', byActor: { mage: 'fighter-2' } },
      ]),
    ],
    'items[0].equip.effects: battleSprite 效果最多一个',
  )
})

test('requires a registered status when equipment grants a status', () => {
  expectAcceptsUnchanged(validateAuthorItems, [
    weaponWithEffects([{ kind: 'grantStatus', status: 'dualAttack' }]),
  ])
  expectRejectUnchanged(
    validateAuthorItems,
    [weaponWithEffects([{ kind: 'grantStatus', status: 'missing' }])],
    'items[0].equip.effects[0].status: 未知状态 missing',
  )
})

test('an authored equipment list must contain actor IDs', () => {
  const base = weapon()
  const equipment = {
    ...base,
    equip: {
      ...base.equip,
      effects: [{ kind: 'statBonus', stat: 'attack', delta: 1 }],
    },
  } satisfies AuthorItemData
  expectAcceptsUnchanged(validateAuthorItems, [equipment])
  expectRejectUnchanged(
    validateAuthorItems,
    [{ ...equipment, equip: { ...equipment.equip, equipableBy: [42] } }],
    'items[0].equip.equipableBy[0]: 期望非空 ActorDef.id',
  )
})

test('不允许装备写入不存在的部位，正常槽位可含负加成', () => {
  const row = weaponWithEffects([{ kind: 'statBonus', stat: 'defense', delta: -10 }])
  expectAcceptsUnchanged(validateAuthorItems, [row])
  expectRejectUnchanged(
    validateAuthorItems,
    [{ ...row, equip: { ...row.equip, slot: 'other' } }],
    'items[0].equip.slot: 未知装备槽 other',
  )
})

test('装备按 magicAttack 加灵力，不能写成技能的 magic', () => {
  const bonus = { kind: 'statBonus', stat: 'magicAttack', delta: 5 }
  expectAcceptsUnchanged(validateAuthorItems, [weaponWithEffects([bonus])])
  expectRejectUnchanged(
    validateAuthorItems,
    [weaponWithEffects([{ ...bonus, stat: 'magic' }])],
    'items[0].equip.effects[0].stat: 未知战斗属性 magic',
  )
})

test.each([
  [{ kind: 'statBonus', stat: 'attack', delta: '5' }, 'delta: 期望有限数'],
  [{ kind: 'maxPool', pool: 'money', delta: 2 }, 'pool: 期望 hp/mp'],
  [{ kind: 'maxPool', pool: 'mp', delta: null }, 'delta: 期望有限数'],
  [{ kind: 'resistance', element: 'ice', percent: 20 }, 'element: 未知抗性 ice'],
  [{ kind: 'resistance', element: 'wind', percent: null }, 'percent: 期望有限数'],
  [{ kind: 'regenHp' }, 'amount: 期望有限数'],
  [{ kind: 'grantSkill', skillId: 1 }, 'skillId: 期望非空字符串'],
  [{ kind: 'none' }, 'kind: 未知装备效果 none'],
] as const)('定位出错的装备效果 %j', (effect, why) => {
  expectRejectUnchanged(
    validateAuthorItems,
    [weaponWithEffects([{ kind: 'attackAll' }, effect])],
    `items[0].equip.effects[1].${why}`,
  )
})
