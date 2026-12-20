// @vitest-environment jsdom
import { loadCurrentProjectFrom } from '@type-pal/reforge'
import { act } from 'react'
import { describe, expect, test, vi } from 'vitest'
import { applyHistoryAction, buttonByText as button } from '../__tests__/form-gestures.js'
import { RenameProjectCommand, UpdateManifestAssetRolesCommand } from '../core/commands.js'
import { type EditorState, EditSession } from '../core/edit-session.js'
import { createEditorAssetReader } from '../core/editor-asset-reader.js'
import type { EditorDerivedData } from '../core/editor-derived-contract.js'
import type {
  EditorDerivedStore,
  EditorDerivedStoreSnapshot,
} from '../core/editor-derived-store.js'
import { collectProjectIssues, type ProjectIssue } from '../core/project-diagnostics.js'
import { buildProjectReferenceSnapshot } from '../core/project-reference.js'
import { ScriptEditSession } from '../core/script-editor.js'
import {
  heroMeta,
  installProjectWorkbench,
  nextAnimationFrame,
  summaryCard,
} from './__tests__/project-workbench-fixture.js'
import { ConnectedProjectWorkbench } from './ConnectedEditorPages.js'
import { groupProjectIssues, IssueList, type ProjectWorkbenchPage } from './ProjectWorkbenchTab.js'

const ui = installProjectWorkbench()

function issues(count: number, kind: 'music' | 'sound' = 'music'): ProjectIssue[] {
  return Array.from({ length: count }, (_, index) => ({
    severity: 'warn',
    code: 'unused-asset',
    message: `未引用资源 ${index + 1}`,
    path: `assets[${index + 1}]`,
    asset: { id: `${kind}.${index + 1}`, actualKind: kind },
  }))
}

