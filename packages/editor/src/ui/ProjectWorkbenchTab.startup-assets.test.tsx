// @vitest-environment jsdom
import { ASSET_ROLES } from '@type-pal/content'
import { act } from 'react'
import { expect, test, vi } from 'vitest'
import { encodeWavPcm16, SINGLE_NOTE_MIDI } from '../__tests__/audio-fixtures.js'
import {
  applyHistoryAction,
  buttonByText as button,
  pickCombobox as chooseSelectOption,
} from '../__tests__/form-gestures.js'
import { mp4SilentBytes } from '../__tests__/video-fixtures.js'
import { claimEditorAudioPreview } from '../core/audio-preview-session.js'
import { SetStartupEntriesCommand, UpdateManifestAssetRolesCommand } from '../core/commands.js'
import { EditSession } from '../core/edit-session.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { bindMusicRoles, seedMusic } from './__tests__/audio-workbench-harness.js'
import {
  createAssetSeedCommand,
  dispatchFixtureCommands,
} from './__tests__/authoring-session-fixture.js'
import {
  heroMeta,
  installProjectWorkbench,
  introVideoId,
  seedVideoAsset,
  summaryCard,
} from './__tests__/project-workbench-fixture.js'
import { PROJECT_ASSET_ROLE_GROUPS } from './project-asset-roles.js'

const ui = installProjectWorkbench()

test('startup 页角色绑定经真实选择器写 UpdateManifestAssetRolesCommand：绑定、解绑与撤销全链对称', async () => {
  const session = new EditSession(ui.state())
  await ui.render('startup', session)
  const record = await seedVideoAsset(session)

  const trigger = () =>
    ui.host.querySelector<HTMLButtonElement>('#project-role-video-startupTrademark')!
  const roleRow = () => trigger().closest<HTMLElement>('.project-role-row')!
  const startupGroupMeta = () =>
    [...ui.host.querySelectorAll<HTMLElement>('.ds-catalog-row')]
      .find((row) => row.querySelector('.ds-catalog-row__title')?.textContent === '启动与标题菜单')
      ?.querySelector('.ds-catalog-row__meta')?.textContent

  expect(session.getState().manifest.assets.roles['video.startupTrademark']).toBeUndefined()
  expect(startupGroupMeta()).toBe('0/3 已配置')
  expect(heroMeta(ui.host).textContent).toContain(`1/${ASSET_ROLES.length} 已配置`)

  const bindHistory = session.getHistoryVersion()
  await chooseSelectOption(trigger(), `开场商标 · ${introVideoId}`)
  expect(session.getHistoryVersion()).toBe(bindHistory + 1)
  expect(session.getState().manifest.assets.roles['video.startupTrademark']).toBe(introVideoId)
  assertProjectSaveValid(session.getState())
  expect(roleRow().querySelector('.project-role-resource')?.textContent).toContain('开场商标')
  expect(roleRow().querySelector('.project-role-resource')?.getAttribute('title')).toBe(record.path)
  expect(startupGroupMeta()).toBe('1/3 已配置')
  expect(heroMeta(ui.host).textContent).toContain(`2/${ASSET_ROLES.length} 已配置`)

  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(session.getState().manifest.assets.roles['video.startupTrademark']).toBeUndefined()
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(session.getState().manifest.assets.roles['video.startupTrademark']).toBe(introVideoId)

  const boundRoles = structuredClone(session.getState().manifest.assets.roles)
  const unbindHistory = session.getHistoryVersion()
  await chooseSelectOption(trigger(), '未绑定')
  expect(session.getHistoryVersion()).toBe(unbindHistory + 1)
  expect('video.startupTrademark' in session.getState().manifest.assets.roles).toBe(false)
  assertProjectSaveValid(session.getState())
  expect(roleRow().querySelector('.project-role-resource')).toBeNull()
  expect(startupGroupMeta()).toBe('0/3 已配置')
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(session.getState().manifest.assets.roles).toEqual(boundRoles)
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect('video.startupTrademark' in session.getState().manifest.assets.roles).toBe(false)
})

