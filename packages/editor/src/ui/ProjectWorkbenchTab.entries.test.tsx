// @vitest-environment jsdom
import { act } from 'react'
import { expect, test, vi } from 'vitest'
import {
  applyHistoryAction,
  buttonByText as button,
  pickCombobox as chooseSelectOption,
  typeDraft as input,
  fillAndBlur as setInputValue,
} from '../__tests__/form-gestures.js'
import { AddSceneCommand } from '../core/commands.js'
import { EditSession } from '../core/edit-session.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import {
  heroMeta,
  installProjectWorkbench,
  introVideoId,
  seedVideoAsset,
} from './__tests__/project-workbench-fixture.js'

const ui = installProjectWorkbench()

async function seedChallengeScene(session: EditSession): Promise<void> {
  await act(async () => {
    session.dispatch(
      new AddSceneCommand(
        { id: 'challenge', name: '挑战场景', path: 'content/scenes/challenge.json' },
        {
          id: 'challenge',
          mapId: 'start',
          entry: { pos: { col: 12, row: 0, height: 0 }, facing: 'down' },
          entities: [],
        },
      ),
    )
  })
}

async function listHeaderMenuButton(text: string): Promise<HTMLButtonElement> {
  const trigger = ui.host.querySelector<HTMLButtonElement>(
    '.project-outliner .ds-list-header [aria-label="更多操作"]',
  )
  expect(trigger, '更多操作菜单触发器').not.toBeNull()
  if (trigger!.getAttribute('aria-expanded') !== 'true')
    await act(async () => {
      trigger!.click()
    })
  const item = [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find(
    (candidate) => candidate.textContent?.includes(text),
  )
  expect(item, `菜单项「${text}」`).toBeDefined()
  return item!
}

test('无对象深链选中非首项的直接启动入口，显式对象仍精确定位', async () => {
  const state = ui.state()
  state.manifest.entryPoints = [
    ...state.manifest.entryPoints,
    {
      id: 'direct',
      label: '直接入口',
      scene: 'start',
      startWorld: { party: [], money: 20, inventory: [] },
    },
  ]
  state.manifest.defaultEntryId = 'direct'
  const session = new EditSession(state)

  await ui.render('entrypoint', session)
  expect(ui.host.querySelector('.project-center h1')?.textContent).toBe('直接入口')
  const selectedRow = ui.host.querySelector('.ds-catalog-row[aria-pressed="true"]')!
  expect(selectedRow.querySelector('.ds-catalog-row__title')?.textContent).toBe('直接入口')
  expect(selectedRow.querySelector('.ds-catalog-row__meta')?.textContent).toBe('direct')
  expect(selectedRow.querySelector('.ds-catalog-row__trailing .ds-tag')?.textContent).toBe(
    '直接启动',
  )
  expect(selectedRow.querySelector('.ds-catalog-row__leading')).toBeNull()
  const selectedItemSurface = selectedRow.parentElement
  expect(selectedItemSurface?.classList.contains('project-entry-item-content')).toBe(true)
  expect(selectedItemSurface?.querySelector('.project-entry-row-actions')).not.toBeNull()

  await ui.render('entrypoint', session, { focusObjectId: 'new-game' })
  expect(ui.host.querySelector('.project-center h1')?.textContent).toBe('新的故事')
})

test('新增入口深拷当前入口，直接启动项与最后一项删除受不变式保护', async () => {
  const state = ui.state()
  state.manifest.entryPoints.push({
    id: 'alternate',
    label: '备用入口',
    scene: 'start',
    introVideo: introVideoId,
    startWorld: {
      party: [],
      money: 88,
      inventory: [],
      resources: { alchemyEnergy: 7 },
    },
  })
  const session = new EditSession(state)
  await seedVideoAsset(session)
  await ui.render('entrypoint', session, { focusObjectId: 'alternate' })

  await act(async () =>
    ui.host.querySelector<HTMLButtonElement>('[aria-label="新增入口"]')!.click(),
  )
  assertProjectSaveValid(session.getState())
  const afterAdd = session.getState().manifest.entryPoints
  const created = afterAdd.at(-1)!
  expect(created).toMatchObject({
    label: '新入口',
    scene: 'start',
    introVideo: introVideoId,
    startWorld: { money: 88, resources: { alchemyEnergy: 7 } },
  })
  expect(created.startWorld).not.toBe(afterAdd[1]!.startWorld)

  const setDefault = await listHeaderMenuButton('设为直接启动入口')
  expect(setDefault.disabled).toBe(false)
  await act(async () => setDefault.click())
  expect(session.getState().manifest.defaultEntryId).toBe(created.id)

  expect((await listHeaderMenuButton('删除当前入口')).disabled).toBe(true)
})

test('只有一个入口时禁止删除', async () => {
  const single = ui.state()
  const singleSession = new EditSession(single)
  await ui.render('entrypoint', singleSession)
  expect((await listHeaderMenuButton('删除当前入口')).disabled).toBe(true)
})

test('[reorder-family:project-entry-party] 入口 handle 重排一次只写一条命令，并保持直接启动 ID 不变', async () => {
  const state = ui.state()
  state.manifest.entryPoints.push(
    {
      id: 'alternate',
      label: '备用入口',
      scene: 'start',
      startWorld: { party: [], money: 0, inventory: [] },
    },
    {
      id: 'challenge',
      label: '挑战入口',
      scene: 'start',
      startWorld: { party: [], money: 0, inventory: [] },
    },
  )
  const session = new EditSession(state)
  await ui.render('entrypoint', session, { focusObjectId: 'alternate' })

  expect(
    ui.host.querySelectorAll('.project-entry-row-actions.ds-action-group[data-density="compact"]'),
  ).toHaveLength(3)

  const handle = [...ui.host.querySelectorAll<HTMLButtonElement>('[data-ds-reorder-handle]')].find(
    (candidate) => candidate.getAttribute('aria-label')?.includes('备用入口'),
  )!
  await act(async () => {
    for (let index = 0; index < 20; index += 1)
      handle.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }))
  })
  expect(session.getHistoryVersion()).toBe(0)
  await act(async () => {
    handle.focus()
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  })
  expect(session.getHistoryVersion()).toBe(1)
  expect(session.getState().manifest.entryPoints.map((entry) => entry.id)).toEqual([
    'alternate',
    'new-game',
    'challenge',
  ])
  expect(session.getState().manifest.defaultEntryId).toBe('new-game')
  expect(
    ui.host.querySelector('.ds-catalog-row[data-selected="true"] .ds-catalog-row__title')
      ?.textContent,
  ).toBe('备用入口')

  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(session.getState().manifest.entryPoints.map((entry) => entry.id)).toEqual([
    'new-game',
    'alternate',
    'challenge',
  ])
  expect(session.getState().manifest.defaultEntryId).toBe('new-game')
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(session.getState().manifest.entryPoints.map((entry) => entry.id)).toEqual([
    'alternate',
    'new-game',
    'challenge',
  ])
  expect(session.getState().manifest.defaultEntryId).toBe('new-game')
  expect(
    ui.host.querySelector('.ds-catalog-row[data-selected="true"] .ds-catalog-row__title')
      ?.textContent,
  ).toBe('备用入口')
})

