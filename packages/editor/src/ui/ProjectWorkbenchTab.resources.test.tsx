// @vitest-environment jsdom
import type { ItemData, StartWorld } from '@type-pal/content'
import { act, useState } from 'react'
import { expect, test } from 'vitest'
import {
  applyHistoryAction,
  buttonByText as button,
  typeDraft as input,
  fillAndBlur as setInputValue,
} from '../__tests__/form-gestures.js'
import { EditSession } from '../core/edit-session.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import {
  chooseAddPickerOption,
  installProjectWorkbench,
  liveAnnouncement,
  nextAnimationFrame,
  resourceItem,
} from './__tests__/project-workbench-fixture.js'
import { deriveStartWorldResourceCandidates, StartWorldFields } from './ProjectWorkbenchTab.js'

const ui = installProjectWorkbench()

function addPickerTrigger(host: HTMLElement, adoptionId: string): HTMLButtonElement | null {
  return host.querySelector<HTMLButtonElement>(
    `[data-ds-add-picker-adoption="${adoptionId}"] button`,
  )
}
function ResourceHarness(props: { items?: ItemData[]; initialResources?: Record<string, number> }) {
  const { items = [], initialResources } = props
  const [value, setValue] = useState<StartWorld>({
    party: [],
    money: 0,
    inventory: [],
    ...(initialResources ? { resources: initialResources } : {}),
  })
  return (
    <StartWorldFields
      value={value}
      actors={[]}
      items={items}
      poisons={[]}
      locale={{}}
      onChange={setValue}
    />
  )
}

test('世界资源候选按稳定物品 id 聚合、去重并排除 collectValue', () => {
  const candidates = deriveStartWorldResourceCandidates([
    resourceItem('z-item', '炼丹炉·水纹', ['spiritWater', 'spiritWater']),
    resourceItem('a-item', '灵泉水', ['spiritWater', 'collectValue']),
    resourceItem('b-item', '星尘瓶', ['starDust']),
  ])

  expect(candidates).toEqual([
    {
      key: 'spiritWater',
      label: '灵泉水、炼丹炉·水纹',
      consumerItemIds: ['a-item', 'z-item'],
    },
    { key: 'starDust', label: '星尘瓶', consumerItemIds: ['b-item'] },
  ])
})

test('资源面板落实 2×2 状态矩阵、可读候选、repair 与真实零候选空态', async () => {
  const items = [
    resourceItem('a-item', '灵泉水', ['spiritWater', 'collectValue']),
    resourceItem('z-item', '炼丹炉·水纹超级长名称用于验证完整提示', ['spiritWater']),
    resourceItem('star-item', '星尘瓶', ['starDust']),
  ]
  await act(async () =>
    ui.root.render(
      <ResourceHarness
        key="resource-matrix"
        items={items}
        initialResources={{ starDust: 2, legacyEnergy: 7 }}
      />,
    ),
  )

  expect(ui.host.querySelector('input[aria-label="新世界资源稳定键"]')).toBeNull()
  expect(ui.host.textContent).toContain('星尘瓶')
  expect(ui.host.textContent).toContain('未被使用的资源')
  expect(ui.host.textContent).toContain('legacyEnergy')
  expect(ui.host.textContent).not.toContain('collectValue')
  const trigger = button(ui.host, '添加资源')
  expect(trigger).not.toBeNull()
  const dialog = await chooseAddPickerOption(
    trigger,
    '灵泉水、炼丹炉·水纹超级长名称用于验证完整提示',
  )
  const search = dialog.querySelector<HTMLInputElement>('input[type="search"]')!
  expect(search.getAttribute('role')).toBe('combobox')
  expect(dialog.getAttribute('aria-describedby')).toBeTruthy()
  await input(search, '灵泉水')
  expect(dialog.querySelectorAll('[role="option"]')).toHaveLength(1)
  await act(async () =>
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
  )
  expect(dialog.querySelector('[role="listbox"]')).toBeNull()
  await input(search, '')
  await act(async () =>
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })),
  )
  const resourceOption = [...dialog.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (candidate) => candidate.textContent?.includes('灵泉水、炼丹炉·水纹超级长名称用于验证完整提示'),
  )!
  expect(resourceOption.querySelector('.ds-add-picker-option__leading')).toBeNull()
  expect(
    resourceOption.querySelector('.ds-add-picker-option__identity .ds-control--monospace')
      ?.textContent,
  ).toBe('spiritWater')
  expect(resourceOption.querySelector('.ds-add-picker-option__detail')?.textContent).toBe(
    '用于物品的资源抽取',
  )
  expect(resourceOption.querySelector('.ds-add-picker-option__trailing')?.textContent).toBe(
    '2 个使用方',
  )
  await act(async () => resourceOption.click())
  await act(async () => button(dialog, '添加资源').click())
  await nextAnimationFrame()
  expect(document.activeElement).toBe(
    ui.host.querySelector('[aria-labelledby="start-world-resources-heading"]'),
  )
  const addedInput = ui.host.querySelector<HTMLInputElement>(
    'input[aria-label="灵泉水、炼丹炉·水纹超级长名称用于验证完整提示（资源 spiritWater）初始值"]',
  )!
  expect(addedInput).not.toBeNull()
  await act(async () =>
    ui.host
      .querySelector<HTMLButtonElement>(
        '[aria-label="删除灵泉水、炼丹炉·水纹超级长名称用于验证完整提示使用的初始世界资源"]',
      )!
      .click(),
  )
  await nextAnimationFrame()
  expect(document.activeElement).toBe(addPickerTrigger(ui.host, 'project/startup-resource'))
  await act(async () =>
    ui.host
      .querySelector<HTMLButtonElement>('[aria-label="清理未被使用的世界资源 legacyEnergy"]')!
      .click(),
  )
  await nextAnimationFrame()
  expect(document.activeElement).toBe(addPickerTrigger(ui.host, 'project/startup-resource'))
  expect(liveAnnouncement(ui.host).textContent).toContain('已清理未被使用的世界资源 legacyEnergy')

  await act(async () =>
    ui.root.render(
      <ResourceHarness
        key="resource-zero-candidate"
        items={[resourceItem('reserved', '葫芦', ['collectValue'])]}
        initialResources={{ legacyEnergy: 7 }}
      />,
    ),
  )
  expect(ui.host.textContent).toContain('本项目没有需要为入口设置初值的自定义资源')
  expect(ui.host.textContent).toContain('未被使用的资源')
  expect(addPickerTrigger(ui.host, 'project/startup-resource')).toBeNull()
})

