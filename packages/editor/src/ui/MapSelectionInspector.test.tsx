// @vitest-environment jsdom
import {
  buildBlankProjectMap,
  buildProjectMapLayer,
  insertProjectMapLayer,
  mapInstanceHeight,
  mapInstanceTilesetId,
  paintProjectMapCollision,
  paintProjectMapTiles,
  removeProjectMapLayer,
} from '@type-pal/reforge'
import { act, type ComponentProps } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { applyPreparedProjectMapPatch, prepareProjectMapPatch } from '../core/map-patch.js'
import type { GridPointRef, MapSelection, VisualSlotRef } from '../core/map-selection.js'
import {
  buttonByLabel,
  chooseComboboxOption,
  comboboxByAriaLabel,
  setInputValue,
} from './__tests__/dom-gestures.js'
import { DsInspectorHost } from './design-system/index.js'
import { MapSelectionInspector } from './MapSelectionInspector.js'

type InspectorProps = ComponentProps<typeof MapSelectionInspector>

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
})

const first = { layerId: 'objects', row: 0, col: 0 }
const second = { layerId: 'objects', row: 1, col: 0 }
const vacant = { layerId: 'objects', row: 2, col: 0 }
const floorTile = { layerId: 'floor', row: 0, col: 1 }

function cells(
  visualSlots: VisualSlotRef[],
  gridPoints: GridPointRef[] = [],
): Extract<MapSelection, { kind: 'cells' }> {
  return { kind: 'cells', visualSlots, gridPoints, hitScope: 'visible-unlocked-layers' }
}

function fixture() {
  const blank = buildBlankProjectMap(3, 2, 'tiles')
  const layered = insertProjectMapLayer(blank, buildProjectMapLayer(blank, 'objects', '物件'))
  const map = paintProjectMapCollision(
    paintProjectMapTiles(layered, [
      { ...first, tileId: 2, tilesetId: 'tiles', height: 3 },
      { ...second, tileId: 3, tilesetId: 'tiles', height: 0 },
      { ...floorTile, tileId: 6, tilesetId: 'tiles', height: 5 },
    ]),
    [{ row: 1, col: 0, value: 5 }],
  )
  return map
}

async function mount(overrides: Partial<InspectorProps> = {}) {
  let current = overrides.map ?? fixture()
  const defaults: InspectorProps = {
    map: current,
    selection: cells([first, second, vacant], [first, second]),
    activeLayerId: 'objects',
    hiddenLayerIds: new Set(),
    lockedLayerIds: new Set(),
    onPatch: (patch, layerIds) => {
      const prepared = prepareProjectMapPatch(current, patch, {
        requiredWritableLayerIds: layerIds,
        hiddenLayerIds: [...(overrides.hiddenLayerIds ?? [])],
        lockedLayerIds: [...(overrides.lockedLayerIds ?? [])],
      })
      current = applyPreparedProjectMapPatch(current, prepared, 'next')
    },
    onValidationError: vi.fn(),
    onMoveToLayer: vi.fn(),
    onClearSelection: vi.fn(),
    ...overrides,
  }
  async function render(props: Partial<InspectorProps> = {}) {
    await act(async () =>
      root.render(
        <DsInspectorHost>
          <MapSelectionInspector {...defaults} {...props} />
        </DsInspectorHost>,
      ),
    )
  }
  await render()
  return { render, readMap: () => current, originalMap: defaults.map }
}

function field(label: string): HTMLInputElement {
  const control = host.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)
  if (!control) throw new Error(`缺少选区字段：${label}`)
  return control
}

function layer(map: ReturnType<typeof fixture>, id: string) {
  const found = map.layers.find((candidate) => candidate.id === id)
  if (!found) throw new Error(`缺少图层：${id}`)
  return found
}

describe('地图选区摘要与权限', () => {
  test('三种混合值有各自的占位，空槽只在高度操作中跳过', async () => {
    await mount()
    for (const label of ['选区 tileId', '选区实例高度', '选区 collision'])
      expect(field(label).placeholder).toBe('混合')
    expect(host.textContent).toContain('跳过 1 个空槽')
    expect(host.querySelector('[aria-live="polite"]')).toBeNull()
  })

  test.each([
    ['活动层隐藏', ['objects'], [], '当前活动层已隐藏'],
    ['活动层锁定', [], ['objects'], '当前活动层已锁定'],
    ['选中层隐藏', ['floor'], [], '选区含 1 个隐藏层成员'],
    ['选中层锁定', [], ['floor'], '选区含 1 个锁定层成员'],
  ] as const)('%s 时显示具体阻断原因，并禁用所有内容写入', async (_, hidden, locked, warning) => {
    await mount({
      selection: cells([first, floorTile, { ...floorTile, row: 2 }], [first]),
      hiddenLayerIds: new Set(hidden),
      lockedLayerIds: new Set(locked),
    })
    expect(host.querySelector('.map-selection-warning')?.textContent).toContain(warning)
    expect(field('选区 tileId').disabled).toBe(true)
    expect(field('选区实例高度').disabled).toBe(true)
    expect(field('选区 collision').disabled).toBe(true)
    expect(buttonByLabel(host, '清空所选视觉实例').disabled).toBe(true)
  })

  test('跨层范围从当前选区计算，纯格点选区保持独立碰撞控件', async () => {
    const { render } = await mount({ selection: cells([first, floorTile]) })
    const summary = () => host.querySelector('.map-selection-summary')?.textContent
    expect(summary()).toContain('物件、地板')
    expect(summary()).toContain('r0:c0 → r0:c1')
    await render({ selection: cells([], [{ row: 2, col: 1 }]) })
    expect(summary()).toContain('无视觉层')
    expect(summary()).toContain('r2:c1 → r2:c1')
    expect(field('选区 collision').disabled).toBe(false)
    expect(field('选区 tileId').disabled).toBe(true)
  })

  test('移动动作取得实际选择的层，目标删除后回到活动层', async () => {
    const onMoveToLayer = vi.fn()
    const { originalMap, render } = await mount({ onMoveToLayer, activeLayerId: 'floor' })
    await chooseComboboxOption(comboboxByAriaLabel(host, '选区目标图层'), '物件objects')
    await act(async () => buttonByLabel(host, '移动到图层：物件').click())
    expect(onMoveToLayer).toHaveBeenCalledExactlyOnceWith('objects')
    const detached = removeProjectMapLayer(originalMap, 'objects')
    await render({ map: detached, selection: cells([floorTile]) })
    expect(buttonByLabel(host, '移动到图层：地板').disabled).toBe(false)
  })
})