test('启动资源卡随 live 绑定从全齐切到悬空与错型，并保持可选留空中性', async () => {
  const session = new EditSession(ui.state())
  const base = { source: ui.source, session }
  await seedMusic(base, 'music.theme', '主题曲', SINGLE_NOTE_MIDI)
  await bindMusicRoles(base, 'music.theme')
  await seedVideoAsset(session)
  const sound = await createAssetSeedCommand({
    id: 'sound.test',
    kind: 'sound',
    extension: 'wav',
    directory: 'sounds',
    mediaType: 'audio/wav',
    label: '音效',
    ref: 'effect.wav',
    bytes: encodeWavPcm16([0, 50, 100, 0]),
  })
  await dispatchFixtureCommands(session, [
    sound.command,
    new UpdateManifestAssetRolesCommand({
      'audio.defeatMusic': 'music.theme',
      'audio.battleItemUseSound': sound.id,
      'audio.battleCoopCastSound': sound.id,
      'audio.battleEscapeSound': sound.id,
      'audio.battleEnemyTransformSound': sound.id,
      'audio.battleEnemySummonSound': sound.id,
      'video.startupTrademark': introVideoId,
      'video.startupSplash': introVideoId,
    }),
  ])
  assertProjectSaveValid(session.getState())
  await ui.render('overview', session)
  let resourceCard = summaryCard(ui.host, '启动资源')
  expect(resourceCard.textContent).toContain('资源配置检查通过')
  expect(resourceCard.textContent).toContain(`${ASSET_ROLES.length}/${ASSET_ROLES.length} 项`)

  await dispatchFixtureCommands(session, [
    new UpdateManifestAssetRolesCommand({
      'audio.defaultBattleMusic': introVideoId,
      'audio.normalVictoryMusic': 'music.missing',
      'audio.battleEscapeSound': undefined,
    }),
  ])
  expect(() => assertProjectSaveValid(session.getState())).toThrow('资源角色校验失败')
  resourceCard = summaryCard(ui.host, '启动资源')
  expect(resourceCard.textContent).toContain('2 项需要处理')
  expect(resourceCard.textContent).toContain('默认战斗音乐')
  expect(resourceCard.textContent).toContain('普通胜利音乐')
  expect(resourceCard.textContent).toContain('可选留空1 项')
  const pendingRoles = [...resourceCard.querySelectorAll('div')].find(
    (row) => row.querySelector('dt')?.textContent === '待处理',
  )

  expect(pendingRoles?.textContent).toContain('默认战斗音乐')
  expect(pendingRoles?.textContent).toContain('普通胜利音乐')
  expect(pendingRoles?.textContent).not.toContain('逃跑音效')
})

test('全局资源绑定行使用共享选择器和打开动作，并保持资源信息属于同一行', async () => {
  const session = new EditSession(ui.state())
  const record = await seedVideoAsset(session)
  await dispatchFixtureCommands(session, [
    new UpdateManifestAssetRolesCommand({ 'video.startupTrademark': introVideoId }),
  ])
  const onOpenLocation = vi.fn()
  await ui.render('startup', session, { onOpenLocation })
  const before = session.getHistoryVersion()
  const roleGroups = [...ui.host.querySelectorAll<HTMLElement>('.project-role-list')]
  expect(roleGroups).toHaveLength(PROJECT_ASSET_ROLE_GROUPS.length)
  expect(
    roleGroups.every(
      (group) =>
        group.getAttribute('data-ds-field-group') === '' && group.dataset.labelTrack === 'wide',
    ),
  ).toBe(true)
  expect(
    roleGroups.reduce(
      (total, group) => total + group.querySelectorAll(':scope > .project-role-row').length,
      0,
    ),
  ).toBe(ASSET_ROLES.length)
  const row = [...ui.host.querySelectorAll<HTMLElement>('.project-role-row')].find((candidate) =>
    candidate.textContent?.includes('启动商标视频'),
  )!
  const select = row.querySelector<HTMLButtonElement>('.ds-select')!
  expect(select.id).toBe('project-role-video-startupTrademark')
  expect(row.querySelector('label')?.getAttribute('for')).toBe(select.id)
  expect(select.getAttribute('aria-describedby')).toBeNull()
  expect(row.querySelector('.ds-field__help')).toBeNull()
  const helpButton = row.querySelector<HTMLButtonElement>('button[aria-label="启动商标视频说明"]')!
  expect(helpButton).not.toBeNull()
  const helpTooltip = document.getElementById(helpButton.getAttribute('aria-describedby')!)
  expect(helpTooltip?.getAttribute('role')).toBe('tooltip')
  expect(helpTooltip?.textContent).toBe('可选资源角色：video.startupTrademark；需要视频资源。')
  expect(helpTooltip?.querySelector('code[translate="no"]')?.textContent).toBe(
    'video.startupTrademark',
  )
  expect(
    ui.host.querySelectorAll('.project-role-row .ds-field__label-group > .ds-help-tip'),
  ).toHaveLength(ASSET_ROLES.length)
  const bossVictoryRow = [...ui.host.querySelectorAll<HTMLElement>('.project-role-row')].find(
    (candidate) => candidate.textContent?.includes('特殊战胜利结算音乐'),
  )!
  const bossHelp = bossVictoryRow.querySelector<HTMLButtonElement>(
    'button[aria-label="特殊战胜利结算音乐说明"]',
  )!
  expect(
    document.getElementById(bossHelp.getAttribute('aria-describedby')!)?.textContent,
  ).toContain('不可逃战胜利后播放；若随后升级，升级屏继续沿用此曲。')
  expect(row.querySelector('select.in')).toBeNull()
  expect(row.querySelector('.project-role-resource')?.textContent).toContain('开场商标')
  expect(row.querySelector('.project-role-resource')?.getAttribute('title')).toBe(record.path)

  const preview = button(row, '打开资源')
  expect(preview.classList.contains('ds-button')).toBe(true)
  expect(preview.classList.contains('btn')).toBe(false)
  expect(preview.classList.contains('ds-button--compact')).toBe(false)
  expect(preview.querySelector('.ds-icon')).not.toBeNull()
  const previewOwner = { stop: vi.fn() }
  claimEditorAudioPreview(previewOwner)
  await act(async () => preview.click())
  expect(previewOwner.stop).toHaveBeenCalledOnce()
  expect(onOpenLocation).toHaveBeenCalledWith({
    module: 'asset',
    subpage: 'cutscene',
    objectId: introVideoId,
  })
  expect(session.getHistoryVersion()).toBe(before)
})