test('资源候选直接消费 live items，物品效果变化后同步出现', async () => {
  await act(async () => ui.root.render(<ResourceHarness items={[]} />))
  expect(addPickerTrigger(ui.host, 'project/startup-resource')).toBeNull()

  await act(async () =>
    ui.root.render(
      <ResourceHarness items={[resourceItem('live-item', '即时炼化物品', ['livePool'])]} />,
    ),
  )
  const trigger = button(ui.host, '添加资源')
  expect(trigger).not.toBeNull()
  const dialog = await chooseAddPickerOption(trigger, '即时炼化物品')
  expect(dialog.querySelector('[role="option"]')?.textContent).toContain('即时炼化物品')
})

test('[add-picker:project/startup-resource] 世界资源确认新增为 0，提交、删除各自只写一条命令', async () => {
  const state = ui.state()
  state.items = [resourceItem('alchemy-item', '炼化壶', ['alchemyEnergy'])]
  state.manifest.entryPoints[0]!.startWorld.resources = { legacyEnergy: 4 }
  state.manifest.entryPoints.push({
    id: 'other',
    label: '其他入口',
    scene: 'start',
    startWorld: { party: [], money: 0, inventory: [], resources: { alchemyEnergy: 3 } },
  })
  const session = new EditSession(state)
  await ui.render('entrypoint', session)

  const beforeRepair = session.getHistoryVersion()
  await act(async () =>
    ui.host
      .querySelector<HTMLButtonElement>('[aria-label="清理未被使用的世界资源 legacyEnergy"]')!
      .click(),
  )
  expect(session.getHistoryVersion()).toBe(beforeRepair + 1)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.resources).toBeUndefined()
  expect(liveAnnouncement(ui.host).textContent).toContain('已清理未被使用的世界资源 legacyEnergy')
  expect(await applyHistoryAction(session, 'undo')).toBe(true)

  const resourceTrigger = button(ui.host, '添加资源')
  const cancelledResourceDialog = await chooseAddPickerOption(resourceTrigger, '炼化壶')
  await act(async () => button(cancelledResourceDialog, '取消').click())
  await nextAnimationFrame()
  expect(document.activeElement).toBe(resourceTrigger)

  const resourceDialog = await chooseAddPickerOption(resourceTrigger, '炼化壶')
  const beforeAdd = session.getHistoryVersion()
  await act(async () => button(resourceDialog, '添加资源').click())
  await nextAnimationFrame()
  expect(session.getHistoryVersion()).toBe(beforeAdd + 1)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.resources).toEqual({
    legacyEnergy: 4,
    alchemyEnergy: 0,
  })
  expect(resourceTrigger.isConnected).toBe(false)
  expect(document.activeElement).toBe(
    ui.host.querySelector('[aria-labelledby="start-world-resources-heading"]'),
  )
  expect(session.getState().manifest.entryPoints[1]!.startWorld.resources).toEqual({
    alchemyEnergy: 3,
  })
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.resources).toEqual({
    legacyEnergy: 4,
  })
  expect(button(ui.host, '添加资源').textContent).toContain('添加资源')
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(ui.host.textContent).toContain('当前入口已配置所有正在使用的自定义资源')

  const valueInput = ui.host.querySelector<HTMLInputElement>(
    'input[aria-label="炼化壶（资源 alchemyEnergy）初始值"]',
  )!
  const beforeValue = session.getHistoryVersion()
  await input(valueInput, '9')
  await act(async () =>
    valueInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })),
  )
  await act(async () => valueInput.blur())
  expect(session.getHistoryVersion()).toBe(beforeValue + 1)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.resources).toEqual({
    legacyEnergy: 4,
    alchemyEnergy: 9,
  })

  const beforeDelete = session.getHistoryVersion()
  await act(async () =>
    ui.host
      .querySelector<HTMLButtonElement>('[aria-label="删除炼化壶使用的初始世界资源"]')!
      .click(),
  )
  expect(session.getHistoryVersion()).toBe(beforeDelete + 1)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.resources).toEqual({
    legacyEnergy: 4,
  })
  expect(liveAnnouncement(ui.host).textContent).toContain('已删除炼化壶使用的初始世界资源')
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.resources).toEqual({
    legacyEnergy: 4,
    alchemyEnergy: 9,
  })
})
test('入口工作台只在标题区采用三个 Add Picker，重复行 density 保持不变', async () => {
  const state = ui.state()
  state.items = [
    resourceItem('item.a', '道具 A', ['alchemyEnergy']),
    resourceItem('item.b', '道具 B', ['starDust']),
  ]
  state.manifest.entryPoints[0]!.startWorld.party = ['hero']
  state.manifest.entryPoints[0]!.startWorld.inventory = [{ itemId: 'item.a', count: 2 }]
  state.manifest.entryPoints[0]!.startWorld.resources = { alchemyEnergy: 4 }
  const session = new EditSession(state)
  await ui.render('entrypoint', session)

  const composers = [...ui.host.querySelectorAll<HTMLElement>('.ds-inline-composer')]
  expect(composers).toHaveLength(0)
  const pickers = [...ui.host.querySelectorAll<HTMLElement>('[data-ds-add-picker-adoption]')]
  expect(pickers.map((picker) => picker.dataset.dsAddPickerAdoption).sort()).toEqual([
    'project/startup-inventory',
    'project/startup-party',
    'project/startup-resource',
  ])
  expect(pickers.every((picker) => picker.closest('.project-title-row'))).toBe(true)

  const rows = [...ui.host.querySelectorAll<HTMLElement>('.ds-repeat-row')]
  expect(rows.length).toBeGreaterThanOrEqual(3)
  for (const row of rows) {
    expect(row.querySelector('.ds-input--compact, .ds-select--compact, .ds-button--compact')).toBe(
      null,
    )
  }
})

