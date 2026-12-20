// @vitest-environment jsdom
import { validateStartWorld } from '@type-pal/content'
import { act } from 'react'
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
  addPartner,
  chooseAddPickerOption,
  conditionCheckbox,
  installProjectWorkbench,
  liveAnnouncement,
  nextAnimationFrame,
} from './__tests__/project-workbench-fixture.js'

const ui = installProjectWorkbench()

test('[add-picker:project/startup-party] 队伍确认添加、排序和移出各自保持单命令边界', async () => {
  const state = ui.state()

  const friend = addPartner(state)
  Object.assign(friend.battler!.baseStats, { hp: 80, maxHP: 80, mp: 50, maxMP: 50 })
  // 保留与本次移出无关的孤立覆盖，防止清理整张表的回归。
  state.manifest.entryPoints[0]!.startWorld.seedStats = {
    hero: { hp: 90 },
    friend: { hp: 40, mp: 20 },
    orphan: { mp: 1 },
  }
  const session = new EditSession(state)
  await ui.render('entrypoint', session)

  expect(ui.host.querySelector('.project-check-grid')).toBeNull()
  const adder = button(ui.host, '添加队员')
  expect(
    adder.closest('[data-ds-add-picker-adoption]')?.getAttribute('data-ds-add-picker-adoption'),
  ).toBe('project/startup-party')
  const cancelledPartyDialog = await chooseAddPickerOption(adder, '伙伴')
  await act(async () => button(cancelledPartyDialog, '取消').click())
  await nextAnimationFrame()
  expect(session.getHistoryVersion()).toBe(0)
  expect(document.activeElement).toBe(adder)

  const partyDialog = await chooseAddPickerOption(adder, '伙伴')
  expect(session.getHistoryVersion()).toBe(0)
  await act(async () => button(partyDialog, '加入队伍').click())
  await nextAnimationFrame()
  expect(session.getHistoryVersion()).toBe(1)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.party).toEqual(['hero', 'friend'])

  expect(document.activeElement).toBe(adder.closest('.project-card'))
  expect(button(ui.host, '添加队员').disabled).toBe(true)
  expect(liveAnnouncement(ui.host).textContent).toContain('伙伴加入初始队伍')
  expect(document.activeElement).not.toBe(
    ui.host.querySelector<HTMLButtonElement>('[aria-label="移出伙伴"]'),
  )

  const beforeMove = session.getHistoryVersion()
  const moveFriend = [
    ...ui.host.querySelectorAll<HTMLButtonElement>('[data-ds-reorder-handle]'),
  ].find((candidate) => candidate.getAttribute('aria-label')?.includes('伙伴'))!
  await act(async () => {
    moveFriend.focus()
    moveFriend.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
    moveFriend.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    moveFriend.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  })
  expect(session.getHistoryVersion()).toBe(beforeMove + 1)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.party).toEqual(['friend', 'hero'])
  await nextAnimationFrame()
  expect(document.activeElement?.getAttribute('aria-label')).toBe('调整伙伴顺序，第 1 项，共 2 项')
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.party).toEqual(['hero', 'friend'])
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.party).toEqual(['friend', 'hero'])
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.party).toEqual(['hero', 'friend'])

  const beforeRemove = session.getHistoryVersion()
  const friendHp = ui.host.querySelector<HTMLInputElement>(
    'input[aria-label^="friend 开局当前 HP"]',
  )!
  await act(async () => friendHp.focus())
  await input(friendHp, '7')
  expect(session.getHistoryVersion()).toBe(beforeRemove)
  const removeFriend = ui.host.querySelector<HTMLButtonElement>('[aria-label="移出伙伴"]')!
  const pointerDown = new Event('pointerdown', { bubbles: true, cancelable: true })
  await act(async () => {
    if (removeFriend.dispatchEvent(pointerDown)) removeFriend.focus()
    removeFriend.click()
  })
  expect(pointerDown.defaultPrevented).toBe(true)
  expect(session.getHistoryVersion()).toBe(beforeRemove + 1)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.party).toEqual(['hero'])
  expect(session.getState().manifest.entryPoints[0]!.startWorld.seedStats).toEqual({
    hero: { hp: 90 },
    orphan: { mp: 1 },
  })
  expect(() =>
    validateStartWorld(session.getState().manifest.entryPoints[0]!.startWorld),
  ).not.toThrow()
  await nextAnimationFrame()
  expect(liveAnnouncement(ui.host).textContent).toContain('伙伴移出初始队伍')
  expect(document.activeElement?.getAttribute('aria-label')).toBe('移出主角')
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.party).toEqual(['hero', 'friend'])
  expect(session.getState().manifest.entryPoints[0]!.startWorld.seedStats).toEqual({
    hero: { hp: 90 },
    friend: { hp: 40, mp: 20 },
    orphan: { mp: 1 },
  })
  expect(() =>
    validateStartWorld(session.getState().manifest.entryPoints[0]!.startWorld),
  ).not.toThrow()
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.party).toEqual(['hero'])
  expect(session.getState().manifest.entryPoints[0]!.startWorld.seedStats).toEqual({
    hero: { hp: 90 },
    orphan: { mp: 1 },
  })
  expect(() =>
    validateStartWorld(session.getState().manifest.entryPoints[0]!.startWorld),
  ).not.toThrow()

  const readdDialog = await chooseAddPickerOption(button(ui.host, '添加队员'), '伙伴')
  await act(async () => button(readdDialog, '加入队伍').click())
  expect(session.getState().manifest.entryPoints[0]!.startWorld.party).toEqual(['hero', 'friend'])
  expect(session.getState().manifest.entryPoints[0]!.startWorld.seedStats).toEqual({
    hero: { hp: 90 },
    orphan: { mp: 1 },
  })
  expect(() =>
    validateStartWorld(session.getState().manifest.entryPoints[0]!.startWorld),
  ).not.toThrow()
  const readdedFriendHp = ui.host.querySelector<HTMLInputElement>(
    'input[aria-label^="friend 开局当前 HP"]',
  )!
  expect(readdedFriendHp.value).toBe('')
  expect(readdedFriendHp.placeholder).toBe('继承 80')
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.party).toEqual(['hero'])
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.party).toEqual(['hero', 'friend'])
})