test('[action-group:project-entry-points] 长名称与稳定 ID 保留完整 DOM、动作名称和 tooltip 关系', async () => {
  const state = ui.state()
  const longChineseLabel = '这是一个必须完整保留的超长中文入口名称用于动作组验收'
  const longEnglishLabel = 'AlternateEntryWithFortyVisibleAsciiCharacters'
  const longId = `entry-${'x'.repeat(58)}`
  const startWorld = state.manifest.entryPoints[0]!.startWorld
  state.manifest.defaultEntryId = longId
  state.manifest.entryPoints = [
    {
      id: longId,
      label: longChineseLabel,
      scene: 'start',
      startWorld: structuredClone(startWorld),
    },
    {
      id: 'entry-english',
      label: longEnglishLabel,
      scene: 'start',
      startWorld: structuredClone(startWorld),
    },
    {
      id: 'entry-third',
      label: '第三入口',
      scene: 'start',
      startWorld: structuredClone(startWorld),
    },
  ]
  const session = new EditSession(state)
  await ui.render('entrypoint', session, { focusObjectId: longId })

  const rows = [...ui.host.querySelectorAll<HTMLElement>('.project-entry-item-content')]
  expect(rows).toHaveLength(3)
  for (const [index, row] of rows.entries()) {
    const entry = state.manifest.entryPoints[index]!
    expect(row.querySelector('.ds-catalog-row__title')?.textContent).toBe(entry.label)
    expect(row.querySelector('.ds-catalog-row__meta')?.textContent).toBe(entry.id)
    const actions = row.querySelector<HTMLElement>(
      '.project-entry-row-actions.ds-action-group[data-density="compact"]',
    )!
    const buttons = [...actions.querySelectorAll<HTMLButtonElement>('.ds-icon-button')]
    expect(buttons).toHaveLength(2)
    for (const action of buttons) {
      const label = action.getAttribute('aria-label')
      const tooltipId = action.getAttribute('aria-describedby')
      expect(label).toContain(entry.label)
      expect(tooltipId).toBeTruthy()
      expect(document.getElementById(tooltipId!)?.textContent).toBe(label)
      expect(action.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
      expect(action.querySelector('svg')?.getAttribute('focusable')).toBe('false')
    }
  }
})

test('复制入口与删除非默认入口各写一条命令，并可单步撤销重做', async () => {
  const state = ui.state()
  state.manifest.entryPoints.push({
    id: 'alternate',
    label: '备用入口',
    scene: 'start',
    startWorld: { party: [], money: 18, inventory: [] },
  })
  const session = new EditSession(state)
  await ui.render('entrypoint', session, { focusObjectId: 'alternate' })

  const cloneButton = await listHeaderMenuButton('复制当前入口')
  await act(async () => cloneButton.click())
  expect(session.getHistoryVersion()).toBe(1)
  const copy = session.getState().manifest.entryPoints.at(-1)!
  expect(copy).toMatchObject({ label: '备用入口 副本', scene: 'start' })
  expect(copy.startWorld).not.toBe(session.getState().manifest.entryPoints[1]!.startWorld)

  const deleteButton = await listHeaderMenuButton('删除当前入口')
  await act(async () => deleteButton.click())
  expect(session.getHistoryVersion()).toBe(2)
  expect(session.getState().manifest.entryPoints.some((entry) => entry.id === copy.id)).toBe(false)
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(session.getState().manifest.entryPoints.some((entry) => entry.id === copy.id)).toBe(true)
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(session.getState().manifest.entryPoints.some((entry) => entry.id === copy.id)).toBe(false)
})

test('entrypoint 页标签与起始场景经 SetStartupEntriesCommand 原子提交，undo/redo 对称且全程过保存门', async () => {
  const session = new EditSession(ui.state())
  await ui.render('entrypoint', session)
  await seedChallengeScene(session)

  const entry = () => session.getState().manifest.entryPoints[0]!
  const initialEntry = structuredClone(entry())
  expect(initialEntry).toEqual({
    id: 'new-game',
    label: '新的故事',
    scene: 'start',
    startWorld: { party: ['hero'], money: 0, inventory: [] },
  })

  const labelHistory = session.getHistoryVersion()
  await setInputValue(ui.host.querySelector<HTMLInputElement>('#entry-label')!, '新的故事·改')
  expect(session.getHistoryVersion()).toBe(labelHistory + 1)
  expect(entry()).toEqual({ ...initialEntry, label: '新的故事·改' })
  assertProjectSaveValid(session.getState())
  expect(
    ui.host.querySelector('.ds-catalog-row[data-selected="true"] .ds-catalog-row__title')
      ?.textContent,
  ).toBe('新的故事·改')
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(entry()).toEqual(initialEntry)
  expect(ui.host.querySelector<HTMLInputElement>('#entry-label')!.value).toBe('新的故事')
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(entry().label).toBe('新的故事·改')

  const sceneHistory = session.getHistoryVersion()
  await chooseSelectOption(
    ui.host.querySelector<HTMLButtonElement>('#entry-scene')!,
    '挑战场景 · challenge',
  )
  expect(session.getHistoryVersion()).toBe(sceneHistory + 1)
  expect(entry().scene).toBe('challenge')
  assertProjectSaveValid(session.getState())
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(entry().scene).toBe('start')
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(entry().scene).toBe('challenge')
})
test('绑定入口视频后再清空，撤销恢复视频，重做移除字段', async () => {
  const session = new EditSession(ui.state())
  await ui.render('entrypoint', session)
  await seedVideoAsset(session)
  const entry = () => session.getState().manifest.entryPoints[0]!
  const initialEntry = structuredClone(entry())
  const bindHistory = session.getHistoryVersion()
  await chooseSelectOption(
    ui.host.querySelector<HTMLButtonElement>('#entry-intro-video')!,
    '开场商标',
  )
  expect(session.getHistoryVersion()).toBe(bindHistory + 1)
  expect(entry().introVideo).toBe(introVideoId)
  assertProjectSaveValid(session.getState())
  expect(ui.host.querySelector<HTMLButtonElement>('#entry-intro-video')!.textContent).toContain(
    '开场商标',
  )
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect('introVideo' in entry()).toBe(false)
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(entry().introVideo).toBe(introVideoId)

  const clearHistory = session.getHistoryVersion()
  await chooseSelectOption(
    ui.host.querySelector<HTMLButtonElement>('#entry-intro-video')!,
    '无（由场景脚本负责叙事）',
  )
  expect(session.getHistoryVersion()).toBe(clearHistory + 1)
  expect(entry()).toEqual(initialEntry)
  expect('introVideo' in entry()).toBe(false)
  assertProjectSaveValid(session.getState())
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(entry().introVideo).toBe(introVideoId)
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect('introVideo' in entry()).toBe(false)
})

test('新增入口默认深拷直接启动入口且数据隔离；删除选中入口后回选直接启动入口并通知 focus', async () => {
  const onObjectFocus = vi.fn()
  const session = new EditSession(ui.state())
  await ui.render('entrypoint', session, { onObjectFocus })
  // 先把直接启动入口金钱改为 88（真命令），作为深拷来源证据。
  await setInputValue(ui.host.querySelector<HTMLInputElement>('#start-world-money')!, '88')
  expect(session.getState().manifest.entryPoints[0]!.startWorld.money).toBe(88)

  // 无显式深链时默认选中直接启动入口；新增入口必须深拷它（selected ?? findDefaultEntry）。
  const addHistory = session.getHistoryVersion()
  await act(async () => {
    ui.host.querySelector<HTMLButtonElement>('[aria-label="新增入口"]')!.click()
  })
  expect(session.getHistoryVersion()).toBe(addHistory + 1)
  expect(session.getState().manifest.entryPoints.map((entry) => entry.id)).toEqual([
    'new-game',
    'entry-1',
  ])
  const created = session.getState().manifest.entryPoints[1]!
  expect(created).toEqual({
    id: 'entry-1',
    label: '新入口',
    scene: 'start',
    startWorld: { party: ['hero'], money: 88, inventory: [] },
  })
  expect(created.startWorld).not.toBe(session.getState().manifest.entryPoints[0]!.startWorld)
  expect(onObjectFocus).toHaveBeenLastCalledWith('entry-1')
  expect(ui.host.querySelector('.project-center h1')?.textContent).toBe('新入口')
  expect(heroMeta(ui.host).textContent).toContain('菜单入口 · 稳定 id')

  await setInputValue(ui.host.querySelector<HTMLInputElement>('#start-world-money')!, '12')
  expect(session.getState().manifest.entryPoints[1]!.startWorld.money).toBe(12)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.money).toBe(88)

  const setDefault = await listHeaderMenuButton('设为直接启动入口')
  expect(setDefault.disabled).toBe(false)
  const defaultHistory = session.getHistoryVersion()
  await act(async () => {
    setDefault.click()
  })
  expect(session.getHistoryVersion()).toBe(defaultHistory + 1)
  expect(session.getState().manifest.defaultEntryId).toBe('entry-1')
  expect(heroMeta(ui.host).textContent).toContain('直接启动 · 稳定 id')
  expect((await listHeaderMenuButton('删除当前入口')).disabled).toBe(true)

  await act(async () => {
    ;[...ui.host.querySelectorAll<HTMLElement>('.ds-catalog-row')]
      .find((row) => row.querySelector('.ds-catalog-row__title')?.textContent === '新的故事')!
      .click()
  })
  expect(onObjectFocus).toHaveBeenLastCalledWith('new-game')
  expect(ui.host.querySelector('.project-center h1')?.textContent).toBe('新的故事')
  const removeButton = await listHeaderMenuButton('删除当前入口')
  expect(removeButton.disabled).toBe(false)
  const removeHistory = session.getHistoryVersion()
  await act(async () => {
    removeButton.click()
  })
  expect(session.getHistoryVersion()).toBe(removeHistory + 1)
  expect(session.getState().manifest.entryPoints.map((entry) => entry.id)).toEqual(['entry-1'])
  expect(onObjectFocus).toHaveBeenLastCalledWith('entry-1')
  expect(ui.host.querySelector('.project-center h1')?.textContent).toBe('新入口')

  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(session.getState().manifest.entryPoints.map((entry) => entry.id)).toEqual([
    'new-game',
    'entry-1',
  ])
  expect(session.getState().manifest.defaultEntryId).toBe('entry-1')
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(session.getState().manifest.defaultEntryId).toBe('new-game')
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(session.getState().manifest.entryPoints.map((entry) => entry.id)).toEqual(['entry-1'])
  assertProjectSaveValid(session.getState())
})