test('从零新增到删除最后一项资源，保存不写空对象，撤销后保留原值', async () => {
  const state = ui.state()
  state.items = [resourceItem('lamp', '炼化壶', ['alchemyEnergy'])]
  const session = new EditSession(state)
  await ui.render('entrypoint', session)
  const startWorld = () => session.getState().manifest.entryPoints[0]!.startWorld
  const resourceDialog = await chooseAddPickerOption(
    button(ui.host, '添加资源'),
    '炼化壶使用的资源',
  )
  const addResourceHistory = session.getHistoryVersion()
  await act(async () => {
    button(resourceDialog, '添加资源').click()
  })
  await nextAnimationFrame()
  expect(session.getHistoryVersion()).toBe(addResourceHistory + 1)
  expect(startWorld().resources).toEqual({ alchemyEnergy: 0 })
  assertProjectSaveValid(session.getState())

  // 资源值编辑与 undo/redo。
  await setInputValue(
    ui.host.querySelector<HTMLInputElement>('[aria-label="炼化壶（资源 alchemyEnergy）初始值"]')!,
    '9',
  )
  expect(startWorld().resources).toEqual({ alchemyEnergy: 9 })
  assertProjectSaveValid(session.getState())
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(startWorld().resources).toEqual({ alchemyEnergy: 0 })
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(startWorld().resources).toEqual({ alchemyEnergy: 9 })

  const removeResourceHistory = session.getHistoryVersion()
  await act(async () => {
    button(ui.host, '删除炼化壶使用的初始世界资源').click()
  })
  expect(session.getHistoryVersion()).toBe(removeResourceHistory + 1)
  expect(startWorld().resources).toBeUndefined()
  expect(liveAnnouncement(ui.host).textContent).toContain('已删除炼化壶使用的初始世界资源')
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(startWorld().resources).toEqual({ alchemyEnergy: 9 })
  assertProjectSaveValid(session.getState())
})

test('自定义资源 __proto__ 按自有键加入并能修改初始值', async () => {
  const state = ui.state()
  state.items = [resourceItem('lamp', '资源灯', ['__proto__'])]
  const session = new EditSession(state)
  assertProjectSaveValid(session.getState())
  await ui.render('entrypoint', session)
  const dialog = await chooseAddPickerOption(button(ui.host, '添加资源'), '资源灯使用的资源')
  await act(async () => button(dialog, '添加资源').click())
  await nextAnimationFrame()
  const resources = () => session.getState().manifest.entryPoints[0]!.startWorld.resources
  expect(resources()).toEqual({ ['__proto__']: 0 })
  const value = ui.host.querySelector<HTMLInputElement>(
    '[aria-label="资源灯（资源 __proto__）初始值"]',
  )!
  await setInputValue(value, '12')
  expect(resources()).toEqual({ ['__proto__']: 12 })
  assertProjectSaveValid(session.getState())
})
