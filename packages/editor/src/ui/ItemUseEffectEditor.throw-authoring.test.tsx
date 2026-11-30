// @vitest-environment jsdom
import { act } from 'react'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { buttonByLabel, fieldControlByLabel, setInputValue } from './__tests__/dom-gestures.js'
import { chooseSelectOption } from './__tests__/glm-data-battle-kit.js'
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

function undo(rig: ItemAuthoringProject): void {
  act(() => {
    expect(rig.session.undo()).toBe(true)
  })
}

function redo(rig: ItemAuthoringProject): void {
  act(() => {
    expect(rig.session.redo()).toBe(true)
  })
}

function combobox(scope: ParentNode, ariaLabel: string): HTMLButtonElement {
  const trigger = scope.querySelector<HTMLButtonElement>(
    `button[role="combobox"][aria-label="${ariaLabel}"]`,
  )
  expect(trigger, `组合框 ${ariaLabel}`).not.toBeNull()
  return trigger!
}

function effectCard(index: number): HTMLElement {
  const cards = host.querySelectorAll<HTMLElement>('[data-effect-editor-card]')
  expect(cards.length, `效果卡数量（期望 > ${index}）`).toBeGreaterThan(index)
  return cards[index]!
}

function throwSpec(rig: ItemAuthoringProject, itemId: string) {
  const item = rig.session.getState().items.find((candidate) => candidate.id === itemId)
  expect(item, `物品 ${itemId}`).toBeDefined()
  return item!.throw
}

test('投掷保留力量上下限及状态抵抗选项；删除到空时仍保存投掷能力', async () => {
  const rig = await loadItemAuthoringProject('item-throw-fields', {
    items: [
      {
        id: 'dart',
        name: '飞刀',
        desc: [],
        buyPrice: 0,
        sellPrice: 0,
        sellable: false,
        throw: { target: 'oneEnemy', effects: [{ kind: 'fixedDamage', amount: 5 }] },
      },
    ],
  })
  const { notices } = await page.render(rig)
  const initial = structuredClone(throwSpec(rig, 'dart'))

  // 改类：固定伤害 → 法术伤害（默认固定力量 1）。
  await chooseSelectOption(combobox(effectCard(0), '效果 1 类型'), '法术伤害')
  expect(throwSpec(rig, 'dart')?.effects).toEqual([
    {
      kind: 'magicDamage',
      baseDamage: 1,
      element: 'none',
      strength: { kind: 'fixed', value: 1 },
    },
  ])

  // 基础伤害字段提交 40。
  await setInputValue(fieldControlByLabel(effectCard(0), '基础伤害'), '40')
  expect(throwSpec(rig, 'dart')?.effects[0]).toMatchObject({ baseDamage: 40 })

  // 力量来源 → 按使用者武术随机：strength 形态整体切换。
  await chooseSelectOption(combobox(effectCard(0), '投掷力量来源'), '按使用者武术随机')
  expect(throwSpec(rig, 'dart')?.effects).toEqual([
    {
      kind: 'magicDamage',
      baseDamage: 40,
      element: 'none',
      strength: {
        kind: 'casterAttack',
        bonus: 0,
        multiplier: { kind: 'uniformInt', min: 0, max: 3 },
      },
    },
  ])

  // 倍率耦合：下限 5 → 上限被抬到 5；上限 2 → 下限被压到 2。
  await setInputValue(fieldControlByLabel(effectCard(0), '武术倍率下限'), '5')
  expect(throwSpec(rig, 'dart')?.effects[0]).toMatchObject({
    strength: {
      kind: 'casterAttack',
      bonus: 0,
      multiplier: { kind: 'uniformInt', min: 5, max: 5 },
    },
  })
  await setInputValue(fieldControlByLabel(effectCard(0), '武术倍率上限'), '2')
  expect(throwSpec(rig, 'dart')?.effects[0]).toMatchObject({
    strength: {
      kind: 'casterAttack',
      bonus: 0,
      multiplier: { kind: 'uniformInt', min: 2, max: 2 },
    },
  })

  // 追加第二条并改为施加状态：状态与被抵抗语义逐字段落库。
  await act(async () => buttonByLabel(host, '添加效果').click())
  expect(throwSpec(rig, 'dart')?.effects).toHaveLength(2)
  await chooseSelectOption(combobox(effectCard(1), '效果 2 类型'), '施加状态')
  expect(throwSpec(rig, 'dart')?.effects[1]).toEqual({
    kind: 'applyStatus',
    status: 'sleep',
    turns: 1,
    onResist: 'continue',
  })
  await chooseSelectOption(combobox(effectCard(1), '投掷施加状态'), '混乱')
  await chooseSelectOption(combobox(effectCard(1), '状态被抵抗后'), '停止当前目标的后续效果')
  expect(throwSpec(rig, 'dart')?.effects[1]).toEqual({
    kind: 'applyStatus',
    status: 'confused',
    turns: 1,
    onResist: 'stopTarget',
  })

  // 投掷目标切换全体敌人。
  await chooseSelectOption(combobox(host, '投掷目标'), '全体敌人')
  expect(throwSpec(rig, 'dart')?.target).toBe('allEnemies')
  validatedItemAuthorSnapshot(rig)

  // 删到空效果链后投掷保持启用，并能通过保存校验。
  await act(async () => {
    host.querySelector<HTMLButtonElement>('button[aria-label="删除效果 2"]')!.click()
  })
  expect(throwSpec(rig, 'dart')?.effects).toHaveLength(1)
  const beforeLastRemoval = structuredClone(throwSpec(rig, 'dart'))
  const lastRemove = host.querySelector<HTMLButtonElement>('button[aria-label="删除效果 1"]')!
  expect(lastRemove.disabled).toBe(false)
  await act(async () => lastRemove.click())
  const emptyThrow = { target: 'allEnemies', effects: [] }
  expect(throwSpec(rig, 'dart')).toEqual(emptyThrow)
  expect(host.textContent).toContain('投掷会消耗一份道具。')
  validatedItemAuthorSnapshot(rig)
  expect(notices.filter((notice) => notice?.kind === 'error')).toEqual([])
  undo(rig)
  expect(throwSpec(rig, 'dart')).toEqual(beforeLastRemoval)

  // 撤销逐步回初态，重做回空投掷状态。
  for (let step = 0; step < 11; step += 1) undo(rig)
  expect(throwSpec(rig, 'dart')).toEqual(initial)
  expect(rig.session.canUndo()).toBe(false)
  for (let step = 0; step < 12; step += 1) redo(rig)
  expect(throwSpec(rig, 'dart')).toEqual(emptyThrow)
  validatedItemAuthorSnapshot(rig)
})