test('开局金钱单独提交并随撤销重做恢复', async () => {
  const session = new EditSession(ui.state())
  await ui.render('entrypoint', session)
  const startWorld = () => session.getState().manifest.entryPoints[0]!.startWorld
  expect(startWorld()).toEqual({ party: ['hero'], money: 0, inventory: [] })

  const moneyHistory = session.getHistoryVersion()
  await setInputValue(ui.host.querySelector<HTMLInputElement>('#start-world-money')!, '250')
  expect(session.getHistoryVersion()).toBe(moneyHistory + 1)
  expect(startWorld().money).toBe(250)
  assertProjectSaveValid(session.getState())
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(startWorld().money).toBe(0)
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(startWorld().money).toBe(250)
})

// 只在内存构造损坏入口。验证修复视图，并不假定常规加载会接纳这个 ID。
test('入口修复锁定稳定 ID，去空格后仍重名不能应用，修正作为一笔撤销', async () => {
  const state = ui.state()
  state.manifest.entryPoints.push({ ...structuredClone(state.manifest.entryPoints[0]!), id: ' ' })
  const session = new EditSession(state)
  expect(() => assertProjectSaveValid(session.getState())).toThrow(/入口|entry/i)
  await ui.render('entrypoint', session)
  expect(ui.host.querySelector<HTMLInputElement>('#entry-id-repair-0')!.disabled).toBe(true)
  const field = ui.host.querySelector<HTMLInputElement>('#entry-id-repair-1')!
  const apply = button(ui.host, '应用 id 修复')
  expect(apply.disabled).toBe(true)
  await input(field, ' new-game ')
  expect(apply.disabled).toBe(true)
  await input(field, ' side ')
  expect(apply.disabled).toBe(false)
  expect(session.getHistoryVersion()).toBe(0)
  await act(async () => apply.click())
  const ids = () => session.getState().manifest.entryPoints.map((entry) => entry.id)
  expect(ids()).toEqual(['new-game', 'side'])
  expect(session.getState().manifest.defaultEntryId).toBe('new-game')
  expect(session.getHistoryVersion()).toBe(1)
  assertProjectSaveValid(session.getState())
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(ids()).toEqual(['new-game', ' '])
})
