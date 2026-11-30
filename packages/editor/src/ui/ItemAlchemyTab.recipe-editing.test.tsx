// @vitest-environment jsdom
import { act } from 'react'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { AddItemCommand, UpdateItemCommand } from '../core/commands.js'
import type { EditSession } from '../core/edit-session.js'
import { findItemAlchemyEffect } from '../core/item-alchemy.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import {
  type AlchemyWorkbenchHost,
  blurField,
  buttonByText,
  controlByLabel,
  craftVessel,
  createAlchemyWorkbenchHost,
  destroyAlchemyWorkbenchHost,
  dispatchInAct,
  fillAndBlur,
  mountSurface,
  plainItem,
  seedAlchemyProject,
  typeDraft,
  undoInAct,
} from './__tests__/alchemy-workbench-fixture.js'

let boundary: AlchemyWorkbenchHost
let host: HTMLDivElement

beforeEach(async () => {
  boundary = await createAlchemyWorkbenchHost()
  host = boundary.host
})

afterEach(async () => {
  await destroyAlchemyWorkbenchHost(boundary)
})

function craftEffect(session: EditSession, itemId: string) {
  const owner = session.getState().items.find((item) => item.id === itemId)
  if (!owner) throw new Error(`Missing item ${itemId}`)
  const found = findItemAlchemyEffect(owner, 'crafting')
  if (!found) throw new Error(`Missing recipe effect for ${itemId}`)
  return found.effect
}

test('炼蛊提示在失焦时提交，清空后由撤销恢复', async () => {
  const baseRecipe = {
    ingredients: [{ itemId: 'material-b6', count: 1 }],
    products: [{ itemId: 'product-b6', count: 1 }],
  }
  const { session } = await seedAlchemyProject([
    plainItem('material-b6', '毒蛇卵'),
    plainItem('product-b6', '蛊'),
    craftVessel('vessel-b6', '炼蛊皿', [baseRecipe]),
  ])
  await mountSurface(boundary, { session, surface: 'crafting', focus: 'vessel-b6' })
  const field = controlByLabel<HTMLInputElement>(host, '材料不足提示')

  await fillAndBlur(field, '  原料不足  ')
  expect(craftEffect(session, 'vessel-b6')).toEqual({
    kind: 'craftRecipe',
    recipes: [baseRecipe],
    unavailableMessage: '原料不足',
  })
  expect(session.getHistoryVersion()).toBe(1)
  assertProjectSaveValid(session.getState())

  await fillAndBlur(field, '')
  expect(craftEffect(session, 'vessel-b6').unavailableMessage).toBeUndefined()
  expect(session.getHistoryVersion()).toBe(2)

  expect(undoInAct(session)).toBe(true)
  expect(craftEffect(session, 'vessel-b6').unavailableMessage).toBe('原料不足')
})

test('消耗型承载物品不能作材料，补登记材料后按默认规则追加并撤销', async () => {
  const vessel = craftVessel(
    'vessel-b7',
    '炼蛊皿',
    [
      {
        ingredients: [{ itemId: 'material-b7', count: 1 }],
        products: [{ itemId: 'vessel-b7', count: 1 }],
      },
    ],
    true,
  )
  const { session } = await seedAlchemyProject([vessel])
  await mountSurface(boundary, { session, surface: 'crafting', focus: 'vessel-b7' })

  // 未解析材料引用属于损坏内容域；schema 合法，不以自身材料绕过守卫。
  // 真实 UI：追加按钮禁用（不点禁用按钮冒充执行）。
  expect(buttonByText(host, '添加对应关系').disabled).toBe(true)
  expect(session.getHistoryVersion()).toBe(0)

  // 物品数组公开变化：AddItemCommand 引入非 owner 材料 → 恢复合法追加并真实落账。
  expect(await dispatchInAct(session, new AddItemCommand(plainItem('material-b7', '毒蛇卵')))).toBe(
    true,
  )
  const appendAfter = buttonByText(host, '添加对应关系')
  expect(appendAfter.disabled).toBe(false)
  await act(async () => {
    appendAfter.click()
  })
  assertProjectSaveValid(session.getState())
  const effect = craftEffect(session, 'vessel-b7')
  expect(effect.recipes).toHaveLength(2)
  expect(effect.recipes[1]).toEqual({
    ingredients: [{ itemId: 'material-b7', count: 1 }],
    products: [{ itemId: 'vessel-b7', count: 1 }],
  })
  expect(session.getHistoryVersion()).toBe(2)
  expect(undoInAct(session)).toBe(true)
  expect(craftEffect(session, 'vessel-b7').recipes).toHaveLength(1)
})

test('外部更新推进版本时清理尚未提交的炼蛊提示', async () => {
  const { session } = await seedAlchemyProject([
    plainItem('material-b9', '毒蛇卵'),
    plainItem('product-b9', '蛊'),
    craftVessel('vessel-b9', '炼蛊皿', [
      {
        ingredients: [{ itemId: 'material-b9', count: 1 }],
        products: [{ itemId: 'product-b9', count: 1 }],
      },
    ]),
  ])
  await mountSurface(boundary, { session, surface: 'crafting', focus: 'vessel-b9' })

  const craftField = controlByLabel<HTMLInputElement>(host, '材料不足提示')
  await typeDraft(craftField, '途中草稿')
  expect(craftField.value).toBe('途中草稿')

  // 公开命令推进事务版本：在途草稿随身份(source)变化被丢弃，不提交、不串写。
  expect(
    await dispatchInAct(session, new UpdateItemCommand('vessel-b9', { name: '外部改名' })),
  ).toBe(true)
  expect(craftField.value).toBe('')
  await blurField(craftField)
  expect(session.getHistoryVersion()).toBe(1)
  expect(craftEffect(session, 'vessel-b9').unavailableMessage).toBeUndefined()
})
