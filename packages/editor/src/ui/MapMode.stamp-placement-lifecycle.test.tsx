// @vitest-environment jsdom

import { paintProjectMapCollision, projectMapStampPlacements } from '@type-pal/reforge'
import { act } from 'react'
import { describe, expect, test } from 'vitest'
import { UpdateProjectMapLayerCommand } from '../core/commands.js'
import { EditSession } from '../core/edit-session.js'
import {
  fixtureMap,
  loadWorkspaceProject,
  placementMap,
  stampTemplate,
} from './__tests__/map-workspace-project.js'
import {
  activateStamp,
  button,
  inspectorTab,
  mountMapMode,
  pointer,
  selectFloor,
} from './__tests__/map-workspace-test-host.js'

describe('地图组合的放置及裁切', () => {
  test('组合模板与既有选区正交，当前层自动承接组合底层且不出现映射面板', async () => {
    const { host, canvas, onWorkspaceNotice } = await mountMapMode({ stamps: [stampTemplate()] })
    await selectFloor(host, canvas)
    await activateStamp(host)

    expect(host.querySelector('.stamp-placement-inspector')).toBeNull()
    expect(host.querySelector('.stamp-mapping-list')).toBeNull()
    await act(async () => pointer(canvas, 'pointermove', { clientX: 33, clientY: 17 }))
    expect(host.querySelector('.map-viewport-status--context')?.textContent).toContain(
      '点击放置到 地板 起的图层栈',
    )

    await act(async () => {
      canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    await act(async () => inspectorTab(host, '属性').click())
    expect(host.querySelector('.map-selection-head')?.textContent).toContain('1 个视觉实例')
    expect(button(host, '笔刷').getAttribute('aria-pressed')).toBe('false')
    expect(onWorkspaceNotice).toHaveBeenLastCalledWith({
      kind: 'info',
      message: '已退出组合放置；模板与普通地图选区仍保留。',
    })
  })

  test('同 ID 项目更换 EditSession 时清空组合放置态与最近使用', async () => {
    const template = stampTemplate()
    const { host, canvas, rerenderWithSession } = await mountMapMode({ stamps: [template] })
    await activateStamp(host)
    await act(async () => pointer(canvas, 'pointerdown', { clientX: 33, clientY: 17 }))
    expect(host.querySelector('.map-stamp-recent')).not.toBeNull()
    expect(host.querySelector('.map-stamp-card[aria-pressed="true"]')).not.toBeNull()

    const nextSession = new EditSession(
      (await loadWorkspaceProject(fixtureMap(), [template])).state,
    )
    await rerenderWithSession(nextSession, [template])
    expect(host.querySelector('.map-stamp-card[aria-pressed="true"]')).toBeNull()
    expect(
      [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
        (candidate) => candidate.getAttribute('aria-selected') === 'true',
      )?.textContent,
    ).toBe('属性')

    await activateStamp(host)
    expect(host.querySelector('.stamp-mapping-list')).toBeNull()
    expect(host.querySelector('.map-stamp-recent')).toBeNull()
  })

  test('跨层 ghost hover 零写；有效点击一次原子放置，undo 同时恢复矩阵与身份', async () => {
    const { host, canvas, session } = await mountMapMode({ stamps: [stampTemplate()] })
    await activateStamp(host)

    await act(async () => pointer(canvas, 'pointermove', { clientX: 33, clientY: 17 }))
    expect(host.querySelector('.map-viewport-status--context')?.textContent).toContain(
      '锚点跟随鼠标',
    )
    expect(session.getMapRevision('map-a')).toBe(0)
    expect(session.isDirty()).toBe(false)

    await act(async () => pointer(canvas, 'pointerdown', { clientX: 33, clientY: 17 }))
    const placed = session.getState().maps['map-a']!
    expect(session.getMapRevision('map-a')).toBe(1)
    expect(placed.version).toBe(4)
    expect(projectMapStampPlacements(placed)).toHaveLength(1)
    expect(placed.layers[0]?.tiles[2]?.[1]).toBe(1)
    expect(placed.layers[1]?.tiles[3]?.[1]).toBe(1)

    await act(async () => session.undo())
    const undone = session.getState().maps['map-a']!
    expect(session.getMapRevision('map-a')).toBe(2)
    expect(undone.version).toBe(4)
    expect(undone.layers[0]?.tiles[2]?.[1]).toBeNull()
    expect(undone.layers[1]?.tiles[3]?.[1]).toBeNull()
  })

  test('普通内容冲突随直接放置原子覆盖且可撤销，既有组合 ownership 仍阻止覆盖', async () => {
    const { host, canvas, session, onWorkspaceNotice } = await mountMapMode({
      stamps: [stampTemplate()],
    })
    await activateStamp(host)
    await act(async () => pointer(canvas, 'pointermove'))
    expect(host.querySelector('.map-viewport-status--context')?.textContent).toContain(
      '将覆盖 1 处普通内容',
    )
    expect(host.querySelector('[aria-label="组合放置问题明细"]')).toBeNull()

    await act(async () => pointer(canvas, 'pointerdown'))
    expect(session.getMapRevision('map-a')).toBe(1)
    expect(onWorkspaceNotice).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'info', message: expect.stringContaining('已放置组合') }),
    )
    expect(projectMapStampPlacements(session.getState().maps['map-a']!)).toHaveLength(1)
    expect(host.querySelector('.map-viewport-status--context')?.textContent).toContain(
      '已属于放置组',
    )
    expect(
      [...host.querySelectorAll<HTMLButtonElement>('button')].filter((candidate) =>
        candidate.textContent?.includes('覆盖普通格并放置'),
      ),
    ).toHaveLength(0)
  })

  test('删层影响放置组时先零写确认；取消零变化，解组与删层只占一步撤销', async () => {
    const { host, session } = await mountMapMode({ map: placementMap() })
    const before = session.getState().maps['map-a']!
    const removeLayer = host.querySelector<HTMLButtonElement>('[aria-label^="删除选中图层："]')!

    await act(async () => removeLayer.click())
    let dialog = host.querySelector<HTMLElement>('.stamp-lifecycle-dialog')!
    expect(dialog.textContent).toContain('树屋 A')
    expect(session.getMapRevision('map-a')).toBe(0)
    expect(session.isDirty()).toBe(false)

    await act(async () => button(dialog, '取消').click())
    expect(host.querySelector('.stamp-lifecycle-dialog')).toBeNull()
    expect(session.getState().maps['map-a']).toBe(before)
    expect(session.getMapRevision('map-a')).toBe(0)

    await act(async () => removeLayer.click())
    dialog = host.querySelector<HTMLElement>('.stamp-lifecycle-dialog')!
    await act(async () => button(dialog, '先解组 1 个组合并继续').click())
    const changed = session.getState().maps['map-a']!
    expect(changed.layers.map(({ id }) => id)).toEqual(['objects'])
    expect(changed.layers[0]?.tiles[0]?.[0]).toBe(1)
    expect(changed.collision[0]?.[0]).toBe(0)
    expect(projectMapStampPlacements(changed)).toEqual([])
    expect(session.getMapRevision('map-a')).toBe(1)

    await act(async () => session.undo())
    expect(session.getState().maps['map-a']).toBe(before)
    expect(session.getMapRevision('map-a')).toBe(2)
  })

  test('删除受影响整组会清理所有层成员和 collision，再原子删层', async () => {
    const map = paintProjectMapCollision(placementMap(), [{ row: 0, col: 0, value: 5 }])
    const { host, session } = await mountMapMode({ map })
    const before = session.getState().maps['map-a']!
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label^="删除选中图层："]')?.click(),
    )
    const dialog = host.querySelector<HTMLElement>('.stamp-lifecycle-dialog')!
    await act(async () => button(dialog, '删除 1 个组合并继续').click())
    const changed = session.getState().maps['map-a']!
    expect(changed.layers.map(({ id }) => id)).toEqual(['objects'])
    expect(changed.layers[0]?.tiles[0]?.[0]).toBeNull()
    expect(changed.layers[0]?.heights?.[0]?.[0] ?? 0).toBe(0)
    expect(changed.collision[0]?.[0]).toBe(0)
    expect(projectMapStampPlacements(changed)).toEqual([])
    await act(async () => session.undo())
    expect(session.getState().maps['map-a']).toBe(before)
  })

  test('缩图结构确认取消后恢复真实表单值', async () => {
    const { host, session } = await mountMapMode({
      map: placementMap(true),
    })
    const height = host.querySelector<HTMLInputElement>('[title*="高(格)"]')!
    await act(async () => {
      height.focus()
      height.value = '1'
      height.blur()
    })
    expect(host.querySelector('.stamp-lifecycle-dialog')?.textContent).toContain('1 个放置组合')
    expect(height.value).toBe('2')
    await act(async () => button(host.querySelector('.stamp-lifecycle-dialog')!, '取消').click())
    expect(session.getState().maps['map-a']?.height).toBe(2)
  })

  test('确认期间地图变化会刷新影响清单，第一次过期确认绝不执行', async () => {
    const { host, session, onWorkspaceNotice } = await mountMapMode({ map: placementMap() })
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label^="删除选中图层："]')?.click(),
    )
    await act(async () =>
      session.dispatch(new UpdateProjectMapLayerCommand('map-a', 'floor', { name: '改名后地板' })),
    )
    let dialog = host.querySelector<HTMLElement>('.stamp-lifecycle-dialog')!
    await act(async () => button(dialog, '先解组 1 个组合并继续').click())
    expect(session.getState().maps['map-a']?.layers).toHaveLength(2)
    expect(projectMapStampPlacements(session.getState().maps['map-a']!)).toHaveLength(1)
    expect(session.getMapRevision('map-a')).toBe(1)
    expect(onWorkspaceNotice).toHaveBeenLastCalledWith(
      expect.objectContaining({
        kind: 'error',
        message: expect.stringContaining('影响清单已刷新'),
      }),
    )
    dialog = host.querySelector<HTMLElement>('.stamp-lifecycle-dialog')!
    await act(async () => button(dialog, '先解组 1 个组合并继续').click())
    expect(session.getState().maps['map-a']?.layers).toHaveLength(1)
    expect(session.getMapRevision('map-a')).toBe(2)
  })

  test('受影响组合的任一视觉层锁定时，两种确认路线都零写', async () => {
    const { host, session, onWorkspaceNotice } = await mountMapMode({ map: placementMap() })
    const objectRow = [...host.querySelectorAll<HTMLElement>('.map-layer-row')].find((row) =>
      row.textContent?.includes('上层'),
    )!
    await act(async () =>
      objectRow.querySelector<HTMLButtonElement>('[aria-label="图层锁定：上层"]')?.click(),
    )
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label^="删除选中图层："]')?.click(),
    )
    const dialog = host.querySelector<HTMLElement>('.stamp-lifecycle-dialog')!
    await act(async () => button(dialog, '先解组 1 个组合并继续').click())
    expect(session.getMapRevision('map-a')).toBe(0)
    expect(session.isDirty()).toBe(false)
    expect(session.getState().maps['map-a']?.layers).toHaveLength(2)
    expect(host.querySelector('.stamp-lifecycle-dialog')).not.toBeNull()
    expect(onWorkspaceNotice).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'error', message: expect.stringContaining('锁定') }),
    )
  })
})
