// @vitest-environment jsdom

import { buildBlankProjectMap, buildProjectMapLayer } from '@type-pal/reforge'
import { act } from 'react'
import { describe, expect, test, vi } from 'vitest'
import { MoveProjectMapLayerCommand } from '../core/commands.js'
import {
  button,
  chooseToolOption,
  mountMapMode,
  pointer,
  selectFloor,
  setInputValue,
} from './__tests__/map-workspace-test-host.js'

describe('地图绘制与图层编辑', () => {
  test('笔刷面积用横向图标托盘选择并按 2 × 2 一笔写入', async () => {
    const map = buildBlankProjectMap(3, 2, 'tiles')
    const { host, canvas, session } = await mountMapMode({ map })
    await act(async () => button(host, '笔刷').click())
    await chooseToolOption(host, '笔刷面积', '2 × 2')
    await act(async () => {
      pointer(canvas, 'pointerdown', { clientX: 33, clientY: 1 })
      pointer(canvas, 'pointerup', { clientX: 33, clientY: 1 })
    })
    const floor = session.getState().maps['map-a']!.layers[0]!
    expect([
      floor.tiles[0]![1],
      floor.tiles[1]![0],
      floor.tiles[1]![1],
      floor.tiles[2]![1],
    ]).toEqual([1, 1, 1, 1])
    expect(floor.tiles[0]![2]).toBeNull()
    expect(floor.tiles[2]![0]).toBeNull()
    await act(async () => button(host, '选择').click())
    expect(host.querySelector('[aria-label="笔刷面积"]')).toBeNull()
    expect(host.querySelector('[aria-label="绘制高度"]')).toBeNull()
    await act(async () => button(host, '笔刷').click())
    const brushSizeTrigger = host.querySelector<HTMLButtonElement>('[aria-label="笔刷面积"]')!
    expect(brushSizeTrigger.title).toContain('当前 2 × 2')
    expect(brushSizeTrigger.querySelectorAll('[data-active="true"]')).toHaveLength(4)
    await chooseToolOption(host, '笔刷面积', '5 × 5')
    expect(brushSizeTrigger.title).toContain('当前 5 × 5')
    expect(brushSizeTrigger.querySelectorAll('[data-active="true"]')).toHaveLength(25)
  })

  test('显示高度与绘制高度分离，所有图层都允许实例高度', async () => {
    const { host, canvas, session } = await mountMapMode()
    const layerRows = [...host.querySelectorAll<HTMLElement>('.map-layer-row')]
    const objectLayer = layerRows.find((row) => row.textContent?.includes('上层'))!
    const floorLayer = layerRows.find((row) => row.textContent?.includes('地板'))!
    const viewHeight = host.querySelector<HTMLInputElement>('#map-view-height')!
    const viewHeightOutput = host.querySelector<HTMLOutputElement>('output[for="map-view-height"]')!

    await act(async () => objectLayer.querySelector<HTMLButtonElement>('.layer-name')!.click())
    expect(viewHeight.disabled).toBe(false)
    await setInputValue(viewHeight, '7')
    expect(viewHeight.value).toBe('7')
    expect(viewHeightOutput.textContent).toBe('7')

    await act(async () => button(host, '笔刷').click())
    await chooseToolOption(host, '绘制高度', 'H3')
    expect(viewHeight.value).toBe('7')
    await act(async () => {
      pointer(canvas, 'pointerdown')
      pointer(canvas, 'pointerup')
    })
    expect(session.getState().maps['map-a']!.layers[1]?.heights?.[0]?.[0]).toBe(3)

    await act(async () => floorLayer.querySelector<HTMLButtonElement>('.layer-name')!.click())
    expect(viewHeight.disabled).toBe(false)
    const paintHeight = host.querySelector<HTMLButtonElement>('[aria-label="绘制高度"]')!
    expect(paintHeight.disabled).toBe(false)
    expect(paintHeight.textContent).toContain('H3')

    await act(async () => {
      pointer(canvas, 'pointerdown')
      pointer(canvas, 'pointerup')
    })
    const changed = session.getState().maps['map-a']!
    expect(changed.layers[0]?.tiles[0]?.[0]).toBe(1)
    expect(changed.layers[0]?.heights?.[0]?.[0]).toBe(3)
  })

  test.each(['笔刷', '矩形', '填充'])('%s 使用工具栏选择的绘制高度', async (tool) => {
    const base = buildBlankProjectMap(2, 2, 'tiles')
    const map = {
      ...base,
      layers: [buildProjectMapLayer(base, 'floor', '地板')],
    }
    const { host, canvas, session } = await mountMapMode({ map })
    await act(async () => button(host, tool).click())
    expect(host.querySelector('[aria-label="绘制高度"]')).not.toBeNull()
    await chooseToolOption(host, '绘制高度', 'H4')
    await act(async () => {
      pointer(canvas, 'pointerdown')
      if (tool === '矩形') pointer(canvas, 'pointermove', { clientX: 17, clientY: 9 })
      pointer(canvas, 'pointerup')
    })
    expect(session.getState().maps['map-a']!.layers[0]?.heights?.[0]?.[0]).toBe(4)
  })

  test('图层管理统一使用共享控件，不在列表重复暴露内部深度类型', async () => {
    const { host } = await mountMapMode()
    const layerPanel = host.querySelector<HTMLElement>('.map-layer-list')!
    expect(layerPanel.querySelectorAll('.ds-icon-button')).toHaveLength(6)
    expect(layerPanel.querySelector('.mini')).toBeNull()
    expect(layerPanel.textContent).not.toContain('高度层')
    expect(layerPanel.textContent).not.toContain('平面层')
    expect(host.querySelector('.map-layer-panel__header .ds-tag')?.textContent).toBe('2 层')
  })

  test('[reorder-family:layer-stack] 反向图层栈经 handle 单命令排序并可 undo/redo', async () => {
    const { host, session } = await mountMapMode()
    const collection = host.querySelector<HTMLElement>(
      '[data-ds-reorder-adoption="map/layer-stack"]',
    )!
    const visualOrder = () =>
      [...collection.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')].map(
        (item) => item.dataset.itemKey,
      )
    expect(session.getState().maps['map-a']!.layers.map((layer) => layer.id)).toEqual([
      'floor',
      'objects',
    ])
    expect(visualOrder()).toEqual(['objects', 'floor'])

    const dispatch = vi.spyOn(session, 'dispatch')
    const handle = collection.querySelector<HTMLButtonElement>(
      '[data-ds-reorder-handle][data-reorder-key="objects"]',
    )!
    await act(async () => {
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(dispatch).not.toHaveBeenCalled()

    await act(async () => {
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(dispatch).toHaveBeenCalledOnce()
    expect(session.getState().maps['map-a']!.layers.map((layer) => layer.id)).toEqual([
      'objects',
      'floor',
    ])
    expect(visualOrder()).toEqual(['floor', 'objects'])

    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().maps['map-a']!.layers.map((layer) => layer.id)).toEqual([
      'floor',
      'objects',
    ])
    expect(visualOrder()).toEqual(['objects', 'floor'])
    expect(session.undo()).toBe(false)
    await act(async () => expect(session.redo()).toBe(true))
    expect(session.getState().maps['map-a']!.layers.map((layer) => layer.id)).toEqual([
      'objects',
      'floor',
    ])
    expect(visualOrder()).toEqual(['floor', 'objects'])
  })

  test('图层动作组上移按稳定 ID 只派发一条 MoveProjectMapLayerCommand', async () => {
    const { host, session } = await mountMapMode()
    const before = session.getState().maps['map-a']
    const dispatch = vi.spyOn(session, 'dispatch')

    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label="上移图层：地板"]')!.click(),
    )
    expect(dispatch).toHaveBeenCalledOnce()
    expect(dispatch.mock.calls[0]?.[0]).toBeInstanceOf(MoveProjectMapLayerCommand)
    expect(session.getState().maps['map-a']?.layers.map((layer) => layer.id)).toEqual([
      'objects',
      'floor',
    ])
    expect(session.getHistoryVersion()).toBe(1)

    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().maps['map-a']).toEqual(before)
    expect(session.undo()).toBe(false)
  })

  test('只完成发起涂改的指针，第二指针抬起不提前提交', async () => {
    const { host, canvas, session } = await mountMapMode()
    await act(async () => {
      button(host, '碰撞').click()
    })
    const initialRevision = session.getMapRevision('map-a')
    const dispatch = (type: string, pointerId: number) => {
      canvas.dispatchEvent(
        new PointerEvent(type, {
          pointerId,
          pointerType: 'touch',
          isPrimary: pointerId === 4,
          button: 0,
          clientX: 1,
          clientY: 1,
          bubbles: true,
          cancelable: true,
        }),
      )
    }
    await act(async () => dispatch('pointerdown', 4))
    expect(session.getMapRevision('map-a')).toBe(initialRevision)
    await act(async () => {
      dispatch('pointerdown', 9)
      dispatch('pointerup', 9)
    })
    expect(session.getMapRevision('map-a')).toBe(initialRevision)
    await act(async () => dispatch('pointerup', 4))
    expect(session.getMapRevision('map-a')).toBe(initialRevision + 1)
    expect(session.getState().maps['map-a']?.collision[0]?.[0]).toBe(1)
  })

  test('活动层锁定或隐藏后，笔刷与 Inspector 写操作禁用并显示原因', async () => {
    const { host, canvas, session } = await mountMapMode()
    await selectFloor(host, canvas)
    const mapBefore = session.getState().maps['map-a']
    const historyBefore = session.getHistoryVersion()
    const revisionBefore = session.getMapRevision('map-a')
    const floorRow = [...host.querySelectorAll<HTMLElement>('.map-layer-row')].find((row) =>
      row.textContent?.includes('地板'),
    )!

    await act(async () =>
      floorRow.querySelector<HTMLButtonElement>('[aria-label="图层锁定：地板"]')?.click(),
    )
    expect(host.querySelector('.map-selection-warning')?.textContent).toContain('当前活动层已锁定')
    expect(button(host, '笔刷').disabled).toBe(true)
    expect(host.querySelector<HTMLInputElement>('[aria-label="选区 tileId"]')?.disabled).toBe(true)
    expect(host.querySelector('.layer-stack-disabled-reason')?.textContent).toBe(
      '先解锁当前图层，再删除。',
    )
    expect(
      host.querySelector<HTMLButtonElement>('[aria-label="删除选中图层：地板"]')?.disabled,
    ).toBe(true)

    await act(async () =>
      floorRow.querySelector<HTMLButtonElement>('[aria-label="图层锁定：地板"]')?.click(),
    )
    await act(async () =>
      floorRow.querySelector<HTMLButtonElement>('[aria-label="图层可见：地板"]')?.click(),
    )
    expect(host.querySelector('.map-selection-warning')?.textContent).toContain('当前活动层已隐藏')
    expect(button(host, '笔刷').disabled).toBe(true)
    expect(host.querySelector<HTMLInputElement>('[aria-label="选区 tileId"]')?.disabled).toBe(true)
    expect(host.querySelector('.layer-stack-disabled-reason')?.textContent).toBe(
      '先显示当前图层，再删除。',
    )
    expect(session.getHistoryVersion()).toBe(historyBefore)
    expect(session.getMapRevision('map-a')).toBe(revisionBefore)
    expect(session.isDirty()).toBe(false)
    expect(session.getState().maps['map-a']).toBe(mapBefore)
  })
})