test('初始队伍合并当前状态，不暴露独立 schema 面板', async () => {
  const session = new EditSession(ui.state())
  await ui.render('entrypoint', session)

  expect(ui.host.textContent).toContain('初始队伍')
  expect(ui.host.textContent).toContain('留空即继承角色定义的当前值')
  expect(ui.host.textContent).toContain('当前状态')
  expect(ui.host.textContent).not.toContain('seedStats')
  expect(ui.host.textContent).not.toContain('seedConditions')
})

test('移出队员在一条命令内同时清理 HP/MP 与当前状态', async () => {
  const state = ui.state()

  const friend = addPartner(state)
  Object.assign(friend.battler!.baseStats, { mp: 30, maxMP: 30 })
  state.manifest.entryPoints[0]!.startWorld.party = ['hero', 'friend']
  state.manifest.entryPoints[0]!.startWorld.seedStats = { friend: { hp: 12, mp: 9 } }
  state.manifest.entryPoints[0]!.startWorld.seedConditions = {
    friend: { statuses: [{ status: 'protect', turns: 3 }] },
  }
  const session = new EditSession(state)
  await ui.render('entrypoint', session)

  const before = session.getHistoryVersion()
  await act(async () =>
    ui.host.querySelector<HTMLButtonElement>('[aria-label="移出伙伴"]')!.click(),
  )
  expect(session.getHistoryVersion()).toBe(before + 1)
  expect(session.getState().manifest.entryPoints[0]!.startWorld).toMatchObject({
    party: ['hero'],
  })
  expect(session.getState().manifest.entryPoints[0]!.startWorld.seedStats).toBeUndefined()
  expect(session.getState().manifest.entryPoints[0]!.startWorld.seedConditions).toBeUndefined()
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.seedStats).toEqual({
    friend: { hp: 12, mp: 9 },
  })
  expect(session.getState().manifest.entryPoints[0]!.startWorld.seedConditions).toEqual({
    friend: { statuses: [{ status: 'protect', turns: 3 }] },
  })
})

