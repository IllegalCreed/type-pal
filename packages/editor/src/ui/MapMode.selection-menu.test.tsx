// @vitest-environment jsdom

import { act } from 'react'
import { describe, expect, test, vi } from 'vitest'
import {
  button,
  mountMapMode,
  openSelectionMenu,
  selectFloor,
} from './__tests__/map-workspace-test-host.js'

describe('地图选区命令和菜单焦点', () => {
  test('Delete 只清除所选格的瓦片与来源，撤销恢复整图', async () => {
    const { host, canvas, session } = await mountMapMode()
    const before = session.getState().maps['map-a']
    if (!before) throw new Error('Fixture map is missing')
    const [floor] = before.layers
    if (!floor?.sources) throw new Error('Fixture source matrix is missing')
    const [tileRow] = floor.tiles
    const [sourceRow] = floor.sources
    if (!tileRow || !sourceRow) throw new Error('Fixture first row is missing')
    expect(tileRow[0]).toBe(1)
    expect(sourceRow[0]).toBe(0)
    const historyBefore = session.getHistoryVersion()

    await selectFloor(host, canvas)
    await act(async () => {
      canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }))
    })
    const expectedTiles = [[null, ...tileRow.slice(1)], ...floor.tiles.slice(1)]
    const expectedSources = [[null, ...sourceRow.slice(1)], ...floor.sources.slice(1)]
    expect(session.getState().maps['map-a']).toEqual({
      ...before,
      layers: [
        { ...floor, tiles: expectedTiles, sources: expectedSources },
        ...before.layers.slice(1),
      ],
    })
    expect(session.getHistoryVersion()).toBe(historyBefore + 1)
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().maps['map-a']).toEqual(before)
  })

  test('没有选区时禁用移动和重复，实际选中后可用', async () => {
    const { host, canvas, session } = await mountMapMode()
    const before = session.getState()
    let menu = await openSelectionMenu(host)
    expect(button(menu, '移动').disabled).toBe(true)
    expect(button(menu, '重复').disabled).toBe(true)

    await selectFloor(host, canvas)
    menu = await openSelectionMenu(host)
    expect(button(menu, '移动').disabled).toBe(false)
    expect(button(menu, '重复').disabled).toBe(false)
    expect(session.getState()).toBe(before)
  })

  test('选区菜单在初始聚焦后响应方向键和 Home/End', async () => {
    const { host, canvas } = await mountMapMode()
    await selectFloor(host, canvas)
    const menu = await openSelectionMenu(host)
    await vi.waitFor(() => expect(document.activeElement).toBe(button(menu, '复制')))

    for (const { key, label } of [
      { key: 'ArrowDown', label: '剪切' },
      { key: 'Home', label: '复制' },
      { key: 'End', label: '删除' },
    ]) {
      await act(async () => {
        document.activeElement?.dispatchEvent(
          new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
        )
      })
      expect(document.activeElement).toBe(button(menu, label))
    }
  })
})
