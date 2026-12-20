// @vitest-environment jsdom
import { act } from 'react'
import { expect, test, vi } from 'vitest'
import {
  applyHistoryAction,
  buttonByText as button,
  pickCombobox as chooseSelectOption,
  fillAndBlur as setInputValue,
} from '../__tests__/form-gestures.js'
import { SetStartupEntriesCommand, UpdateManifestAssetRolesCommand } from '../core/commands.js'
import { EditSession } from '../core/edit-session.js'
import { assertProjectSaveValid, collectProjectIssues } from '../core/project-diagnostics.js'
import { dispatchFixtureCommands } from './__tests__/authoring-session-fixture.js'
import {
  heroMeta,
  installProjectWorkbench,
  introVideoId,
  seedVideoAsset,
  summaryCard,
} from './__tests__/project-workbench-fixture.js'
import { verifyCanonicalObjectWorkspace } from './object-workspace-test-utils.js'

const ui = installProjectWorkbench()

test('可统一设置明雷回场默认，撤销恢复未声明而不改启动入口', async () => {
  const state = ui.state()
  const session = new EditSession(state)
  await ui.render('overview', session)
  const field = ui.host.querySelector<HTMLButtonElement>('#project-hostile-victory-transition')
  expect(field?.textContent).toContain('直接返回地图')
  await chooseSelectOption(field!, '淡出战场，淡入地图')
  expect(session.getState().manifest).toEqual({
    ...state.manifest,
    hostileVictoryTransition: 'fade',
  })
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(session.getState().manifest).toEqual(state.manifest)
  expect(session.getState().manifest).not.toHaveProperty('hostileVictoryTransition')
})

test('项目信息归概览，问题页不再混入高级信息和本地化状态', async () => {
  const state = ui.state()
  const session = new EditSession(state)

  await ui.render('overview', session)
  expect(ui.host.textContent).toContain(`内容版本 ${state.manifest.contentVersion}`)
  expect(ui.host.textContent).toContain(`最低存档版本 ${state.manifest.minimumSaveVersion}`)
  await ui.render('advanced', session)
  expect(ui.host.textContent).not.toContain('高级信息')
  expect(ui.host.textContent).not.toContain('项目元数据')
  expect(ui.host.textContent).not.toContain('本地化状态')
})

test('概览只用三张可读启动卡，并把场景健康交给统一诊断', async () => {
  const state = ui.state()
  state.locale['name.hero'] = '李逍遥'
  state.items = [
    {
      id: 'herb',
      name: '止血草',
      desc: [],
      buyPrice: 0,
      sellPrice: 0,
      sellable: false,
    },
  ]
  state.manifest.entryPoints[0]!.startWorld = {
    party: ['hero'],
    money: 250,
    inventory: [{ itemId: 'herb', count: 3 }],
  }
  state.manifest.entryPoints.push(
    {
      id: 'story-2',
      label: '这是一个非常长但必须完整呈现的第二故事入口名称',
      scene: 'start',
      startWorld: { party: [], money: 0, inventory: [] },
    },
    {
      id: 'story-3',
      label: '第三故事',
      scene: 'start',
      startWorld: { party: [], money: 0, inventory: [] },
    },
    {
      id: 'story-4',
      label: '第四故事',
      scene: 'start',
      startWorld: { party: [], money: 0, inventory: [] },
    },
  )
  const session = new EditSession(state)
  const onOpenLocation = vi.fn()

  assertProjectSaveValid(session.getState())
  await ui.render('overview', session, { onOpenLocation })

  const cards = ui.host.querySelectorAll('.project-startup-summary-card')
  expect(cards).toHaveLength(3)
  expect([...cards].map((card) => card.querySelector('h2')?.textContent)).toEqual([
    '默认开局',
    '标题菜单',
    '启动资源',
  ])
  expect(ui.host.textContent).toContain('李逍遥')
  expect(ui.host.textContent).toContain('250 金钱')
  expect(ui.host.textContent).toContain('止血草')
  expect(ui.host.textContent).toContain('起始位置已就绪')
  expect(ui.host.textContent).toContain('这是一个非常长但必须完整呈现的第二故事入口名称')
  expect(ui.host.textContent).toContain('另有 1 个入口')
  expect(ui.host.textContent).not.toContain('assets.roles')
  expect(ui.host.textContent).not.toContain('manifest.')
  expect(ui.host.textContent).not.toContain('?entry')
  expect(ui.host.textContent).not.toContain('?menu')
  expect(ui.host.textContent).not.toContain('?scene')
  expect(ui.host.textContent).not.toContain('启动分支')
  expect(ui.host.textContent).not.toContain('编辑 8 项设置')

  await act(async () => button(ui.host, '编辑开局').click())
  await act(async () => button(ui.host, '编辑入口').click())
  await act(async () => button(ui.host, '编辑资源').click())

  expect(onOpenLocation.mock.calls).toEqual([
    [{ module: 'project', subpage: 'entrypoint', objectId: 'new-game' }],
    [{ module: 'project', subpage: 'entrypoint', objectId: 'new-game' }],
    [{ module: 'project', subpage: 'startup' }],
  ])
})
test('概览在 live 入口表变化后同步标题菜单、默认开局和导航对象', async () => {
  const state = ui.state()
  const session = new EditSession(state)
  const onOpenLocation = vi.fn()
  await ui.render('overview', session, { onOpenLocation })
  expect(ui.host.querySelector('.project-startup-summary-grid')?.textContent).toContain(
    '1 个可选入口',
  )

  await dispatchFixtureCommands(session, [
    new SetStartupEntriesCommand({
      defaultEntryId: 'story',
      entryPoints: [
        ...session.getState().manifest.entryPoints,
        {
          id: 'story',
          label: '新的直接启动故事',
          scene: 'start',
          startWorld: { party: [], money: 88, inventory: [] },
        },
      ],
    }),
  ])
  const summary = ui.host.querySelector<HTMLElement>('.project-startup-summary-grid')!
  expect(summary.textContent).toContain('新的直接启动故事')
  expect(summary.textContent).toContain('2 个可选入口')
  await act(async () => button(summary, '编辑开局').click())
  expect(onOpenLocation).toHaveBeenLastCalledWith({
    module: 'project',
    subpage: 'entrypoint',
    objectId: 'story',
  })

  await act(async () => button(summary, '编辑入口').click())
  expect(onOpenLocation).toHaveBeenLastCalledWith({
    module: 'project',
    subpage: 'entrypoint',
    objectId: 'new-game',
  })
})