describe('地图选区通道提交', () => {
  test('设置 tileId 和碰撞只改所选通道，保留高度和非选中层', async () => {
    const { readMap } = await mount({ selection: cells([first, second], [second]) })
    await setInputValue(field('选区 tileId'), '9')
    await setInputValue(field('选区 collision'), '0')
    const after = readMap()
    const objects = layer(after, 'objects')
    expect([objects.tiles[0]?.[0], objects.tiles[1]?.[0]]).toEqual([9, 9])
    expect(mapInstanceHeight(objects, 0, 0)).toBe(3)
    expect(layer(after, 'floor').tiles[0]?.[1]).toBe(6)
    expect(after.collision[1]?.[0]).toBe(0)
  })

  test('清空视觉实例释放瓦片、来源和高度，保留同格的碰撞值', async () => {
    const { readMap } = await mount()
    await act(async () => buttonByLabel(host, '清空所选视觉实例').click())
    const after = readMap()
    const objects = layer(after, 'objects')
    expect(objects.tiles[0]?.[0]).toBeNull()
    expect(mapInstanceTilesetId(after, objects, 0, 0)).toBeUndefined()
    expect(mapInstanceHeight(objects, 0, 0)).toBe(0)
    expect(after.collision[1]?.[0]).toBe(5)
  })

  test('高度减 1 仅修改选中的实体，0 下钳且空槽保留', async () => {
    const { readMap } = await mount()
    await act(async () => buttonByLabel(host, '高度减 1').click())
    const objects = layer(readMap(), 'objects')
    expect([mapInstanceHeight(objects, 0, 0), mapInstanceHeight(objects, 1, 0)]).toEqual([2, 0])
    expect(objects.tiles[2]?.[0]).toBeNull()
    expect(mapInstanceHeight(layer(readMap(), 'floor'), 0, 1)).toBe(5)
  })

  test('高度 Enter 走真实焦点提交，更新两块瓦片但不填空槽', async () => {
    const { readMap } = await mount()
    const height = field('选区实例高度')
    await act(async () => {
      height.focus()
      height.value = '7'
      height.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(document.activeElement).not.toBe(height)
    const objects = layer(readMap(), 'objects')
    expect([mapInstanceHeight(objects, 0, 0), mapInstanceHeight(objects, 1, 0)]).toEqual([7, 7])
    expect(objects.tiles[2]?.[0]).toBeNull()
  })

  test.each([
    '选区 tileId',
    '选区实例高度',
    '选区 collision',
  ])('%s 的不可精确表示整数在输入处拒绝，空输入清除错误', async (label) => {
    const onPatch = vi.fn<InspectorProps['onPatch']>()
    const onValidationError = vi.fn<InspectorProps['onValidationError']>()
    await mount({ onPatch, onValidationError })
    const input = field(label)
    await setInputValue(input, '9007199254740993')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(onValidationError).toHaveBeenCalledOnce()
    expect(onPatch).not.toHaveBeenCalled()
    await setInputValue(input, '')
    expect(input.getAttribute('aria-invalid')).not.toBe('true')
    expect(host.querySelector('[role="alert"]')).toBeNull()
    expect(onPatch).not.toHaveBeenCalled()
  })

  test('切换选区清理字段错误，清除按钮只提交选择动作', async () => {
    const onPatch = vi.fn<InspectorProps['onPatch']>()
    const onClearSelection = vi.fn<InspectorProps['onClearSelection']>()
    const { render } = await mount({ onPatch, onClearSelection })
    await setInputValue(field('选区 collision'), '1.5')
    expect(host.querySelector('[role="alert"]')?.textContent).toBe('collision 必须是非负整数。')
    await render({ selection: cells([first], [first]) })
    expect(host.querySelector('[role="alert"]')).toBeNull()
    await act(async () => buttonByLabel(host, '清空地图选区').click())
    expect(onClearSelection).toHaveBeenCalledOnce()
    expect(onPatch).not.toHaveBeenCalled()
  })
})
