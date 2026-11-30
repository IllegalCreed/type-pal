// @vitest-environment jsdom
import { act } from 'react'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { buttonByLabel } from './__tests__/dom-gestures.js'
import {
  type ItemAuthoringProject,
  loadItemAuthoringProject,
  validatedItemAuthorSnapshot,
} from './__tests__/item-authoring-project.js'
import { mountItemAuthoringWorkbench } from './__tests__/item-authoring-workbench.js'

let page: ReturnType<typeof mountItemAuthoringWorkbench>
let host: HTMLElement

beforeEach(() => {
  page = mountItemAuthoringWorkbench()
  host = page.host
})
afterEach(async () => page.unmount())

function capabilitySwitch(label: string): HTMLInputElement {
  const control = [...host.querySelectorAll<HTMLInputElement>('input[role="switch"]')].find(
    (candidate) => candidate.closest('label')?.textContent === label,
  )
  if (!control) throw new Error(`Missing capability switch ${label}`)
  return control
}

function itemAt(project: ItemAuthoringProject, index = 0) {
  const item = project.session.getState().items[index]
  if (!item) throw new Error(`Missing item at ${index}`)
  return item
}

function undo(project: ItemAuthoringProject): void {
  act(() => {
    expect(project.session.undo()).toBe(true)
  })
}

function redo(project: ItemAuthoringProject): void {
  act(() => {
    expect(project.session.redo()).toBe(true)
  })
}

test('能力开关写入合法默认并可撤销；取消删除零提交，确认删除可恢复', async () => {
  const rig = await loadItemAuthoringProject('item-capability', {
    items: [
      {
        id: 'herb',
        name: '止血草',
        desc: ['止血。'],
        buyPrice: 10,
        sellPrice: 5,
        sellable: true,
      },
    ],
  })
  const { notices } = await page.render(rig)
  const initialItem = structuredClone(itemAt(rig))

  // 启用使用能力：开关 → patch → UpdateItemCommand，完整 UseSpec 落库。
  const history0 = rig.session.getHistoryVersion()
  await act(async () => capabilitySwitch('启用使用能力').click())
  expect(rig.session.getHistoryVersion()).toBe(history0 + 1)
  expect(itemAt(rig).use).toEqual({
    target: 'oneAlly',
    consuming: true,
    effects: [{ kind: 'healHp', amount: 100 }],
  })
  validatedItemAuthorSnapshot(rig)

  // 启用投掷能力：合法默认 ThrowSpec 落库。
  await act(async () => capabilitySwitch('启用投掷能力').click())
  expect(itemAt(rig).throw).toEqual({
    target: 'oneEnemy',
    effects: [{ kind: 'fixedDamage', amount: 1 }],
  })
  validatedItemAuthorSnapshot(rig)

  // 关闭两侧：无私有脚本时为普通 UpdateItemCommand 删键。
  await act(async () => capabilitySwitch('启用使用能力').click())
  expect(itemAt(rig).use).toBeUndefined()
  expect('use' in itemAt(rig)).toBe(false)
  await act(async () => capabilitySwitch('启用投掷能力').click())
  expect(itemAt(rig).throw).toBeUndefined()
  expect(itemAt(rig)).toEqual(initialItem)
  validatedItemAuthorSnapshot(rig)

  // 撤销/重做对称：四步逐格回退再重做。
  undo(rig)
  expect(itemAt(rig).throw).toEqual({
    target: 'oneEnemy',
    effects: [{ kind: 'fixedDamage', amount: 1 }],
  })
  undo(rig)
  expect(itemAt(rig).use).toEqual({
    target: 'oneAlly',
    consuming: true,
    effects: [{ kind: 'healHp', amount: 100 }],
  })
  undo(rig)
  undo(rig)
  expect(itemAt(rig)).toEqual(initialItem)
  redo(rig)
  redo(rig)
  expect(itemAt(rig).use).toBeDefined()
  expect(itemAt(rig).throw).toBeDefined()
  redo(rig)
  redo(rig)
  expect(itemAt(rig)).toEqual(initialItem)

  // 删除确认取消：零提交、物品完好、确认框关闭、无通知。
  const hero = host.querySelector<HTMLElement>('.item-title-actions')
  expect(hero).not.toBeNull()
  await act(async () => buttonByLabel(hero!, '删除').click())
  expect(hero!.querySelector('.item-delete-confirm')).not.toBeNull()
  const historyBeforeCancel = rig.session.getHistoryVersion()
  const noticesBeforeCancel = notices.length
  await act(async () => buttonByLabel(hero!, '取消').click())
  expect(hero!.querySelector('.item-delete-confirm')).toBeNull()
  expect(rig.session.getHistoryVersion()).toBe(historyBeforeCancel)
  expect(itemAt(rig)).toEqual(initialItem)
  expect(notices.length).toBe(noticesBeforeCancel)

  // 确认删除：真实引用 oracle 放行，带成功通知；撤销恢复完整物品。
  await act(async () => buttonByLabel(hero!, '删除').click())
  await act(async () => buttonByLabel(hero!, '确认').click())
  expect(notices.at(-1)).toEqual({ kind: 'info', message: '已删除 止血草；可用撤销恢复。' })
  expect(rig.session.getState().items).toEqual([])
  expect(host.textContent).toContain('项目还没有物品')
  undo(rig)
  expect(itemAt(rig)).toEqual(initialItem)
  expect(host.querySelector('.ds-object-hero__id')?.textContent).toBe('herb')
  validatedItemAuthorSnapshot(rig)
})