describe('项目问题列表', () => {
  test('按严重度、稳定 code 和资源类型聚合', () => {
    const grouped = groupProjectIssues([
      ...issues(2),
      ...issues(3, 'sound'),
      {
        severity: 'error',
        code: 'missing-entry-point-scene',
        message: '入口点场景缺失',
        path: 'entryPoints[0].scene',
        target: { module: 'project', page: 'entrypoint', objectId: 'new-game' },
      },
      {
        severity: 'warn',
        code: 'migration-pending',
        message: '迁移待处理',
        path: 'migration',
      },
    ])

    expect(
      grouped.map((group) => [
        group.severity,
        group.code,
        group.familyTitle,
        group.title,
        group.issues.length,
      ]),
    ).toEqual([
      ['error', 'missing-entry-point-scene', '入口点场景缺失', '入口点场景缺失', 1],
      ['warn', 'unused-asset', '未引用资源', '音乐', 2],
      ['warn', 'unused-asset', '未引用资源', '音效', 3],
      ['warn', 'migration-pending', '迁移待处理', '迁移待处理', 1],
    ])
  })

  test.each([0, 1, 80, 81])('数量边界 %i 保持精确摘要与 80 项首屏', async (count) => {
    await act(async () => ui.root.render(<IssueList issues={issues(count)} />))

    expect(ui.host.querySelectorAll('.ds-diagnostic-row')).toHaveLength(Math.min(count, 80))
    expect(ui.host.querySelector('.ds-diagnostic-panel')?.getAttribute('data-state')).toBe(
      count ? 'ready' : 'clear',
    )
    expect(ui.host.querySelector('.ds-diagnostic-panel__description')).toBeNull()
    expect(ui.host.textContent).toContain(`0 个错误 · ${count} 个警告`)
    expect(ui.host.querySelector('.ds-diagnostic-list__pagination') !== null).toBe(count > 80)
  })

  test('混合严重度保留机器定位但不常驻显示，并区分可跳转与静态行', async () => {
    const onOpenLocation = vi.fn()
    const longPath = `manifest.${'assets.roles.'.repeat(14)}startup`
    const mixed: ProjectIssue[] = [
      {
        severity: 'error',
        code: 'missing-entry-point-scene',
        message: '入口场景缺失',
        path: longPath,
        target: { module: 'project', page: 'startup' },
      },
      {
        severity: 'warn',
        code: 'unused-asset',
        message: '资源未被引用',
        path: 'assets["unused"]',
      },
    ]
    await act(async () =>
      ui.root.render(<IssueList issues={mixed} onOpenLocation={onOpenLocation} />),
    )

    const rows = ui.host.querySelectorAll<HTMLElement>('.ds-diagnostic-row')
    expect([...rows].map((row) => row.tagName)).toEqual(['BUTTON', 'ARTICLE'])
    expect(rows[0]?.textContent).toContain('错误')
    expect(rows[1]?.textContent).toContain('警告')
    expect(ui.host.querySelector('.ds-diagnostic-list--adaptive-grid')).not.toBeNull()
    expect(ui.host.querySelector('.ds-diagnostic-row__code')).toBeNull()
    expect(ui.host.querySelector('.ds-diagnostic-row__path')).toBeNull()
    expect(ui.host.textContent).not.toContain(longPath)
    await act(async () => rows[0]?.click())
    expect(onOpenLocation).toHaveBeenCalledOnce()
    expect(onOpenLocation).toHaveBeenCalledWith(
      expect.objectContaining({ module: 'project', subpage: 'startup' }),
    )
  })

  test('主面板可分批加载、显示全部和收起', async () => {
    await act(async () => ui.root.render(<IssueList issues={issues(303)} />))

    expect(ui.host.querySelectorAll('.ds-diagnostic-row')).toHaveLength(80)
    expect(ui.host.textContent).toContain('已显示 80 / 303 项')
    expect(ui.host.querySelectorAll('[role="status"], [role="alert"]')).toHaveLength(1)

    await act(async () => button(ui.host, '继续显示 80 项').click())
    expect(ui.host.querySelectorAll('.ds-diagnostic-row')).toHaveLength(160)

    await act(async () => button(ui.host, '显示全部').click())
    expect(ui.host.querySelectorAll('.ds-diagnostic-row')).toHaveLength(303)
    expect(ui.host.textContent).toContain('已显示全部 303 项')

    await act(async () => button(ui.host, '收起至前 80 项').click())
    expect(ui.host.querySelectorAll('.ds-diagnostic-row')).toHaveLength(80)
  })

  test('长说明保持单列，短句才启用自适应网格', async () => {
    const detailed: ProjectIssue = {
      severity: 'warn',
      code: 'migration-pending',
      message: `迁移证据：${'需要完整保留上下文。'.repeat(10)}`,
      path: 'migrationDiagnostics.diagnostics[0]',
    }
    await act(async () => ui.root.render(<IssueList issues={[detailed]} />))

    expect(ui.host.querySelector('.ds-diagnostic-list--adaptive-grid')).toBeNull()
    expect(ui.host.querySelector('.ds-diagnostic-row')?.textContent).toContain(detailed.message)
  })
})
test('问题页左栏按类型聚合，右栏只分页展示当前分组', async () => {
  const state = ui.state()

  state.manifest.entryPoints[0]!.scene = 'missing-scene'
  const session = new EditSession(state)
  const onObjectFocus = vi.fn()

  // 与生产派生端口一样按条传入诊断，媒体文件的生成与读取不在这个分页断言里。
  const mixed = [...collectProjectIssues(state), ...issues(120), ...issues(88, 'sound')]
  await ui.render('advanced', session, { issues: mixed, onObjectFocus })
  const resourceFamily = [
    ...ui.host.querySelectorAll<HTMLElement>('.ds-catalog-group-header--secondary'),
  ].find((row) => row.textContent?.includes('未引用资源'))
  const musicRow = [...ui.host.querySelectorAll<HTMLButtonElement>('.ds-catalog-row')].find((row) =>
    row.textContent?.includes('音乐'),
  )
  const soundRow = [...ui.host.querySelectorAll<HTMLButtonElement>('.ds-catalog-row')].find((row) =>
    row.textContent?.includes('音效'),
  )
  expect(resourceFamily?.textContent).toContain('208')
  expect(musicRow?.textContent).toContain('120')
  expect(soundRow?.textContent).toContain('88')
  expect(ui.host.querySelector('.project-center h1')?.textContent).toBe('入口点场景缺失')

  await act(async () => musicRow?.click())

  expect(onObjectFocus).toHaveBeenCalledWith('diagnostic:warn:unused-asset:music')
  expect(ui.host.querySelector('.project-center h1')?.textContent).toBe('未引用资源 · 音乐')
  expect(ui.host.querySelectorAll('.ds-diagnostic-row')).toHaveLength(80)
  expect(ui.host.querySelector('.ds-object-hero__meta')?.textContent).toContain('120 项')
  expect(ui.host.querySelector('.ds-object-hero__id')).toBeNull()
  expect(ui.host.querySelector('#project-issue-detail .ds-status')).toBeNull()
  expect(ui.host.textContent).not.toContain('0 个错误 · 120 个警告')
  expect(ui.host.textContent).not.toContain('unused-asset')
  expect(ui.host.textContent).not.toContain('分组详情')
  expect(ui.host.querySelector('.ds-diagnostic-list--adaptive-grid')).not.toBeNull()
  expect(musicRow?.getAttribute('aria-controls')).toBe('project-issue-detail')
  expect(musicRow?.getAttribute('aria-pressed')).toBe('true')

  await act(async () => soundRow!.click())
  expect(onObjectFocus).toHaveBeenLastCalledWith('diagnostic:warn:unused-asset:sound')
  expect(heroMeta(ui.host).textContent).toContain('88 项')
  expect(ui.host.querySelectorAll('.ds-diagnostic-row')).toHaveLength(80)
  expect(musicRow!.getAttribute('aria-pressed')).toBe('false')
})
test('advanced 页 checking/stale/failed 三态：空列表不冒充健康，失败保留上一版问题列表', async () => {
  const session = new EditSession(ui.state())
  const issueDetail = () => ui.host.querySelector<HTMLElement>('#project-issue-detail')!

  // checking + 空列表：等待诊断，不判定健康。
  await ui.render('advanced', session, { diagnosticsStatus: 'checking', issues: [] })
  expect(ui.host.textContent).toContain('等待当前诊断')
  expect(ui.host.textContent).toContain('正在检查当前项目；暂不判定配置健康。')
  expect(heroMeta(ui.host).textContent).toContain('正在检查')
  expect(issueDetail().querySelector('p[role="status"]')?.textContent).toBe('诊断检查中…')
  expect(issueDetail().querySelector('.ds-diagnostic-panel')).toBeNull()

  // failed + 空列表：明示诊断不可用，不把空列表视为健康。
  await ui.render('advanced', session, { diagnosticsStatus: 'failed', issues: [] })
  expect(ui.host.textContent).toContain('当前诊断不可用，未把空列表视为健康。')
  expect(heroMeta(ui.host).textContent).toContain('诊断失败 · 显示上一版')
  expect(issueDetail().querySelector('p[role="status"]')?.textContent).toBe(
    '诊断失败，请从底部状态栏重试。',
  )
  expect(ui.host.textContent).toContain('等待当前诊断')

  await act(async () => {
    session.dispatch(
      new UpdateManifestAssetRolesCommand({ 'audio.openingMenuMusic': 'music.missing' }),
    )
  })
  const lastKnownIssues = collectProjectIssues(session.getState())
  expect(lastKnownIssues.length).toBeGreaterThan(0)

  // stale + 上一版问题：分组与详情继续可见，带「正在刷新 · 显示上一版」。
  await ui.render('advanced', session, { diagnosticsStatus: 'stale', issues: lastKnownIssues })
  expect(heroMeta(ui.host).textContent).toContain('正在刷新 · 显示上一版')
  expect(ui.host.textContent).toContain('全局资源配置无效')
  expect(ui.host.querySelectorAll('.ds-diagnostic-row').length).toBeGreaterThan(0)

  // failed + 上一版问题：同样保留，标签切换为「诊断失败 · 显示上一版」。
  await ui.render('advanced', session, { diagnosticsStatus: 'failed', issues: lastKnownIssues })
  expect(heroMeta(ui.host).textContent).toContain('诊断失败 · 显示上一版')
  expect(ui.host.textContent).toContain('全局资源配置无效')
  expect(ui.host.querySelectorAll('.ds-diagnostic-row').length).toBeGreaterThan(0)

  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(collectProjectIssues(session.getState())).toEqual([])
  await ui.render('advanced', session)
  expect(ui.host.textContent).toContain('当前项目没有错误或警告。')
  expect(ui.host.textContent).toContain('暂无错误')
  expect(ui.host.textContent).toContain('暂无警告')
})

