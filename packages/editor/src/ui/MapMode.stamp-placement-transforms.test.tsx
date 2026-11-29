// @vitest-environment jsdom

import {
  paintProjectMapCollision,
  paintProjectMapTiles,
  projectMapStampPlacements,
} from '@type-pal/reforge'
import { act } from 'react'
import { describe, expect, test } from 'vitest'
import { EditSession } from '../core/edit-session.js'
import {
  fixtureMap,
  loadWorkspaceProject,
  placementMap,
} from './__tests__/map-workspace-project.js'
import {
  button,
  mountMapMode,
  openSelectionMenu,
  pointer,
  runSelectionCommand,
  selectFloor,
} from './__tests__/map-workspace-test-host.js'

describe('地图组合变换与工作台权限', () => {
  test('整组移动把视觉、高度、碰撞和 placement ID 作为一步历史提交', async () => {
    const map = paintProjectMapCollision(placementMap(), [{ row: 0, col: 0, value: 5 }])
    const { host, canvas, session } = await mountMapMode({ map })
    const before = session.getState().maps['map-a']!
    await act(async () => button(host, '选择').click())
    await act(async () => pointer(canvas, 'pointerdown'))
    await runSelectionCommand(host, '移动')
    expect(button(host.querySelector('.map-transform-bar')!, '确认位置').disabled).toBe(true)
    await act(async () => button(host.querySelector('.map-transform-nudge')!, '↘').click())
    await act(async () => button(host.querySelector('.map-transform-bar')!, '确认位置').click())

    const moved = session.getState().maps['map-a']!
    expect(session.getMapRevision('map-a')).toBe(1)
    expect(projectMapStampPlacements(moved)).toEqual([
      expect.objectContaining({ id: 'tree-a', anchor: { row: 1, col: 0 } }),
    ])
    expect(moved.layers[0]?.tiles[0]?.[0]).toBeNull()
    expect(moved.layers[0]?.tiles[1]?.[0]).toBe(1)
    expect(moved.layers[1]?.tiles[0]?.[0]).toBeNull()
    expect(moved.layers[1]?.tiles[1]?.[0]).toBe(1)
    expect(moved.layers[1]?.heights?.[1]?.[0]).toBe(2)
    expect(moved.collision[0]?.[0]).toBe(0)
    expect(moved.collision[1]?.[0]).toBe(5)

    await act(async () => session.undo())
    expect(session.getState().maps['map-a']).toBe(before)
    await act(async () => session.redo())
    expect(projectMapStampPlacements(session.getState().maps['map-a']!)[0]?.id).toBe('tree-a')
  })

  test('画布点击即冻结并放下移动目标，无冲突时不再要求去右栏二次提交', async () => {
    const { host, canvas, session } = await mountMapMode({ map: placementMap() })
    await act(async () => button(host, '选择').click())
    await act(async () => pointer(canvas, 'pointerdown'))
    await runSelectionCommand(host, '移动')
    await act(async () => pointer(canvas, 'pointermove', { clientX: 17, clientY: 1 }))

    expect(host.querySelector('.map-transform-bar')?.textContent).toContain('锚点 r1:c0')
    expect(session.getMapRevision('map-a')).toBe(0)
    await act(async () => pointer(canvas, 'pointerdown', { clientX: 17, clientY: 1 }))

    expect(host.querySelector('.map-transform-bar')).toBeNull()
    expect(session.getMapRevision('map-a')).toBe(1)
    expect(projectMapStampPlacements(session.getState().maps['map-a']!)[0]?.anchor).toEqual({
      row: 1,
      col: 0,
    })
  })

  test('普通冲突在落点冻结后弹窗确认，移出画布不漂移，返回调整零写且覆盖可撤销', async () => {
    let map = placementMap()
    map = paintProjectMapTiles(map, [
      { layerId: 'floor', row: 2, col: 1, tileId: 1, tilesetId: 'tiles', height: 0 },
      { layerId: 'objects', row: 2, col: 1, tileId: 1, tilesetId: 'tiles', height: 2 },
    ])
    const { host, canvas, session } = await mountMapMode({ map })
    const before = session.getState().maps['map-a']!
    await act(async () => button(host, '选择').click())
    await act(async () => pointer(canvas, 'pointerdown'))
    await runSelectionCommand(host, '移动')
    await act(async () => pointer(canvas, 'pointerdown', { clientX: 33, clientY: 17 }))

    let dialog = host.querySelector<HTMLElement>('[role="alertdialog"]')!
    expect(dialog.textContent).toContain('目标位置已有地图内容')
    expect(session.getMapRevision('map-a')).toBe(0)
    expect(document.activeElement).toBe(button(dialog, '返回调整'))
    expect(host.querySelector('.map-transform-bar')?.textContent).toContain('锚点 r2:c1')

    await act(async () => pointer(canvas, 'pointermove', { clientX: 17, clientY: 17 }))
    expect(host.querySelector('.map-transform-bar')?.textContent).toContain('锚点 r2:c1')
    await act(async () => button(dialog, '返回调整').click())
    expect(host.querySelector('[role="alertdialog"]')).toBeNull()
    await act(async () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
    expect(document.activeElement).toBe(canvas)
    expect(session.getState().maps['map-a']).toBe(before)
    expect(session.getMapRevision('map-a')).toBe(0)

    await act(async () => pointer(canvas, 'pointerdown', { clientX: 33, clientY: 17 }))
    dialog = host.querySelector<HTMLElement>('[role="alertdialog"]')!
    await act(async () => button(dialog, '覆盖并移动').click())
    expect(host.querySelector('[role="alertdialog"]')).toBeNull()
    expect(session.getMapRevision('map-a')).toBe(1)
    expect(projectMapStampPlacements(session.getState().maps['map-a']!)[0]?.anchor).toEqual({
      row: 2,
      col: 1,
    })

    await act(async () => session.undo())
    expect(session.getState().maps['map-a']).toBe(before)
  })

  test('整组复制粘贴保留来源并生成新 ID，显式 collision 始终同行', async () => {
    const map = paintProjectMapCollision(placementMap(), [{ row: 0, col: 0, value: 4 }])
    const { host, canvas, session } = await mountMapMode({ map })
    await act(async () => button(host, '选择').click())
    await act(async () => pointer(canvas, 'pointerdown'))
    await runSelectionCommand(host, '复制')
    await runSelectionCommand(host, '粘贴')
    await act(async () =>
      canvas.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
      ),
    )
    await act(async () => button(host.querySelector('.map-transform-bar')!, '确认位置').click())

    const pasted = session.getState().maps['map-a']!
    expect(session.getMapRevision('map-a')).toBe(1)
    expect(projectMapStampPlacements(pasted).map(({ id }) => id)).toEqual(['tree-a', 'tree-a-copy'])
    expect(pasted.layers[0]?.tiles[0]?.[0]).toBe(1)
    expect(pasted.layers[0]?.tiles[1]?.[0]).toBe(1)
    expect(pasted.layers[1]?.heights?.[1]?.[0]).toBe(2)
    expect(pasted.collision[0]?.[0]).toBe(4)
    expect(pasted.collision[1]?.[0]).toBe(4)
  })

  test('整组重复自动建立相邻预览，碰撞通道不可排除且提交仍是一条历史', async () => {
    const map = paintProjectMapCollision(placementMap(), [{ row: 0, col: 0, value: 6 }])
    const { host, canvas, session } = await mountMapMode({ map })
    const before = session.getState().maps['map-a']!
    await act(async () => button(host, '选择').click())
    await act(async () => pointer(canvas, 'pointerdown'))
    const collisionToggle = [...host.querySelectorAll<HTMLLabelElement>('.ds-check-label')]
      .find((label) => label.textContent?.includes('包含碰撞'))
      ?.querySelector<HTMLInputElement>('input')
    expect(collisionToggle?.checked).toBe(true)
    expect(collisionToggle?.disabled).toBe(true)
    const menu = await openSelectionMenu(host)
    await act(async () => button(menu, '重复').click())

    const bar = host.querySelector<HTMLElement>('.map-transform-bar')!
    expect(bar.textContent).toContain('锚点 r0:c1 · 含碰撞')
    await act(async () => button(bar, '确认位置').click())

    const repeated = session.getState().maps['map-a']!
    expect(session.getMapRevision('map-a')).toBe(1)
    expect(projectMapStampPlacements(repeated).map(({ id }) => id)).toEqual([
      'tree-a',
      'tree-a-copy',
    ])
    expect(repeated.layers[0]?.tiles[0]?.[1]).toBe(1)
    expect(repeated.layers[1]?.heights?.[0]?.[1]).toBe(2)
    expect(repeated.collision[0]?.[1]).toBe(6)
    await act(async () => session.undo())
    expect(session.getState().maps['map-a']).toBe(before)
  })

  test('整组目标命中其他 placement 是硬冲突，不出现覆盖入口', async () => {
    const { host, canvas, session } = await mountMapMode({ map: placementMap(true) })
    await act(async () => button(host, '选择').click())
    await act(async () => pointer(canvas, 'pointerdown', { clientX: 1, clientY: 1 }))
    await runSelectionCommand(host, '移动')
    await act(async () => button(host.querySelector('.map-transform-nudge')!, '↘').click())
    await act(async () => button(host.querySelector('.map-transform-nudge')!, '↙').click())
    const bar = host.querySelector<HTMLElement>('.map-transform-bar')!
    expect(bar.textContent).toContain('属于另一放置组')
    expect(host.querySelector('[role="alertdialog"]')).toBeNull()
    expect(button(bar, '确认位置').disabled).toBe(true)
    expect(session.getMapRevision('map-a')).toBe(0)
  })

  test('切换 EditSession 会清掉旧项目正在进行的变换预览与剪贴板', async () => {
    const { host, canvas, rerenderWithSession } = await mountMapMode()
    await selectFloor(host, canvas)
    await act(async () =>
      canvas.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'c',
          ctrlKey: true,
          bubbles: true,
          cancelable: true,
        }),
      ),
    )
    await act(async () =>
      canvas.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'v',
          ctrlKey: true,
          bubbles: true,
          cancelable: true,
        }),
      ),
    )
    expect(host.querySelector('.map-transform-bar')).not.toBeNull()

    const nextSession = new EditSession((await loadWorkspaceProject(fixtureMap())).state)
    await rerenderWithSession(nextSession)
    expect(host.querySelector('.map-transform-bar')).toBeNull()
    expect(button(host, '平移').getAttribute('aria-pressed')).toBe('true')
    expect(button(await openSelectionMenu(host), '粘贴').disabled).toBe(true)
  })

  test('变换预览锁定 Inspector，切回平移后取消预览、清空选区并恢复地图属性', async () => {
    const { host, canvas, onWorkspaceNotice } = await mountMapMode()
    await selectFloor(host, canvas)
    await runSelectionCommand(host, '复制')
    await runSelectionCommand(host, '粘贴')
    expect(host.querySelector('.map-transform-bar')).not.toBeNull()
    expect(host.querySelector<HTMLInputElement>('[aria-label="选区 tileId"]')?.disabled).toBe(true)

    await act(async () => button(host, '平移').click())
    expect(host.querySelector('.map-transform-bar')).toBeNull()
    expect(host.querySelector('[aria-label="选区 tileId"]')).toBeNull()
    expect(host.querySelector('.map-properties-section')).not.toBeNull()
    expect(onWorkspaceNotice).toHaveBeenLastCalledWith({
      kind: 'info',
      message: '已取消地图变换预览并清空选区。',
    })
  })
})