test('当前 HP/MP 保持继承、零值和单字段稀疏覆盖并按命令同步', async () => {
  const state = ui.state()

  Object.assign(state.actors[0]!.battler!.baseStats, { maxHP: 150, mp: 30, maxMP: 80 })
  state.manifest.entryPoints[0]!.startWorld.seedStats = { hero: { hp: 80 } }
  const session = new EditSession(state)
  await ui.render('entrypoint', session)

  let hp = ui.host.querySelector<HTMLInputElement>('input[aria-label^="hero 开局当前 HP"]')!
  const mp = ui.host.querySelector<HTMLInputElement>('input[aria-label^="hero 开局当前 MP"]')!
  expect(hp.closest('.project-party-row')).toBe(mp.closest('.project-party-row'))
  expect(hp.placeholder).toBe('继承 100')
  expect(mp.placeholder).toBe('继承 30')
  expect(hp.value).toBe('80')
  expect(mp.value).toBe('')
  expect(ui.host.textContent).not.toContain('初始技能')

  const beforeMpCommit = session.getHistoryVersion()
  await act(async () => mp.focus())
  await input(mp, '0')
  await act(async () =>
    mp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })),
  )
  await act(async () => mp.blur())
  expect(session.getHistoryVersion()).toBe(beforeMpCommit + 1)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.seedStats).toEqual({
    hero: { hp: 80, mp: 0 },
  })
  hp = ui.host.querySelector<HTMLInputElement>('input[aria-label^="hero 开局当前 HP"]')!

  const beforeHpCommit = session.getHistoryVersion()
  await act(async () => hp.focus())
  await input(hp, '')
  await act(async () =>
    hp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })),
  )
  await act(async () => hp.blur())
  expect(session.getHistoryVersion()).toBe(beforeHpCommit + 1)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.seedStats).toEqual({
    hero: { mp: 0 },
  })

  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(
    ui.host.querySelector<HTMLInputElement>('input[aria-label^="hero 开局当前 HP"]')?.value,
  ).toBe('80')
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(
    ui.host.querySelector<HTMLInputElement>('input[aria-label^="hero 开局当前 HP"]')?.value,
  ).toBe('')

  const currentMp = ui.host.querySelector<HTMLInputElement>(
    'input[aria-label^="hero 开局当前 MP"]',
  )!
  const beforeClearMp = session.getHistoryVersion()
  await act(async () => currentMp.focus())
  await input(currentMp, '')
  await act(async () => currentMp.blur())
  expect(session.getHistoryVersion()).toBe(beforeClearMp + 1)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.seedStats).toBeUndefined()
})

test('已有未入队状态覆盖按三种角色状态显式呈现并可单项撤销清理', async () => {
  const state = ui.state()

  addPartner(state, 'bench', '候补角色')
  const npc = addPartner(state, 'npc', '剧情角色')
  delete npc.battler
  state.manifest.entryPoints[0]!.startWorld.seedStats = {
    bench: { hp: 12 },
    npc: { mp: 3 },
    missing: { hp: 1, mp: 0 },
  }
  const session = new EditSession(state)
  await ui.render('entrypoint', session)

  const repair = ui.host.querySelector('.project-orphan-seed-list')!
  expect(repair.textContent).toContain('未入队')
  expect(repair.textContent).toContain('不可参战')
  expect(repair.textContent).toContain('角色缺失')
  expect(repair.querySelectorAll('.project-orphan-seed-row')).toHaveLength(3)

  for (const [label, actorId] of [
    ['清理未入队状态覆盖 bench', 'bench'],
    ['清理未入队状态覆盖 npc', 'npc'],
    ['清理未入队状态覆盖 missing', 'missing'],
  ] as const) {
    const before = session.getHistoryVersion()
    const previous = structuredClone(
      session.getState().manifest.entryPoints[0]!.startWorld.seedStats,
    )
    await act(async () =>
      ui.host.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!.click(),
    )
    expect(session.getHistoryVersion()).toBe(before + 1)
    expect(
      session.getState().manifest.entryPoints[0]!.startWorld.seedStats?.[actorId],
    ).toBeUndefined()
    expect(() =>
      validateStartWorld(session.getState().manifest.entryPoints[0]!.startWorld),
    ).not.toThrow()
    expect(await applyHistoryAction(session, 'undo')).toBe(true)
    expect(session.getState().manifest.entryPoints[0]!.startWorld.seedStats).toEqual(previous)
  }
})