/** 受控派生发布器：实现真实 EditorDerivedStore 接口的外部输入端口（生产由 worker 驱动）。 */
function controlledDerivedStore(initial: EditorDerivedStoreSnapshot): {
  store: EditorDerivedStore
  publish: (snapshot: EditorDerivedStoreSnapshot) => void
} {
  let snapshot = initial
  const listeners = new Set<() => void>()
  return {
    store: {
      start: () => () => undefined,
      retry: () => undefined,
      subscribe: (listener) => {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
      getSnapshot: () => snapshot,
    },
    publish(next) {
      snapshot = next
      for (const listener of listeners) listener()
    },
  }
}

function derivedFromState(state: EditorState): EditorDerivedData {
  return {
    statusIssues: [],
    projectIssues: collectProjectIssues(state),
    projectReferences: buildProjectReferenceSnapshot([]),
    assetDiagnostics: [],
  }
}

test('ConnectedProjectWorkbench 真实调用域：derived 发布驱动诊断态，编辑偏航即 stale，failed 显示上一版', async () => {
  const initial = ui.state()
  const session = new EditSession(initial)
  const { authorContent } = await loadCurrentProjectFrom(ui.source)
  const scriptSession = new ScriptEditSession({
    scenes: [authorContent.entryScene],
    items: authorContent.items,
    sharedScripts: authorContent.sharedScripts,
  })
  const reader = createEditorAssetReader(ui.source, () => session.getState())
  const revision = () => ({
    mainHistoryVersion: session.getHistoryVersion(),
    scriptHistoryVersion: scriptSession.getHistoryVersion(),
  })
  const controlled = controlledDerivedStore({ status: 'checking', targetRevision: revision() })
  const renderConnected = async (page: ProjectWorkbenchPage): Promise<void> => {
    await act(async () => {
      ui.root.render(
        <ConnectedProjectWorkbench
          page={page}
          session={session}
          scriptSession={scriptSession}
          derivedStore={controlled.store}
          assetReader={reader}
        />,
      )
    })
  }

  await renderConnected('overview')
  expect(heroMeta(ui.host).textContent).toContain('检查中')
  expect(summaryCard(ui.host, '默认开局').textContent).toContain('正在检查')

  await act(async () => {
    controlled.publish({
      status: 'current',
      revision: revision(),
      data: derivedFromState(session.getState()),
    })
  })
  await nextAnimationFrame()
  expect(heroMeta(ui.host).textContent).toContain('配置健康')
  expect(summaryCard(ui.host, '默认开局').textContent).toContain('起始位置已就绪')

  await act(async () => {
    session.dispatch(new RenameProjectCommand('偏航项目'))
  })
  await nextAnimationFrame()
  expect(heroMeta(ui.host).textContent).toContain('检查中')
  expect(ui.host.querySelector('.project-center h1')?.textContent).toBe('偏航项目')
  expect(summaryCard(ui.host, '默认开局').textContent).toContain('正在检查')

  // failed@当前 revision + lastKnown：显示失败态而非健康。
  await act(async () => {
    controlled.publish({
      status: 'failed',
      targetRevision: revision(),
      message: '测试派生失败',
      lastKnown: {
        revision: { mainHistoryVersion: 0, scriptHistoryVersion: 0 },
        data: derivedFromState(initial),
      },
    })
  })
  await nextAnimationFrame()
  expect(heroMeta(ui.host).textContent).toContain('诊断失败')
  expect(summaryCard(ui.host, '默认开局').textContent).toContain('诊断暂不可用')

  // 恢复 current@当前 revision。
  await act(async () => {
    controlled.publish({
      status: 'current',
      revision: revision(),
      data: derivedFromState(session.getState()),
    })
  })
  await nextAnimationFrame()
  expect(heroMeta(ui.host).textContent).toContain('配置健康')

  await act(async () => {
    session.dispatch(
      new UpdateManifestAssetRolesCommand({ 'audio.openingMenuMusic': 'music.missing' }),
    )
  })
  await act(async () => {
    controlled.publish({
      status: 'current',
      revision: revision(),
      data: derivedFromState(session.getState()),
    })
  })
  await nextAnimationFrame()
  await renderConnected('advanced')
  expect(heroMeta(ui.host).textContent).not.toContain('显示上一版')
  expect(ui.host.textContent).toContain('全局资源配置无效')
  expect(ui.host.querySelectorAll('.ds-diagnostic-row').length).toBeGreaterThan(0)

  // failed + lastKnown：上一版问题列表保留并带「诊断失败 · 显示上一版」。
  await act(async () => {
    controlled.publish({
      status: 'failed',
      targetRevision: revision(),
      message: '测试派生失败',
      lastKnown: {
        revision: revision(),
        data: derivedFromState(session.getState()),
      },
    })
  })
  await nextAnimationFrame()
  expect(heroMeta(ui.host).textContent).toContain('诊断失败 · 显示上一版')
  expect(ui.host.textContent).toContain('全局资源配置无效')
  expect(ui.host.querySelectorAll('.ds-diagnostic-row').length).toBeGreaterThan(0)

  // undo 偏航：revision 错位 → effective stale → 「正在刷新 · 显示上一版」+ 上一版问题。
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  await nextAnimationFrame()
  expect(heroMeta(ui.host).textContent).toContain('正在刷新 · 显示上一版')
  expect(ui.host.textContent).toContain('全局资源配置无效')

  // 追平 current：标签消失；undo 已撤销悬空绑定，诊断归零。
  await act(async () => {
    controlled.publish({
      status: 'current',
      revision: revision(),
      data: derivedFromState(session.getState()),
    })
  })
  await nextAnimationFrame()
  expect(ui.host.querySelector('.ds-object-hero__meta')).toBeNull()
  expect(ui.host.querySelectorAll('.ds-diagnostic-row')).toHaveLength(0)
  expect(ui.host.textContent).toContain('当前项目没有错误或警告。')
})
