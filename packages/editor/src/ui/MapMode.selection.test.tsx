// @vitest-environment jsdom

import { paintProjectMapTiles } from '@type-pal/reforge'
import { act } from 'react'
import { describe, expect, test } from 'vitest'
import { fixtureMap } from './__tests__/map-workspace-project.js'
import {
  button,
  inspectorTab,
  mountMapMode,
  openSelectionMenu,
  pointer,
  selectFloor,
} from './__tests__/map-workspace-test-host.js'

describe('地图内容选取', () => {
  test('从选择切回平移时清空内容选区并恢复地图属性', async () => {
    const map = paintProjectMapTiles(fixtureMap(), [
      { layerId: 'floor', row: 0, col: 1, tileId: 1, tilesetId: 'tiles', height: 0 },
    ])
    const { host, canvas, onWorkspaceNotice } = await mountMapMode({ map })
    await act(async () => button(host, '选择').click())
    await act(async () => {
      pointer(canvas, 'pointerdown', { clientX: 1, clientY: 1 })
      pointer(canvas, 'pointerup', { clientX: 1, clientY: 1 })
    })
    expect(host.querySelector('.map-content-selection-preview')).not.toBeNull()

    await act(async () => button(host, '平移').click())
    expect(host.querySelector('.map-content-selection-preview')).toBeNull()
    expect(host.querySelector('.map-properties-section')).not.toBeNull()
    expect(button(host, '平移').getAttribute('aria-pressed')).toBe('true')
    expect(onWorkspaceNotice).toHaveBeenLastCalledWith({
      kind: 'info',
      message: '已切换到平移；地图内容选区已清空。',
    })
  })

  test('Ctrl/⌘ 可追加不规则瓦片选区、再次命中移除，并可直接提取组合', async () => {
    const map = paintProjectMapTiles(fixtureMap(), [
      { layerId: 'floor', row: 0, col: 1, tileId: 1, tilesetId: 'tiles', height: 0 },
      { layerId: 'floor', row: 2, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
    ])
    const { host, canvas, session } = await mountMapMode({ map })
    await act(async () => button(host, '选择').click())
    await act(async () => {
      pointer(canvas, 'pointerdown', { clientX: 1, clientY: 1 })
      pointer(canvas, 'pointerup', { clientX: 1, clientY: 1 })
    })
    expect(host.querySelector('.map-content-selection-preview')?.textContent).toContain(
      '所选瓦片 #1',
    )
    expect(host.querySelector('.map-content-selection-preview canvas')).not.toBeNull()

    await act(async () => {
      pointer(canvas, 'pointerdown', { clientX: 33, clientY: 1, ctrlKey: true })
      pointer(canvas, 'pointerup', { clientX: 33, clientY: 1, ctrlKey: true })
    })
    expect(host.querySelector('.map-selection-head')?.textContent).toContain('2 个视觉实例')
    expect(host.querySelector('.map-content-selection-preview')?.textContent).toContain(
      '所选内容 · 2 个瓦片实例',
    )

    await act(async () => {
      pointer(canvas, 'pointerdown', { clientX: 1, clientY: 17, ctrlKey: true })
      pointer(canvas, 'pointerup', { clientX: 1, clientY: 17, ctrlKey: true })
    })
    expect(host.querySelector('.map-selection-head')?.textContent).toContain('3 个视觉实例')

    expect(host.querySelector('.map-selection-stamp-actions')).toBeNull()
    const selectionMenu = await openSelectionMenu(host)
    expect(button(selectionMenu, '保存为组合').disabled).toBe(false)
    await act(async () => button(selectionMenu, '保存为组合').click())
    expect(document.body.querySelector('.stamp-template-dialog')).not.toBeNull()
    await act(async () => button(document.body, '创建组合').click())
    expect(
      session
        .getState()
        .stamps[0]?.layers.flatMap((layer) => layer.tiles.flat())
        .filter((tileId) => tileId !== null),
    ).toHaveLength(3)
    expect(document.body.querySelector('.stamp-template-dialog')).toBeNull()

    await act(async () => {
      pointer(canvas, 'pointerdown', { clientX: 1, clientY: 1, ctrlKey: true })
      pointer(canvas, 'pointerup', { clientX: 1, clientY: 1, ctrlKey: true })
    })
    expect(host.querySelector('.map-selection-head')?.textContent).toContain('2 个视觉实例')
  })

  test('选择与取样状态隔离：取样后保留地图选区并转回笔刷', async () => {
    const { host, canvas } = await mountMapMode()
    expect(host.querySelector('.map-current-paint-tile')).toBeNull()
    await selectFloor(host, canvas)
    expect(host.querySelector('.map-selection-head')?.textContent).toContain('1 个视觉实例')
    expect(host.querySelector('.map-selection-summary')?.textContent).toContain('地板')

    await act(async () => button(host, '取样').click())
    await act(async () => pointer(canvas, 'pointerdown'))
    expect(host.querySelector('.map-selection-head')?.textContent).toContain('1 个视觉实例')
    expect(button(host, '笔刷').getAttribute('aria-pressed')).toBe('true')
    await act(async () => inspectorTab(host, '绘制').click())
    expect(inspectorTab(host, '绘制').getAttribute('aria-selected')).toBe('true')
    expect(host.querySelector('.map-tiles-head .hint2')?.textContent).toContain('#1')
  })

  test('Alt 候选按面板自上而下，方向键移动焦点，Esc 关闭并回到画布', async () => {
    const { host, canvas } = await mountMapMode()
    await act(async () => button(host, '选择').click())
    await act(async () => {
      pointer(canvas, 'pointerdown', { altKey: true })
      pointer(canvas, 'pointerup', { altKey: true })
      pointer(canvas, 'click', { altKey: true })
      await new Promise((resolve) => window.setTimeout(resolve, 0))
    })

    const candidatePanel = host.querySelector<HTMLElement>('.map-candidate-menu')!
    const options = [...candidatePanel.querySelectorAll<HTMLButtonElement>('[role="option"]')]
    expect(options).toHaveLength(2)
    expect(options[0]?.textContent).toContain('上层')
    expect(options[1]?.textContent).toContain('地板')
    expect(document.activeElement).toBe(options[0])

    await act(async () =>
      options[0]?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
      ),
    )
    expect(document.activeElement).toBe(options[1])
    await act(async () =>
      options[1]?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      ),
    )
    expect(host.querySelector('.map-candidate-menu')).toBeNull()
    expect(document.activeElement).toBe(canvas)
  })

  test.each([
    'Escape',
    'Inspector',
  ] as const)('%s 清选更新通知且不修改地图或历史', async (entry) => {
    const { host, canvas, session, onWorkspaceNotice } = await mountMapMode()
    const before = session.getState()
    const historyBefore = session.getHistoryVersion()
    const revisionBefore = session.getMapRevision('map-a')
    await selectFloor(host, canvas)
    expect(onWorkspaceNotice).toHaveBeenLastCalledWith({
      kind: 'info',
      message: '已选择 1 个视觉槽、1 个格点。',
    })

    await act(async () => {
      if (entry === 'Escape')
        canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      else host.querySelector<HTMLButtonElement>('[aria-label="清空地图选区"]')!.click()
    })
    expect(host.querySelector('.map-selection-head')).toBeNull()
    expect(host.querySelector('.map-properties-section')).not.toBeNull()
    expect(onWorkspaceNotice).toHaveBeenLastCalledWith({ kind: 'info', message: '选区已清空。' })
    expect(session.getState()).toBe(before)
    expect(session.getHistoryVersion()).toBe(historyBefore)
    expect(session.getMapRevision('map-a')).toBe(revisionBefore)
    expect(session.isDirty()).toBe(false)

    const noticeCount = onWorkspaceNotice.mock.calls.length
    await act(async () => {
      canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }))
    })
    expect(session.getHistoryVersion()).toBe(historyBefore)
    expect(session.getState()).toBe(before)
    expect(onWorkspaceNotice).toHaveBeenCalledTimes(noticeCount)
  })
})