test('开局 HP 显式覆盖与清空仅改变稀疏字段', async () => {
  const session = new EditSession(ui.state())
  await ui.render('entrypoint', session)
  const startWorld = () => session.getState().manifest.entryPoints[0]!.startWorld
  const hpHistory = session.getHistoryVersion()
  await setInputValue(
    ui.host.querySelector<HTMLInputElement>('input[aria-label^="hero 开局当前 HP"]')!,
    '40',
  )
  expect(session.getHistoryVersion()).toBe(hpHistory + 1)
  expect(startWorld().seedStats).toEqual({ hero: { hp: 40 } })
  assertProjectSaveValid(session.getState())
  await setInputValue(
    ui.host.querySelector<HTMLInputElement>('input[aria-label^="hero 开局当前 HP"]')!,
    '',
  )
  expect(startWorld().seedStats).toBeUndefined()
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(startWorld().seedStats).toEqual({ hero: { hp: 40 } })
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(startWorld().seedStats).toBeUndefined()
})
test('没有可选毒种时可带入护体与临时毒抗，移走最后一人再加入不复活覆盖', async () => {
  const session = new EditSession(ui.state())
  await ui.render('entrypoint', session)
  const startWorld = () => session.getState().manifest.entryPoints[0]!.startWorld
  await act(async () => {
    button(ui.host, '当前状态').click()
  })
  await nextAnimationFrame()
  const dialog = ui.host.querySelector<HTMLElement>('dialog[open]')
  expect(dialog, '开局状态弹窗').not.toBeNull()
  expect(dialog!.textContent).toContain('当前项目没有可选毒种')
  const conditionHistory = session.getHistoryVersion()
  await act(async () => {
    conditionCheckbox(dialog!, '护体').click()
  })
  await act(async () => {
    conditionCheckbox(dialog!, '带入下一场战斗的临时毒抗').click()
  })
  expect(session.getHistoryVersion()).toBe(conditionHistory)
  await act(async () => {
    button(dialog!, '保存当前状态').click()
  })
  expect(session.getHistoryVersion()).toBe(conditionHistory + 1)
  const savedConditions = {
    hero: { statuses: [{ status: 'protect', turns: 7 }], poisonResistance: 1 },
  }
  expect(startWorld().seedConditions).toEqual(savedConditions)
  assertProjectSaveValid(session.getState())
  expect(ui.host.querySelector('dialog[open]')).toBeNull()
  expect(liveAnnouncement(ui.host).textContent).toContain('已更新 hero 的开局当前状态')
  expect(
    [...ui.host.querySelectorAll<HTMLElement>('.project-party-condition-summary .ds-tag')].map(
      (tag) => tag.textContent,
    ),
  ).toEqual(['护体 7 回合', '临时毒抗 +1'])
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(startWorld().seedConditions).toBeUndefined()
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(startWorld().seedConditions).toEqual(savedConditions)

  const beforeRemove = structuredClone(startWorld())
  const removeHistory = session.getHistoryVersion()
  await act(async () => {
    button(ui.host, '移出主角').click()
  })
  expect(session.getHistoryVersion()).toBe(removeHistory + 1)
  expect(startWorld().party).toEqual([])
  expect(startWorld().seedStats).toBeUndefined()
  expect(startWorld().seedConditions).toBeUndefined()
  expect(liveAnnouncement(ui.host).textContent).toContain('已将主角移出初始队伍')
  assertProjectSaveValid(session.getState())
  expect(ui.host.textContent).toContain('暂无初始队员')
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(startWorld()).toEqual(beforeRemove)
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(startWorld().party).toEqual([])

  const readdHistory = session.getHistoryVersion()
  const readdDialog = await chooseAddPickerOption(button(ui.host, '添加队员'), '主角')
  await act(async () => {
    button(readdDialog, '加入队伍').click()
  })
  await nextAnimationFrame()
  expect(session.getHistoryVersion()).toBe(readdHistory + 1)
  expect(startWorld().party).toEqual(['hero'])
  expect(startWorld().seedConditions).toBeUndefined()
  expect(liveAnnouncement(ui.host).textContent).toContain('已将主角加入初始队伍')
  assertProjectSaveValid(session.getState())
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(startWorld().party).toEqual([])
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(startWorld().party).toEqual(['hero'])
})
