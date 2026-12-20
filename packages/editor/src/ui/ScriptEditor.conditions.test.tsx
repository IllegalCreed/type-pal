// @vitest-environment jsdom

import type { AuthorCommand } from '@type-pal/content'
import { act } from 'react'
import { describe, expect, test, vi } from 'vitest'
import { chooseComboboxOption } from './__tests__/dom-gestures.js'
import {
  choose,
  click,
  commandForm,
  input as setField,
} from './__tests__/script-command-dialog-fixture.js'
import { describeCanonicalCommand } from './script-command-description.js'

type Branch = Extract<AuthorCommand, { kind: 'branch' }>
const initial = (): Branch => ({
  kind: 'branch',
  cond: { kind: 'flag', flag: 'opened', is: true },
  then: [{ kind: 'wait', ms: 40 }],
  else: [{ kind: 'wait', ms: 80 }],
})

async function chooseSceneConditionTarget(sceneId: string) {
  const scene = [
    ...document.querySelectorAll<HTMLLabelElement>('.canonical-condition-editor label'),
  ].find((label) => label.firstElementChild?.textContent === '场景')
  const trigger = scene && document.getElementById(scene.htmlFor)
  if (!trigger) throw new Error('当前场景条件没有场景选择器')
  await chooseComboboxOption(trigger, sceneId)
}

describe('当前脚本条件编辑器的真实弹窗流程', () => {
  test('数值条件选择真实登记变量并设置比较/阈值，保留原分支体', async () => {
    const input = initial()
    const f = await commandForm(input, { requireLeafFormRow: false })
    await choose('条件', '数值')
    await choose('数值 id', '数量')
    await choose('比较', '>=')
    await setField('值', 3)
    await f.finish({ ...input, cond: { kind: 'var', var: 'count', op: '>=', value: 3 } })
  })

  test.each([
    { option: '背包持有物品', kind: 'hasItem' as const, itemId: 'trial-herb', label: 'trial.herb' },
    { option: '拥有物品', kind: 'ownsItem' as const, itemId: 'trial-herb', label: 'trial.herb' },
    {
      option: '已装备物品',
      kind: 'itemEquipped' as const,
      itemId: 'trial-sword',
      label: 'trial.sword',
    },
  ])('$option 只提交当前项目登记的物品身份与数量', async ({ option, kind, itemId, label }) => {
    const input = initial()
    const f = await commandForm(input, { requireLeafFormRow: false })
    await choose('条件', option)
    await choose('物品', label)
    await setField('至少', 3)
    await f.finish({ ...input, cond: { kind, itemId, atLeast: 3 } })
  })

  test.each([
    { option: '概率', condition: { kind: 'chance', percent: 50 } },
    { option: '全队满血', condition: { kind: 'allFullHp' } },
    { option: '金钱', condition: { kind: 'hasMoney', atLeast: 0 } },
  ] satisfies Array<{
    option: string
    condition: Branch['cond']
  }>)('$option 从当前 flag 草稿切换，保留两臂并只提交一次', async ({ option, condition }) => {
    const input = initial()
    const f = await commandForm(input, { requireLeafFormRow: false })
    expect(document.querySelector('[role="dialog"] .canonical-condition-editor')).not.toBeNull()
    await choose('条件', option)
    await f.finish({ ...input, cond: condition })
  })

  test('选择已登记场景后关闭，重新打开仍是原条件和两臂', async () => {
    const form = await commandForm(initial(), { requireLeafFormRow: false })
    await choose('条件', '当前场景')
    await chooseSceneConditionTarget('other')
    await click('关闭')
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    form.pending()
    const line = document.querySelector<HTMLElement>('[data-command-path="0"]')
    if (!line) throw new Error('缺少原分支指令行')
    await act(async () => line.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })))
    expect(document.querySelector('.canonical-condition-editor')?.textContent).toContain('开关')
    await form.finishUnchanged()
  })

  test('切换为当前场景条件时提交选择的场景 ID', async () => {
    const original = initial()
    const form = await commandForm(original, { requireLeafFormRow: false })
    await choose('条件', '当前场景')
    await chooseSceneConditionTarget('other')
    await form.finish({ ...original, cond: { kind: 'currentScene', scene: 'other' } })
  })

  test.each([
    {
      option: '实体状态',
      condition: { kind: 'entityState', is: 4 },
      field: { label: '状态', value: 4 },
    },
    { option: '实体在场', condition: { kind: 'entityInScene' }, field: undefined },
    {
      option: '面向实体',
      condition: { kind: 'facingEntity', range: 2 },
      field: { label: '距离', value: 2 },
    },
  ] as const)('$option 使用当前工程的实体地址', async ({ option, condition, field }) => {
    const original = initial()
    const form = await commandForm(original, { includeEntity: true, requireLeafFormRow: false })
    await choose('条件', option)
    if (field) await setField(field.label, field.value)
    await form.finish({
      ...original,
      cond: { ...condition, target: { scene: 'start', entity: 'npc' } },
    })
  })

  test.each([
    { option: '全部满足', kind: 'all' },
    { option: '任一满足', kind: 'any' },
  ] as const)('$option 新增真实开关条件，保留已有子项与分支', async ({ kind }) => {
    const original: Branch = {
      ...initial(),
      cond: { kind, of: [{ kind: 'allFullHp' }] },
    }
    const form = await commandForm(original, { requireLeafFormRow: false })
    await click('添加条件')
    await choose('开关 id', '准备 · ready')
    await form.finish({
      ...original,
      cond: { kind, of: [{ kind: 'allFullHp' }, { kind: 'flag', flag: 'ready', is: true }] },
    })
  })

  test('取反条件编辑内部开关期望值时保留取反与分支', async () => {
    const original: Branch = {
      ...initial(),
      cond: { kind: 'not', cond: { kind: 'flag', flag: 'opened', is: true } },
    }
    const form = await commandForm(original, { requireLeafFormRow: false })
    await choose('期望', '为假')
    await form.finish({
      ...original,
      cond: { kind: 'not', cond: { kind: 'flag', flag: 'opened', is: false } },
    })
  })
})

