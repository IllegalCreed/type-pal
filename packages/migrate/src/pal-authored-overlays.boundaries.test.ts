import { type AuthorItemData, type ItemUseEffect, validateAuthorItems } from '@type-pal/content'
import { expect, test } from 'vitest'
import {
  applyPalGeneratedCraftMessages,
  applyPalGeneratedResourcePoolMessages,
} from './pal-authored-overlays.js'

function item(id: string, effects: NonNullable<AuthorItemData['use']>['effects']): AuthorItemData {
  return {
    id,
    name: `作者·${id}`,
    desc: ['作者说明'],
    buyPrice: 10,
    sellPrice: 5,
    sellable: true,
    use: { target: 'scene', consuming: false, effects },
  }
}

const firstCraft = {
  kind: 'craftRecipe',
  recipes: [
    {
      ingredients: [{ itemId: '117', count: 1 }],
      products: [{ itemId: '148', count: 1 }],
    },
  ],
} satisfies ItemUseEffect

const secondCraft = {
  kind: 'craftRecipe',
  recipes: [
    {
      ingredients: [{ itemId: '118', count: 1 }],
      products: [{ itemId: '149', count: 1 }],
    },
  ],
} satisfies ItemUseEffect

const pool = {
  kind: 'drawFromResourcePool',
  resource: 'collectValue',
  maxRoll: 1,
  rewards: [{ itemId: '100', count: 1 }],
} satisfies ItemUseEffect

test('matches craft messages by effect position while leaving the author and source unchanged', () => {
  const current = validateAuthorItems([item('700', structuredClone([firstCraft, secondCraft]))])
  const generated = validateAuthorItems([
    {
      ...item('700', [
        structuredClone(firstCraft),
        { ...structuredClone(secondCraft), unavailableMessage: '第二条的失败原文' },
      ]),
      name: '生成标题',
    },
  ])
  const currentBefore = structuredClone(current)
  const generatedBefore = structuredClone(generated)

  expect(applyPalGeneratedCraftMessages(current, generated)).toEqual([
    item('700', [firstCraft, { ...secondCraft, unavailableMessage: '第二条的失败原文' }]),
  ])
  expect(current).toEqual(currentBefore)
  expect(generated).toEqual(generatedBefore)
})

test('keeps each failure text bound to its item and effect kind even when the source order differs', () => {
  const current = validateAuthorItems([item('701', [firstCraft, pool]), item('702', [pool])])
  const generated = validateAuthorItems([
    item('702', [{ ...pool, unavailableMessage: '702 源失败' }]),
    item('701', [
      { ...firstCraft, unavailableMessage: '炼蛊失败' },
      { ...pool, unavailableMessage: '701 源失败' },
    ]),
  ])
  const currentBefore = structuredClone(current)
  const generatedBefore = structuredClone(generated)
  expect(applyPalGeneratedCraftMessages(current, generated)).toEqual([
    item('701', [{ ...firstCraft, unavailableMessage: '炼蛊失败' }, pool]),
    item('702', [pool]),
  ])
  const pools = applyPalGeneratedResourcePoolMessages(current, generated)
  expect(pools).toEqual([
    item('701', [firstCraft, { ...pool, unavailableMessage: '701 源失败' }]),
    item('702', [{ ...pool, unavailableMessage: '702 源失败' }]),
  ])
  pools[0]!.desc.push('玩家修改')
  expect(pools[1]?.desc).toEqual(['作者说明'])
  expect(current).toEqual(currentBefore)
  expect(generated).toEqual(generatedBefore)
})

test('a changed ingredient blocks text transfer even if the product is identical', () => {
  const changed = {
    ...firstCraft,
    recipes: [
      { ingredients: [{ itemId: '118', count: 1 }], products: [{ itemId: '148', count: 1 }] },
    ],
    unavailableMessage: '缺材料',
  }
  const current = validateAuthorItems([item('268', [firstCraft])])
  expect(() =>
    applyPalGeneratedCraftMessages(current, validateAuthorItems([item('268', [changed])])),
  ).toThrow('PAL generated craft message: item268 recipes drift')
})

test('the second pool alone receives the second message even if both draws have the same odds', () => {
  const current = validateAuthorItems([item('270', [structuredClone(pool), structuredClone(pool)])])
  const generated = validateAuthorItems([
    item('270', [
      structuredClone(pool),
      { ...structuredClone(pool), unavailableMessage: '资源不足' },
    ]),
  ])
  const before = structuredClone({ current, generated })
  expect(applyPalGeneratedResourcePoolMessages(current, generated)).toStrictEqual([
    item('270', [pool, { ...pool, unavailableMessage: '资源不足' }]),
  ])
  expect({ current, generated }).toEqual(before)
})

test('requires the matching item, pool count and roll limit before updating a pool message', () => {
  const generated = validateAuthorItems([
    item('270', [{ ...pool, unavailableMessage: '资源不足' }]),
  ])
  expect(() => applyPalGeneratedResourcePoolMessages([item('271', [pool])], generated)).toThrow(
    'PAL generated resource message: current 缺物品 270',
  )
  expect(() =>
    applyPalGeneratedResourcePoolMessages([item('270', [pool, structuredClone(pool)])], generated),
  ).toThrow('PAL generated resource message: item270 pool 数量漂移')
  expect(() =>
    applyPalGeneratedResourcePoolMessages([item('270', [{ ...pool, maxRoll: 2 }])], generated),
  ).toThrow('PAL generated resource message: item270 resource pool drift')
})
