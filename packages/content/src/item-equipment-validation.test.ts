import { test } from 'vitest'
import { expectAcceptsUnchanged, expectRejectUnchanged } from './__tests__/validation-assertions.js'
import { validateItems } from './validate.js'

const item = (effects: unknown[]) => ({
  id: 'weapon',
  name: '测试武器',
  desc: [],
  buyPrice: 0,
  sellPrice: 0,
  sellable: false,
  equip: { slot: 'weapon', equipableBy: ['hero', 'mage'], effects },
})

test('accepts an empty battle sprite map and separate overrides by actor', () => {
  expectAcceptsUnchanged(validateItems, [
    item([{ kind: 'battleSprite', byActor: {} }]),
    {
      ...item([{ kind: 'battleSprite', byActor: { hero: 'fighter-1', mage: 'fighter-2' } }]),
      id: 'weapon-2',
    },
  ])
})

test.each([
  [{ kind: 'battleSprite', sprite: 'fighter-1' }, '.sprite: 未知字段'],
  [
    { kind: 'battleSprite', byActor: { hero: '' } },
    '.byActor.hero: 期望非空且无首尾空格的 BattleSpriteDef.id',
  ],
  [
    { kind: 'battleSprite', byActor: { ' hero ': 'fighter-1' } },
    '.byActor: ActorDef.id 必须非空且不得包含首尾空格',
  ],
])('rejects an invalid equipment sprite override %j', (effect, error) => {
  expectRejectUnchanged(validateItems, [item([effect])], `items[0].equip.effects[0]${error}`)
})

test('rejects multiple independent equipment sprite override effects on one item', () => {
  expectRejectUnchanged(
    validateItems,
    [
      item([
        { kind: 'battleSprite', byActor: { hero: 'fighter-1' } },
        { kind: 'battleSprite', byActor: { mage: 'fighter-2' } },
      ]),
    ],
    'items[0].equip.effects: battleSprite 效果最多一个',
  )
})