test('入口视频与全局视频使用相同的预览动作合同', async () => {
  const session = new EditSession(ui.state())
  await seedVideoAsset(session)
  const { defaultEntryId, entryPoints } = session.getState().manifest
  await dispatchFixtureCommands(session, [
    new SetStartupEntriesCommand({
      defaultEntryId,
      entryPoints: [{ ...entryPoints[0]!, introVideo: introVideoId }],
    }),
  ])
  const onOpenLocation = vi.fn()
  await ui.render('entrypoint', session, { onOpenLocation })
  const before = session.getHistoryVersion()
  const field = ui.host.querySelector<HTMLElement>('[data-field-id="entry-intro-video"]')!
  const preview = button(field, '前往预览')
  expect(field.querySelector('.ds-control-group')).not.toBeNull()
  expect(preview.classList.contains('ds-button--compact')).toBe(false)
  expect(preview.querySelector('.ds-icon')).not.toBeNull()

  const previewOwner = { stop: vi.fn() }
  claimEditorAudioPreview(previewOwner)
  await act(async () => preview.click())
  expect(previewOwner.stop).toHaveBeenCalledOnce()
  expect(onOpenLocation).toHaveBeenCalledWith({
    module: 'asset',
    subpage: 'cutscene',
    objectId: introVideoId,
  })
  expect(session.getHistoryVersion()).toBe(before)
})

test.each([
  ['startup', '#project-role-video-startupTrademark', '同名片段 · constructor'],
  ['entrypoint', '#entry-intro-video', '同名片段'],
] as const)('%s 先显示缺失，登记同名视频后显示资源标签', async (page, selector, label) => {
  const session = new EditSession(ui.state())
  await ui.render(page, session)

  const { defaultEntryId, entryPoints } = session.getState().manifest
  await dispatchFixtureCommands(session, [
    new UpdateManifestAssetRolesCommand({ 'video.startupTrademark': 'constructor' }),
    new SetStartupEntriesCommand({
      defaultEntryId,
      entryPoints: [{ ...entryPoints[0], introVideo: 'constructor' }],
    }),
  ])
  const selection = () => ui.host.querySelector(selector)?.textContent
  expect(selection()).toContain('constructor（缺失）')
  const video = await createAssetSeedCommand({
    id: 'constructor',
    label: '同名片段',
    kind: 'video',
    directory: 'video',
    ref: 'intro.mp4',
    extension: 'mp4',
    mediaType: 'video/mp4',
    bytes: mp4SilentBytes(),
  })
  await dispatchFixtureCommands(session, [video.command])
  expect(selection()).toContain(label)
  expect(selection()).not.toContain('缺失')
  assertProjectSaveValid(session.getState())
})