test('缺失场景和非当前诊断都 fail-closed，不显示技术场景 ID 冒充健康', async () => {
  const state = ui.state()

  state.manifest.entryPoints[0]!.scene = 'missing-scene'
  state.manifest.entryPoints[0]!.introVideo = 'video.pending'
  const session = new EditSession(state)
  await ui.render('overview', session)

  expect(ui.host.textContent).toContain('起始位置需要修复')
  expect(ui.host.querySelector('.project-startup-summary-grid')?.textContent).not.toContain(
    'missing-scene',
  )

  await ui.render('overview', session, { issues: [], diagnosticsStatus: 'stale' })
  expect(ui.host.textContent).toContain('起始位置正在检查')
  expect(ui.host.textContent).toContain('开场视频正在检查')
  expect(ui.host.textContent).not.toContain('开场视频已配置')
  expect(ui.host.textContent).toContain('正在检查资源配置')
  expect(ui.host.textContent).not.toContain('配置检查通过')

  await ui.render('overview', session, { issues: [], diagnosticsStatus: 'failed' })
  expect(ui.host.textContent).toContain('开场视频诊断暂不可用')
  expect(ui.host.textContent).not.toContain('开场视频已配置')
})

test('缺损默认入口与单入口菜单显示可读状态，不把稳定 ID 放进摘要卡', async () => {
  const state = ui.state()
  state.manifest.defaultEntryId = 'missing-default'
  const session = new EditSession(state)

  await ui.render('overview', session)
  const summary = ui.host.querySelector('.project-startup-summary-grid')!
  expect(summary.textContent).toContain('直接启动入口尚未配置')
  expect(summary.textContent).toContain('默认入口需要修复')
  expect(summary.textContent).toContain('1 个可选入口')
  expect(summary.textContent).toContain('新的故事')
  expect(summary.textContent).not.toContain('missing-default')
  expect(summary.textContent).not.toContain('start')
})

