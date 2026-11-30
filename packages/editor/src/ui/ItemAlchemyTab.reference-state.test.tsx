// @vitest-environment jsdom
import { act } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { DeleteItemCommand } from '../core/commands.js'
import type { EditSession } from '../core/edit-session.js'
import { findItemAlchemyEffect } from '../core/item-alchemy.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { collectCurrentProjectReferenceIndex } from '../core/project-reference-adapters.js'
import {
  type AlchemyWorkbenchHost,
  buttonByText,
  craftVessel,
  createAlchemyWorkbenchHost,
  destroyAlchemyWorkbenchHost,
  dispatchInAct,
  mountSurface,
  plainItem,
  seedAlchemyProject,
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

test('深链物品删除后显示其失效地址并保持现有承载物品', async () => {
  const vessel = craftVessel('vessel-b2', '炼蛊皿', [
    {
      ingredients: [{ itemId: 'material-b2', count: 1 }],
      products: [{ itemId: 'product-b2', count: 1 }],
    },
  ])
  const { session } = await seedAlchemyProject([
    plainItem('material-b2', '毒蛇卵'),
    plainItem('product-b2', '蛊'),
    vessel,
    plainItem('plain-b2', '普通物品'),
  ])
  const onObjectFocus = vi.fn()
  await mountSurface(boundary, {
    session,
    surface: 'crafting',
    focus: 'plain-b2',
    onObjectFocus,
  })

  // 公开命令真实删除深链目标（canonical owner 不受影响）。
  const removed = await dispatchInAct(
    session,
    new DeleteItemCommand('plain-b2', (current) => collectCurrentProjectReferenceIndex(current)),
  )
  expect(removed).toBe(true)

  expect(host.querySelector('.ds-empty-state__title')?.textContent).toBe('机制承载物品已被删除')
  expect(host.querySelector('.ds-empty-state p')?.textContent).toBe(
    '深链目标 plain-b2 已不在当前物品表。',
  )
  expect(host.querySelector('.ds-object-hero')).toBeNull()
  expect(host.querySelector('.insp-head .who')?.textContent).toBe('机制未就绪')
  // focus 恒真值：自动回报被抑制，不跳 owner；页面也不生成第二 owner。
  expect(onObjectFocus).not.toHaveBeenCalled()
  expect(session.getHistoryVersion()).toBe(1)
  const owners = session
    .getState()
    .items.filter((item) => findItemAlchemyEffect(item, 'crafting') !== undefined)
  expect(owners.map((item) => item.id)).toEqual(['vessel-b2'])
})

test('材料和产物引用缺失时摘要按 ID 去重并保留原配方', async () => {
  const vessel = craftVessel('vessel-b4', '炼蛊皿', [
    {
      ingredients: [{ itemId: 'ghost-b4', count: 1 }],
      products: [{ itemId: 'product-b4', count: 1 }],
    },
    {
      ingredients: [{ itemId: 'ghost-b4', count: 1 }],
      products: [{ itemId: 'ghost-b4', count: 1 }],
    },
    {
      ingredients: [{ itemId: 'material-b4', count: 1 }],
      products: [{ itemId: 'phantom-b4', count: 1 }],
    },
  ])
  const { session } = await seedAlchemyProject([
    plainItem('material-b4', '毒蛇卵'),
    plainItem('product-b4', '蛊'),
    vessel,
  ])
  expect(() => assertProjectSaveValid(session.getState())).toThrow('ghost-b4')
  const before = structuredClone(craftEffect(session, 'vessel-b4'))

  await mountSurface(boundary, { session, surface: 'crafting', focus: 'vessel-b4' })

  const missingRow = [...host.querySelectorAll<HTMLElement>('.ds-property-row')].find((row) =>
    row.textContent?.includes('缺失引用'),
  )!
  expect(missingRow.textContent!.replace('缺失引用', '').trim()).toBe('ghost-b4、phantom-b4')
  // 材料/产物 combobox 对缺引用 id 显示稳定 id 警告（crafting caller；gourd 已由旧 :731 证）。
  expect(host.querySelector('[aria-label="配方 1 材料物品"]')?.textContent).toContain(
    '\u26a0 未找到 ghost-b4',
  )
  expect(host.querySelector('[aria-label="配方 3 产物物品"]')?.textContent).toContain(
    '\u26a0 未找到 phantom-b4',
  )
  // 只读呈现：原配方不被自动修复，零派发。
  expect(session.getHistoryVersion()).toBe(0)
  expect(craftEffect(session, 'vessel-b4')).toEqual(before)
})

test('独立打开机制页时发布实际承载物品，深链就绪后停止回报', async () => {
  const { session } = await seedAlchemyProject([
    plainItem('material', '毒蛇卵'),
    plainItem('product', '蛊'),
    craftVessel('vessel', '炼蛊皿', [
      {
        ingredients: [{ itemId: 'material', count: 1 }],
        products: [{ itemId: 'product', count: 1 }],
      },
    ]),
  ])
  const onObjectFocus = vi.fn()
  const onOpenItem = vi.fn()
  const view = { session, surface: 'crafting' as const, onObjectFocus, onOpenItem }
  await mountSurface(boundary, view)
  expect(onObjectFocus).toHaveBeenCalledExactlyOnceWith('vessel')
  expect(host.querySelector('.ds-object-hero__id')?.textContent).toBe('炼蛊皿 · vessel')
  await act(async () => buttonByText(host, '打开承载物品').click())
  expect(onOpenItem).toHaveBeenCalledExactlyOnceWith('vessel')
  await mountSurface(boundary, { ...view, focus: 'vessel' })
  expect(onObjectFocus).toHaveBeenCalledTimes(1)
  expect(session.getHistoryVersion()).toBe(0)
})
