// @vitest-environment jsdom

import { act } from 'react'
import { describe, expect, test } from 'vitest'
import { EditSession } from '../core/edit-session.js'
import { fixtureMap, loadWorkspaceProject } from './__tests__/map-workspace-project.js'
import { mountMapMode, setInputValue } from './__tests__/map-workspace-test-host.js'

describe('地图目录和删除引用门', () => {
  test('地图目录搜索覆盖命中、空结果与清空恢复，且不会偷换当前地图', async () => {
    const mounted = await mountMapMode()
    const next = await loadWorkspaceProject(fixtureMap(), [], { secondMap: fixtureMap() })
    await mounted.rerenderWithSession(new EditSession(next.state))
    const rows = () => mounted.host.querySelectorAll('.map-asset-list .ds-catalog-row')
    const search = mounted.host.querySelector<HTMLInputElement>('input[aria-label="搜索地图"]')!
    expect(rows()).toHaveLength(2)

    await setInputValue(search, '第二')
    expect(rows()).toHaveLength(1)
    expect(rows()[0]?.textContent).toContain('第二张地图')
    expect(mounted.host.querySelector('.map-asset-list [data-selected="true"]')).toBeNull()

    await setInputValue(search, '不存在')
    expect(rows()).toHaveLength(0)
    expect(mounted.host.textContent).toContain('没有匹配地图')
    await setInputValue(search, '')
    expect(rows()).toHaveLength(2)
    expect(
      mounted.host.querySelector('.map-asset-list [data-selected="true"]')?.textContent,
    ).toContain('第一张地图')
  })

  test('切换同 mapId 的 EditSession 会清掉旧项目删除二次确认', async () => {
    const { host, rerenderWithSession } = await mountMapMode({ referenceSelectedMap: false })
    const overflowTrigger = host.querySelector<HTMLButtonElement>(
      '.map-outliner [aria-label="更多操作"]',
    )!
    await act(async () => overflowTrigger.click())
    const deleteButton = document.querySelector<HTMLButtonElement>('[title="删除地图"]')!
    await act(async () => deleteButton.click())
    await act(async () => overflowTrigger.click())
    expect(document.querySelector<HTMLButtonElement>('[title="再次点击确认删除"]')).not.toBeNull()

    const next = await loadWorkspaceProject(fixtureMap(), [], { referenced: false })
    const nextSession = new EditSession(next.state)
    await rerenderWithSession(nextSession)
    const nextDeleteButton = document.querySelector<HTMLButtonElement>('[title="删除地图"]')!
    await act(async () => nextDeleteButton.click())
    expect(nextSession.getState().maps['map-a']).toBeDefined()
    await act(async () => overflowTrigger.click())
    expect(document.querySelector<HTMLButtonElement>('[title="再次点击确认删除"]')).not.toBeNull()
  })

  test.each([
    ['checking', 'loading'],
    ['stale', 'partial'],
    ['failed', 'error'],
  ] as const)('%s 引用状态不冒充精确零引用并禁用删除', async (referenceStatus, panelState) => {
    const { host, session } = await mountMapMode({
      referenceSelectedMap: false,
      referenceStatus,
    })
    const overflowTrigger = host.querySelector<HTMLButtonElement>(
      '.map-outliner [aria-label="更多操作"]',
    )!
    await act(async () => overflowTrigger.click())
    const deleteButton = document.querySelector<HTMLButtonElement>(
      '[title="正在刷新地图引用，暂不允许删除"]',
    )!
    expect(deleteButton.disabled).toBe(true)

    const tabs = [
      ...host.querySelectorAll<HTMLButtonElement>(
        '[role="tablist"][aria-label="地图右侧面板"] [role="tab"]',
      ),
    ]
    const referenceTab = tabs.find((tab) => tab.textContent?.trim() === '引用')!
    await act(async () => referenceTab.click())
    const panel = host.querySelector<HTMLElement>('.map-references-panel .ds-reference-panel')!
    expect(panel.dataset.state).toBe(panelState)
    expect(panel.textContent).toContain('数量未知')
    expect(panel.textContent).not.toContain('0 处')
    expect(session.getState().maps['map-a']).toBeDefined()
  })

  test('current 但引用索引缺失时按失败态关闭删除', async () => {
    const { host } = await mountMapMode({
      referenceSelectedMap: false,
      referenceStatus: 'current',
      omitReferenceIndex: true,
    })
    const overflowTrigger = host.querySelector<HTMLButtonElement>(
      '.map-outliner [aria-label="更多操作"]',
    )!
    await act(async () => overflowTrigger.click())
    expect(
      document.querySelector<HTMLButtonElement>('[title="正在刷新地图引用，暂不允许删除"]')
        ?.disabled,
    ).toBe(true)
    const referenceTab = [
      ...host.querySelectorAll<HTMLButtonElement>(
        '[role="tablist"][aria-label="地图右侧面板"] [role="tab"]',
      ),
    ].find((tab) => tab.textContent?.trim() === '引用')!
    await act(async () => referenceTab.click())
    const panel = host.querySelector<HTMLElement>('.map-references-panel .ds-reference-panel')!
    expect(panel.dataset.state).toBe('error')
    expect(panel.textContent).toContain('数量未知')
  })

  test('引用状态或 revision 更新会撤销旧的删除二次确认', async () => {
    const { host, rerenderWithReferenceStatus } = await mountMapMode({
      referenceSelectedMap: false,
    })
    const overflowTrigger = host.querySelector<HTMLButtonElement>(
      '.map-outliner [aria-label="更多操作"]',
    )!
    await act(async () => overflowTrigger.click())
    await act(async () => document.querySelector<HTMLButtonElement>('[title="删除地图"]')!.click())
    await act(async () => overflowTrigger.click())
    expect(document.querySelector('[title="再次点击确认删除"]')).not.toBeNull()

    await rerenderWithReferenceStatus('stale')
    expect(document.querySelector('[title="再次点击确认删除"]')).toBeNull()
    let disabledDelete = document.querySelector<HTMLButtonElement>(
      '[title="正在刷新地图引用，暂不允许删除"]',
    )
    if (!disabledDelete) {
      await act(async () => overflowTrigger.click())
      disabledDelete = document.querySelector<HTMLButtonElement>(
        '[title="正在刷新地图引用，暂不允许删除"]',
      )
    }
    expect(disabledDelete?.disabled).toBe(true)
  })

  test.each([
    ['live 引用新增', { currentReferenceSelectedMap: true }],
    [
      'provider 失败',
      { currentReferenceSelectedMap: false, currentReferenceError: 'cold builder boom' },
    ],
  ] as const)('二次确认后%s仍保持地图并显示错误', async (_name, options) => {
    const { host, session, onWorkspaceNotice } = await mountMapMode({
      referenceSelectedMap: false,
      ...options,
    })
    const overflowTrigger = host.querySelector<HTMLButtonElement>(
      '.map-outliner [aria-label="更多操作"]',
    )!
    await act(async () => overflowTrigger.click())
    await act(async () => document.querySelector<HTMLButtonElement>('[title="删除地图"]')!.click())
    await act(async () => overflowTrigger.click())
    await act(async () =>
      document.querySelector<HTMLButtonElement>('[title="再次点击确认删除"]')!.click(),
    )
    expect(session.getState().maps['map-a']).toBeDefined()
    expect(onWorkspaceNotice).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'error' }))
  })
})