test('队伍成员条件提交当前工程的角色 ID，并保留两个分支', async () => {
  const original = initial()
  const form = await commandForm(original, { requireLeafFormRow: false })
  await choose('条件', '队伍成员')
  await choose('队员', '队员2（ally-2）')
  await form.finish({ ...original, cond: { kind: 'inParty', actorId: 'ally-2' } })
})

test('两实体距离条件独立定位起点和目标，提交小数距离时保留两个完整地址', async () => {
  const from = { scene: 'start', entity: 'npc' }
  const to = { scene: 'start', entity: 'npc-2' }
  const command = {
    kind: 'branch' as const,
    cond: { kind: 'entitiesNear' as const, from, to, range: 0.5 },
    then: [],
    else: [],
  }
  const onOpenEntity = vi.fn()
  const f = await commandForm(command, {
    includeEntity: true,
    includeSecondEntity: true,
    requireLeafFormRow: false,
    onOpenEntity,
  })
  expect(describeCanonicalCommand(command, f.context).label).toContain('距离小于 0.5 格')
  const dialog = document.querySelector('[role="dialog"]')
  expect(dialog?.textContent).toContain('起点实体')
  expect(dialog?.textContent).toContain('目标实体')
  const links = [...(dialog?.querySelectorAll('button') ?? [])].filter((button) =>
    button.textContent?.startsWith('定位 '),
  )
  expect(links).toHaveLength(2)
  await act(async () => links[0]?.click())
  await act(async () => links[1]?.click())
  expect(onOpenEntity.mock.calls).toEqual([[from], [to]])
  await setField('距离小于（格）', 0.25)
  await f.finish({ ...command, cond: { ...command.cond, range: 0.25 } })
})