test.each([
  ['overview', '测试项目'],
  ['startup', '全局资源与启动'],
  ['entrypoint', '新的故事'],
  ['advanced', '入口点场景缺失'],
] as const)('%s 使用固定共享标题和独立正文滚动层', async (page, title) => {
  const state = ui.state()
  if (page === 'advanced') state.manifest.entryPoints[0]!.scene = 'missing-scene'
  const session = new EditSession(state)
  await ui.render(page, session)
  const { workspace, content } = verifyCanonicalObjectWorkspace(ui.host, '项目设置工作区')
  const hero = workspace.querySelector<HTMLElement>(':scope > .ds-object-hero')!

  expect(hero).not.toBeNull()
  expect(content.classList.contains('project-scroll')).toBe(true)
  expect(hero.querySelector('h1')?.textContent).toBe(title)
  expect(workspace.querySelectorAll('h1')).toHaveLength(1)
  expect(content.contains(hero)).toBe(false)
  expect(content.classList.contains('ds-object-workspace__content')).toBe(true)
  expect(ui.host.querySelector('.project-inspector')).toBeNull()
  expect(ui.host.querySelectorAll('.ds-diagnostic-panel')).toHaveLength(page === 'advanced' ? 1 : 0)
})
test('概览显示名经 RenameProjectCommand 改名：空名守卫零命令，改名带脏标记且 undo/redo 对称', async () => {
  const session = new EditSession(ui.state())
  await ui.render('overview', session)
  expect(session.getState().manifest.name).toBe('测试项目')
  const nameInput = () => ui.host.querySelector<HTMLInputElement>('#project-display-name')!
  expect(nameInput().value).toBe('测试项目')

  const guardHistory = session.getHistoryVersion()
  await setInputValue(nameInput(), '   ')
  expect(session.getHistoryVersion()).toBe(guardHistory)
  expect(session.getState().manifest.name).toBe('测试项目')
  expect(nameInput().title).toBe('项目显示名不能为空。')

  const renameHistory = session.getHistoryVersion()
  await setInputValue(nameInput(), '仙剑复刻版')
  expect(session.getHistoryVersion()).toBe(renameHistory + 1)
  expect(session.getState().manifest.name).toBe('仙剑复刻版')
  expect(session.isDirty()).toBe(true)
  assertProjectSaveValid(session.getState())
  expect(ui.host.querySelector('.project-center h1')?.textContent).toBe('仙剑复刻版')
  expect(ui.host.querySelector('.project-summary-list')?.textContent).toContain('有未保存改动')
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(session.getState().manifest.name).toBe('测试项目')
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(session.getState().manifest.name).toBe('仙剑复刻版')
})

test('概览诊断态与入口视频联动：空白项目零诊断，checking/failed 不冒充健康，绑定与问题计数真实呈现', async () => {
  const session = new EditSession(ui.state())
  const summaryGrid = () => ui.host.querySelector<HTMLElement>('.project-startup-summary-grid')!

  expect(collectProjectIssues(session.getState())).toEqual([])

  await ui.render('overview', session, { diagnosticsStatus: 'checking' })
  expect(heroMeta(ui.host).textContent).toContain('检查中')
  expect(heroMeta(ui.host).textContent).not.toContain('配置健康')
  expect(summaryCard(ui.host, '默认开局').textContent).toContain('正在检查')
  expect(summaryCard(ui.host, '启动资源').textContent).toContain('正在检查资源配置')

  await ui.render('overview', session, { diagnosticsStatus: 'current' })
  expect(heroMeta(ui.host).textContent).toContain('配置健康')
  expect(summaryCard(ui.host, '默认开局').textContent).toContain('起始位置已就绪')
  expect(summaryCard(ui.host, '默认开局').textContent).toContain('未配置（可选）')
  expect(summaryCard(ui.host, '标题菜单').textContent).toContain('均未配置（可选）')
  expect(summaryGrid()).not.toBeNull()

  await seedVideoAsset(session)
  const entry = session.getState().manifest.entryPoints[0]!
  await act(async () => {
    session.dispatch(
      new SetStartupEntriesCommand({
        defaultEntryId: session.getState().manifest.defaultEntryId,
        entryPoints: [{ ...entry, introVideo: introVideoId }],
      }),
    )
  })
  expect(summaryCard(ui.host, '默认开局').textContent).toContain('已配置')
  expect(summaryCard(ui.host, '标题菜单').textContent).toContain('1 个入口已配置')
  expect(collectProjectIssues(session.getState())).toEqual([])
  assertProjectSaveValid(session.getState())

  await ui.render('overview', session, { diagnosticsStatus: 'failed' })
  expect(heroMeta(ui.host).textContent).toContain('诊断失败')
  expect(summaryCard(ui.host, '默认开局').textContent).toContain('诊断暂不可用')
  expect(summaryCard(ui.host, '默认开局').textContent).not.toContain('已配置')
  expect(summaryCard(ui.host, '启动资源').textContent).toContain('诊断暂不可用')

  await act(async () => {
    session.dispatch(
      new UpdateManifestAssetRolesCommand({ 'audio.openingMenuMusic': 'music.missing' }),
    )
  })
  const issues = collectProjectIssues(session.getState())
  expect(issues.some((issue) => issue.code === 'manifest-assets-invalid')).toBe(true)
  await ui.render('overview', session, { diagnosticsStatus: 'current' })
  expect(heroMeta(ui.host).textContent).toContain(`${issues.length} 项问题`)
  expect(() => assertProjectSaveValid(session.getState())).toThrow('资源角色校验失败')
})
