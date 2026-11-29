// @vitest-environment jsdom
import type { ProjectMap, StampTemplate } from '@type-pal/content'
import {
  buildBlankProjectMap,
  latticeCenter,
  paintProjectMapTiles,
  withProjectMapStampPlacements,
} from '@type-pal/reforge'
import { act, useMemo, useSyncExternalStore } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import { waitForReact } from '../__tests__/react-io-wait.js'
import { referenceTilesetState } from '../core/__tests__/tileset-reference-project.js'
import { EditSession } from '../core/edit-session.js'
import { createEditorAssetReader } from '../core/editor-asset-reader.js'
import { AddStampTemplateCommand } from '../core/stamp-commands.js'
import { createBlankStampDraft } from '../core/stamp-draft.js'
import { loadLegalUiProject } from './__tests__/authoring-project-fixture.js'
import { buttonByLabel, setInputValue } from './__tests__/dom-gestures.js'
import { setCatalogSearch } from './catalog-controls-test-utils.js'
import { verifyInspectorTabs } from './inspector-tabs-test-utils.js'
import { StampLibraryTab } from './StampLibraryTab.js'
import { mapBoxOf } from './scene-stage.js'

function matrix<T>(rows: number, columns: number, value: T): T[][] {
  return Array.from({ length: rows }, () => Array<T>(columns).fill(value))
}

function template(id = 'tree', tilesetId = 'tiles-a'): StampTemplate {
  const width = 5
  const height = 6
  const tiles = matrix<number | null>(height * 2, width, null)
  const sources = matrix<number | null>(height * 2, width, null)
  tiles[0]![0] = 1
  sources[0]![0] = 0
  return {
    id,
    name: id,
    category: '植被',
    origin: 'authored',
    anchor: { row: 0, col: 0 },
    width,
    height,
    tilesetRefs: [tilesetId],
    layers: [{ id: 'floor', name: '地板', tiles, sources }],
    collision: matrix<number | null>(height * 2, width, null),
  }
}

function visualMembers(stamp: StampTemplate) {
  return stamp.layers.flatMap((layer) =>
    layer.tiles.flatMap((row, rowIndex) =>
      row.flatMap((tileId, colIndex) => {
        if (tileId === null) return []
        const sourceIndex = layer.sources[rowIndex]?.[colIndex]
        return [
          {
            layerSlotId: layer.id,
            row: rowIndex,
            col: colIndex,
            tileId,
            tilesetId:
              sourceIndex === null || sourceIndex === undefined
                ? undefined
                : stamp.tilesetRefs[sourceIndex],
            height: layer.heights?.[rowIndex]?.[colIndex] ?? 0,
          },
        ]
      }),
    ),
  )
}

function placedMap(sourceStampId: string, tilesetId = 'tiles-a'): ProjectMap {
  let map = buildBlankProjectMap(2, 2, tilesetId)
  map = paintProjectMapTiles(map, [
    { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId, height: 0 },
  ])
  return withProjectMapStampPlacements(map, [
    {
      id: 'placement-1',
      sourceStampId,
      anchor: { row: 0, col: 0 },
      visualSlots: [{ layerId: 'floor', row: 0, col: 0 }],
      gridPoints: [],
    },
  ])
}

async function state(stamps: StampTemplate[], maps: Record<string, ProjectMap>) {
  return referenceTilesetState(
    {
      version: 1,
      maps: Object.keys(maps).map((id) => ({ id, name: id, path: `content/maps/${id}.json` })),
    },
    maps,
    stamps,
  )
}

function Harness(props: {
  session: EditSession
  focusObjectId?: string
  onObjectFocus?: (id: string | undefined) => void
  onOpenMap?: (id: string) => void
  onStatusNotice?: (notice: { kind: 'info' | 'error'; message: string } | undefined) => void
}) {
  const { session, focusObjectId, onObjectFocus, onOpenMap, onStatusNotice } = props
  useSyncExternalStore(
    (callback) => session.subscribe(callback),
    () => session.getVersion(),
  )
  const current = session.getState()
  const reader = useMemo(
    () => createEditorAssetReader(project.source, () => session.getState()),
    [session],
  )
  return (
    <StampLibraryTab
      stamps={current.stamps}
      tilesets={current.tilesets ?? []}
      assetCatalog={current.assetCatalog}
      assetReader={reader}
      assetBase={project.assetBase}
      focusObjectId={focusObjectId}
      session={session}
      mapIndex={current.mapIndex}
      onObjectFocus={onObjectFocus}
      onOpenReference={(reference) => {
        if (reference.locator.kind === 'object' && reference.locator.object.kind === 'map')
          onOpenMap?.(reference.locator.object.id)
      }}
      onStatusNotice={onStatusNotice}
    />
  )
}

function button(text: string, root: ParentNode = document): HTMLButtonElement {
  return [...root.querySelectorAll<HTMLButtonElement>('button')].find((candidate) =>
    candidate.textContent?.includes(text),
  )!
}

async function commitNumber(element: HTMLInputElement, value: number): Promise<void> {
  await setInputValue(element, String(value))
}

async function chooseSelectOption(label: string, optionText: string): Promise<void> {
  const trigger = host.querySelector<HTMLButtonElement>(`[role="combobox"][aria-label="${label}"]`)!
  await act(async () => trigger.click())
  const listbox = document.getElementById(trigger.getAttribute('aria-controls')!)!
  const option = [...listbox.querySelectorAll<HTMLElement>('[role="option"]')].find((candidate) =>
    candidate.textContent?.includes(optionText),
  )!
  await act(async () => option.click())
}

async function chooseToolOption(label: string, optionLabel: string): Promise<void> {
  const trigger = host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!
  await act(async () => trigger.click())
  const listbox = document.getElementById(trigger.getAttribute('aria-controls')!)!
  const option = [...listbox.querySelectorAll<HTMLButtonElement>('[role="option"]')].find(
    (candidate) => candidate.getAttribute('aria-label') === optionLabel,
  )!
  await act(async () => option.click())
}

async function clickDraftPoint(
  point: { row: number; col: number },
  draft: StampTemplate = template(),
): Promise<void> {
  const canvas = host.querySelector<HTMLCanvasElement>('[aria-label="组合地图编辑画布"]')!
  const { clientX, clientY } = draftPointClient(canvas, point, draft)
  await act(async () => {
    for (const type of ['pointerdown', 'pointerup']) {
      const event = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        button: 0,
        buttons: type === 'pointerdown' ? 1 : 0,
        clientX,
        clientY,
      })
      Object.defineProperty(event, 'pointerId', { value: 11 })
      canvas.dispatchEvent(event)
    }
  })
}

async function dragDraftPoints(
  start: { row: number; col: number },
  end: { row: number; col: number },
): Promise<void> {
  const canvas = host.querySelector<HTMLCanvasElement>('[aria-label="组合地图编辑画布"]')!
  await act(async () => {
    for (const [type, point, buttons] of [
      ['pointerdown', start, 1],
      ['pointermove', end, 1],
      ['pointerup', end, 0],
    ] as const) {
      const event = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        button: 0,
        buttons,
        ...draftPointClient(canvas, point),
      })
      Object.defineProperty(event, 'pointerId', { value: 12 })
      canvas.dispatchEvent(event)
    }
  })
}

function draftPointClient(
  canvas: HTMLCanvasElement,
  point: { row: number; col: number },
  draft: StampTemplate = template(),
): { clientX: number; clientY: number } {
  const center = latticeCenter(point)
  const box = mapBoxOf(draft, undefined)
  const worldWidth = box.maxX - box.minX
  const worldHeight = box.maxY - box.minY
  const zoom = Math.max(0.05, Math.min(canvas.width / worldWidth, canvas.height / worldHeight, 3))
  const panX = box.minX - (canvas.width / zoom - worldWidth) / 2
  const panY = box.minY - (canvas.height / zoom - worldHeight) / 2
  return { clientX: (center.x - panX) * zoom, clientY: (center.y - panY) * zoom }
}

let root: Root
let host: HTMLDivElement
let project: Awaited<ReturnType<typeof loadLegalUiProject>>

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  installBrowserHardwarePorts()
  project = await loadLegalUiProject('stamp-library')
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  // The UI suites use real asset IO and editor commands. Only the display device is stubbed.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => null)
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    return new DOMRect(0, 0, this.width, this.height)
  })
  Object.defineProperty(HTMLCanvasElement.prototype, 'setPointerCapture', {
    configurable: true,
    value: () => {},
  })
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  Reflect.deleteProperty(HTMLCanvasElement.prototype, 'setPointerCapture')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const canvasSelector = 'canvas[aria-label="组合地图编辑画布"]'

async function waitEditor(): Promise<void> {
  await waitForReact(() => expect(host.querySelector(canvasSelector)).not.toBeNull())
}

describe('组合库浏览、引用和编辑', () => {
  test('搜索、标签和来源覆盖各值、组合、空结果和清空恢复，且不偷换选择', async () => {
    const authoredTree = template('tree', 'tiles-a')
    const authoredShrub = { ...template('shrub', 'tiles-b'), name: '灌木' }
    const migratedRock = {
      ...template('rock', 'tiles-b'),
      name: '岩石',
      category: '地貌',
      origin: 'migrated' as const,
    }
    const session = new EditSession(await state([authoredTree, authoredShrub, migratedRock], {}))
    await act(async () => {
      root.render(<Harness session={session} />)
      await Promise.resolve()
    })
    const rows = () => host.querySelectorAll('.stamp-library-row')
    const search = host.querySelector<HTMLInputElement>('input[aria-label="搜索组合模板"]')!
    expect(rows()).toHaveLength(3)

    await chooseSelectOption('筛选组合标签', '地貌')
    await chooseSelectOption('筛选组合来源', '预置')
    expect(rows()).toHaveLength(1)
    expect(rows()[0]?.textContent).toContain('岩石')
    expect(host.querySelector('.stamp-library-row.selected')).toBeNull()

    await setCatalogSearch(search, 'tree')
    expect(rows()).toHaveLength(0)
    await chooseSelectOption('筛选组合标签', '植被')
    await chooseSelectOption('筛选组合来源', '作者')
    expect(rows()).toHaveLength(1)
    expect(rows()[0]?.textContent).toContain('tree')

    await setCatalogSearch(search, '不存在')
    expect(rows()).toHaveLength(0)
    await setCatalogSearch(search, '')
    await chooseSelectOption('筛选组合标签', '全部标签')
    await chooseSelectOption('筛选组合来源', '全部来源')
    expect(rows()).toHaveLength(3)
    expect(host.querySelector('.stamp-library-row.selected')?.textContent).toContain('tree')
  })

  test('检查器使用共享属性/引用/瓦片 Tab，且选中模板直接进入编辑工作区', async () => {
    const session = new EditSession(await state([template()], {}))
    await act(async () => {
      root.render(<Harness session={session} />)
    })
    await waitEditor()
    await verifyInspectorTabs(host, '组合模板检查器', ['属性', /^引用 \d+$/, '瓦片'])
    expect(host.querySelector('[aria-label="组合地图编辑画布"]')).not.toBeNull()
    expect(host.textContent).not.toContain('编辑组合内容')
    expect(host.textContent).not.toContain('退出内容编辑')
    const properties = host.querySelector('.stamp-properties-section')!
    expect(properties.textContent).toContain('名称')
    expect(properties.textContent).toContain('标签')
    expect(properties.textContent).toContain('稳定 ID')
    expect(properties.textContent).toContain('尺寸')
    expect(properties.textContent).toContain('锚点')
    expect(properties.textContent).not.toContain('瓦片来源')
    expect(properties.textContent).not.toContain('从地图导入')
    expect(properties.textContent).not.toContain('模板管理')
    expect(host.querySelector('[aria-label="复制组合 tree"]')).not.toBeNull()
    expect(host.querySelector('[aria-label="删除组合 tree"]')).not.toBeNull()
  })

  test('改名/标签/复制/删除均走 undo，删除模板不改 placement 且库级显示悬空来源', async () => {
    const map = placedMap('tree')
    const session = new EditSession(await state([template()], { 'map-a': map }))
    const beforeMap = structuredClone(map)
    const onOpenMap = vi.fn()
    await act(async () => {
      root.render(<Harness session={session} onOpenMap={onOpenMap} />)
      await new Promise((resolve) => window.setTimeout(resolve, 0))
    })

    await setInputValue(host.querySelector<HTMLInputElement>('[aria-label="组合名称"]')!, '古树')
    await setInputValue(host.querySelector<HTMLInputElement>('[aria-label="组合标签"]')!, '古迹')
    expect(session.getState().stamps[0]).toMatchObject({ name: '古树', category: '古迹' })

    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label="复制组合 古树"]')!.click(),
    )
    expect(session.getState().stamps).toHaveLength(2)
    expect(session.getState().stamps[1]).toMatchObject({ id: 'tree-copy', origin: 'authored' })

    const originalRow = [...host.querySelectorAll<HTMLButtonElement>('.stamp-library-row')].find(
      (candidate) => candidate.dataset.stampId === 'tree',
    )!
    await act(async () => originalRow.click())
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 0))
    })
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label="删除组合 古树"]')!.click(),
    )
    const confirm = button('确认删除', host)
    expect(confirm.disabled).toBe(false)
    expect(host.textContent).toContain('检测到 1 处来源引用')
    await act(async () => confirm.click())

    expect(session.getState().maps['map-a']).toEqual(beforeMap)
    expect(session.getState().stamps.map((item) => item.id)).toEqual(['tree-copy'])
    expect(host.textContent).toContain('悬空来源引用')
    expect(host.textContent).toContain('tree · 1 处')
    await act(async () => button('map-a', host).click())
    expect(onOpenMap).toHaveBeenCalledWith('map-a')

    await act(async () => session.undo())
    expect(session.getState().stamps.map((item) => item.id)).toEqual(['tree', 'tree-copy'])
    await act(async () => session.redo())
    expect(session.getState().stamps.map((item) => item.id)).toEqual(['tree-copy'])
  })

  test('地图扫描失败时不把 partial 0 当精确值，也不允许确认删除', async () => {
    const initial = await state([template()], {})
    initial.mapIndex = {
      version: 1,
      maps: [
        ...initial.mapIndex.maps,
        { id: 'missing-map', name: '缺失地图', path: 'content/maps/missing.json' },
      ],
    }
    const session = new EditSession(initial)
    await act(async () => {
      root.render(<Harness session={session} />)
      await new Promise((resolve) => window.setTimeout(resolve, 0))
    })
    expect(host.textContent).toContain('扫描不完整')
    expect(host.textContent).toContain('引用数未知')
    expect(host.textContent).toContain('至少 0 处')
    expect(
      host.querySelector('[role="tablist"][aria-label="组合模板检查器"] .ds-tab__count'),
    ).toBeNull()
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label="删除组合 tree"]')!.click(),
    )
    expect(button('确认删除', host).disabled).toBe(true)
  })

  test('扫描失败提示会在重试成功时清除，卸载时也不残留', async () => {
    const initial = await state([template()], {})
    initial.mapIndex = {
      version: 1,
      maps: [
        ...initial.mapIndex.maps,
        { id: 'recover-map', name: '可恢复地图', path: 'content/maps/recover.json' },
      ],
    }
    const loadMap = vi
      .fn<(mapId: string) => Promise<ProjectMap>>()
      .mockRejectedValueOnce(new Error('第一次读取失败'))
      .mockResolvedValueOnce(placedMap('tree'))
    const session = new EditSession(initial, { loadMap })
    const onStatusNotice = vi.fn()
    await act(async () => {
      root.render(<Harness session={session} onStatusNotice={onStatusNotice} />)
      await new Promise((resolve) => window.setTimeout(resolve, 0))
    })
    expect(onStatusNotice).toHaveBeenLastCalledWith({
      kind: 'error',
      message: '组合来源扫描不完整：1 张地图读取失败。',
    })

    await act(async () => {
      button('重试扫描', host).click()
      await new Promise((resolve) => window.setTimeout(resolve, 0))
    })
    expect(host.textContent).toContain('已扫描 2/2 张地图')
    expect(loadMap).toHaveBeenCalledTimes(2)
    expect(onStatusNotice).toHaveBeenLastCalledWith(undefined)

    await act(async () => root.unmount())
    expect(onStatusNotice).toHaveBeenLastCalledWith(undefined)
    root = createRoot(host)
  })

  test('组合页重进复用会话级引用索引，不重复读取或 hydrate 全部地图', async () => {
    const initial = await state([template()], {})
    initial.mapIndex = {
      version: 1,
      maps: [
        ...initial.mapIndex.maps,
        { id: 'map-a', name: '地图 A', path: 'content/maps/a.json' },
      ],
    }
    const loadMap = vi.fn(async () => placedMap('tree'))
    const session = new EditSession(initial, { loadMap })

    await act(async () => {
      root.render(<Harness session={session} />)
      await new Promise((resolve) => window.setTimeout(resolve, 0))
    })
    expect(host.textContent).toContain('已扫描 2/2 张地图')
    expect(loadMap).toHaveBeenCalledTimes(1)
    expect(session.getState().maps['map-a']).toBeUndefined()

    await act(async () => root.unmount())
    root = createRoot(host)
    await act(async () => {
      root.render(<Harness session={session} />)
      await new Promise((resolve) => window.setTimeout(resolve, 0))
    })
    expect(host.textContent).toContain('已扫描 2/2 张地图')
    expect(loadMap).toHaveBeenCalledTimes(1)
  })

  test('锚点操作只在选择工具中出现，并对当前单格选择生效', async () => {
    const session = new EditSession(await state([template()], {}))
    await act(async () => {
      root.render(<Harness session={session} />)
      await Promise.resolve()
    })
    await waitEditor()
    const toolbar = host.querySelector('.stamp-content-editor > .map-toolbar')!
    expect(button('设为锚点', toolbar)).toBeUndefined()
    await act(async () => button('选择', toolbar).click())
    expect(button('设为锚点', toolbar).disabled).toBe(true)
    await clickDraftPoint({ row: 1, col: 0 })
    expect(button('设为锚点', toolbar).disabled).toBe(false)
    expect(host.querySelector('.map-viewport-status--coordinate')?.textContent).toBe('R1 · C0')
    expect(host.querySelector('.map-viewport-status--context')?.textContent).toContain(
      '地板 · 选择',
    )
    await act(async () => button('设为锚点', toolbar).click())
    expect(host.querySelector('[data-property-label="锚点"]')?.textContent).toContain('r1 · c0')
  })

  test('属性页调整组合画布尺寸后立即进入全局编辑会话并保持矩阵同构', async () => {
    const session = new EditSession(await state([template()], {}))
    await act(async () => {
      root.render(<Harness session={session} />)
      await Promise.resolve()
    })

    await commitNumber(host.querySelector<HTMLInputElement>('[aria-label="组合画布宽度"]')!, 7)
    await commitNumber(host.querySelector<HTMLInputElement>('[aria-label="组合画布高度"]')!, 4)

    const saved = session.getState().stamps[0]!
    expect(saved).toMatchObject({ width: 7, height: 4 })
    expect(saved.layers[0]?.tiles).toHaveLength(8)
    expect(saved.layers[0]?.tiles[0]).toHaveLength(7)
    expect(saved.collision).toHaveLength(8)
  })

  test('内容编辑直接提交全局 history，且全程不改地图与 MapIndex', async () => {
    const map = placedMap('tree')
    const session = new EditSession(await state([template()], { 'map-a': map }))
    const beforeMaps = structuredClone(session.getState().maps)
    const beforeMapIndex = structuredClone(session.getState().mapIndex)
    const historyBefore = session.getHistoryVersion()
    await act(async () => {
      root.render(<Harness session={session} />)
      await new Promise((resolve) => window.setTimeout(resolve, 0))
    })

    await waitEditor()
    await act(async () => button('瓦片', host).click())
    const tilePalette = host.querySelector('.stamp-inspector-palette-host .tile-palette-picker')!
    expect(tilePalette.querySelector(':scope > .ds-select')).not.toBeNull()
    expect(tilePalette.querySelector(':scope > .tile-picker-grid')).not.toBeNull()
    expect(host.querySelectorAll('.tile-picker-item')).toHaveLength(4)
    const toolbar = host.querySelector('.stamp-content-editor > .map-toolbar')!
    for (const label of ['平移', '选择', '取样', '笔刷', '矩形', '填充', '擦除', '碰撞', '视图'])
      expect(button(label, toolbar)).not.toBeNull()
    expect(toolbar.querySelector('[role="tablist"]')).toBeNull()
    expect(session.getHistoryVersion()).toBe(historyBefore)
    expect(session.getState().maps).toEqual(beforeMaps)
    expect(session.getState().mapIndex).toEqual(beforeMapIndex)

    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="新增图层"]')!.click())
    expect(host.querySelectorAll('.stamp-layer-host .map-layer-row')).toHaveLength(2)
    const paintContext = host.querySelector<HTMLElement>(
      '.stamp-layer-host [aria-label="绘制层级"]',
    )!
    expect(paintContext).not.toBeNull()
    expect(paintContext.textContent).toContain('图层 2')
    expect(paintContext.querySelector('#stamp-view-height')).not.toBeNull()
    expect(host.querySelector('.stamp-layer-host [aria-label="图层名称"]')).toBeNull()
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="瓦片 #2"]')!.click())
    await chooseToolOption('绘制高度', 'H3')
    await clickDraftPoint({ row: 1, col: 0 })
    await act(async () => button('碰撞', toolbar).click())
    await act(async () => button('标记', toolbar).click())
    await clickDraftPoint({ row: 0, col: 1 })
    expect(button('保存组合', host)).toBeUndefined()
    expect(button('取消', host)).toBeUndefined()
    expect(session.getHistoryVersion()).toBe(historyBefore + 3)
    expect(session.getState().maps).toEqual(beforeMaps)
    expect(session.getState().mapIndex).toEqual(beforeMapIndex)

    expect(session.getState().stamps[0]?.layers.map(({ id }) => id)).toEqual(['floor', 'layer'])
    expect(
      session
        .getState()
        .stamps[0]?.collision.flat()
        .filter((value) => value !== null),
    ).toEqual([1])
    expect(visualMembers(session.getState().stamps[0]!)).toContainEqual(
      expect.objectContaining({ layerSlotId: 'layer', tileId: 2, tilesetId: 'tiles-a', height: 3 }),
    )
    expect(session.getState().maps).toEqual(beforeMaps)
    expect(session.getState().mapIndex).toEqual(beforeMapIndex)

    await act(async () => session.undo())
    expect(visualMembers(session.getState().stamps[0]!)).toHaveLength(2)
    expect(
      session
        .getState()
        .stamps[0]?.collision.flat()
        .filter((value) => value !== null),
    ).toEqual([])
    expect(session.getState().maps).toEqual(beforeMaps)
    expect(session.getState().mapIndex).toEqual(beforeMapIndex)

    await act(async () => session.redo())
    expect(visualMembers(session.getState().stamps[0]!)).toHaveLength(2)
    expect(
      session
        .getState()
        .stamps[0]?.collision.flat()
        .filter((value) => value !== null),
    ).toEqual([1])
    expect(session.getState().maps).toEqual(beforeMaps)
    expect(session.getState().mapIndex).toEqual(beforeMapIndex)
  })

  test('组合中央复用地图工具栏并闭合矩形、填充、取样和平移', async () => {
    const session = new EditSession(await state([template()], {}))
    await act(async () => {
      root.render(<Harness session={session} />)
      await new Promise((resolve) => window.setTimeout(resolve, 0))
    })
    await waitEditor()
    await act(async () => button('瓦片', host).click())
    const toolbar = host.querySelector('.stamp-content-editor > .map-toolbar')!

    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="瓦片 #2"]')!.click())
    await act(async () => button('矩形', toolbar).click())
    await dragDraftPoints({ row: 0, col: 0 }, { row: 1, col: 1 })

    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="瓦片 #0"]')!.click())
    await act(async () => button('取样', toolbar).click())
    await clickDraftPoint({ row: 1, col: 1 })
    const currentPaintTile = toolbar.querySelector<HTMLButtonElement>(
      '[aria-label="当前绘制瓦片：瓦片 A（tiles-a） · 瓦片 #2；打开瓦片面板"]',
    )!
    expect(currentPaintTile.querySelector('canvas')).not.toBeNull()
    expect(
      host.querySelector<HTMLButtonElement>('[aria-label="瓦片 #2"]')?.getAttribute('aria-pressed'),
    ).toBe('true')

    await act(async () => button('属性', host).click())
    await act(async () => currentPaintTile.click())
    expect(button('瓦片', host).getAttribute('aria-selected')).toBe('true')

    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="瓦片 #0"]')!.click())
    await act(async () => button('填充', toolbar).click())
    await clickDraftPoint({ row: 2, col: 0 })

    const canvas = host.querySelector<HTMLCanvasElement>('[aria-label="组合地图编辑画布"]')!
    await act(async () => button('平移', toolbar).click())
    await act(async () => {
      for (const [type, clientX, clientY, buttons] of [
        ['pointerdown', 10, 10, 1],
        ['pointermove', 30, 22, 1],
        ['pointerup', 30, 22, 0],
      ] as const) {
        const event = new MouseEvent(type, {
          bubbles: true,
          cancelable: true,
          button: 0,
          buttons,
          clientX,
          clientY,
        })
        Object.defineProperty(event, 'pointerId', { value: 13 })
        canvas.dispatchEvent(event)
      }
    })
    expect(canvas.dataset.isometricEditorCanvas).toBe('true')
    expect(button('平移', toolbar).getAttribute('aria-pressed')).toBe('true')

    expect(visualMembers(session.getState().stamps[0]!)).toHaveLength(60)
    expect(visualMembers(session.getState().stamps[0]!).some((member) => member.tileId === 0)).toBe(
      true,
    )
  })

  test('组合笔刷面积用横向图标托盘选择并按 2 × 2 写入草稿', async () => {
    const session = new EditSession(await state([template()], {}))
    await act(async () => {
      root.render(<Harness session={session} />)
      await new Promise((resolve) => window.setTimeout(resolve, 0))
    })
    await waitEditor()
    await act(async () => button('瓦片', host).click())
    const toolbar = host.querySelector('.stamp-content-editor > .map-toolbar')!
    expect(toolbar.querySelector('[aria-label="笔刷面积"]')).not.toBeNull()

    await chooseToolOption('笔刷面积', '2 × 2')
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="瓦片 #2"]')!.click())
    await clickDraftPoint({ row: 2, col: 2 })
    const painted = visualMembers(session.getState().stamps[0]!).filter(
      (member) => member.tileId === 2,
    )
    expect(painted).toHaveLength(4)
    expect(painted.map(({ row, col }) => ({ row, col }))).toEqual(
      expect.arrayContaining([
        { row: 2, col: 2 },
        { row: 3, col: 2 },
        { row: 3, col: 1 },
        { row: 4, col: 2 },
      ]),
    )
  })

  test('组合 5 × 5 笔刷按菱形双轴完整写入 25 格', async () => {
    const session = new EditSession(await state([template()], {}))
    await act(async () => {
      root.render(<Harness session={session} />)
      await new Promise((resolve) => window.setTimeout(resolve, 0))
    })
    await waitEditor()
    await act(async () => button('瓦片', host).click())
    await chooseToolOption('笔刷面积', '5 × 5')
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="瓦片 #2"]')!.click())
    await clickDraftPoint({ row: 2, col: 2 })
    expect(
      visualMembers(session.getState().stamps[0]!).filter((member) => member.tileId === 2),
    ).toHaveLength(25)
  })

  test('预置组合未接管时保持只读，切换组合不再出现局部草稿确认', async () => {
    const migrated = { ...template('tree'), origin: 'migrated' as const }
    const session = new EditSession(await state([migrated, template('rock')], {}))
    const historyBefore = session.getHistoryVersion()
    await act(async () => {
      root.render(<Harness session={session} />)
      await new Promise((resolve) => window.setTimeout(resolve, 0))
    })
    await act(async () => new Promise((resolve) => window.setTimeout(resolve, 0)))
    expect(host.querySelector<HTMLInputElement>('[aria-label="组合名称"]')?.disabled).toBe(true)

    const rock = host.querySelector<HTMLButtonElement>('[data-stamp-id="rock"]')!
    await act(async () => rock.click())
    expect(document.querySelector('dialog')).toBeNull()
    expect(session.getState().stamps[0]?.origin).toBe('migrated')
    expect(session.getHistoryVersion()).toBe(historyBefore)
    await waitEditor()
  })

  test('已有模板时，新建草稿留在画布直到首次绘制登记', async () => {
    const original = template()
    const session = new EditSession(await state([original], {}))
    await act(async () => root.render(<Harness session={session} />))
    await waitEditor()
    await act(async () => buttonByLabel(host, '新建组合').click())
    await setInputValue(
      document.querySelector<HTMLInputElement>('[aria-label="新组合名称"]')!,
      '新模板',
    )
    await act(async () => button('进入内容编辑', document).click())
    expect(host.querySelector<HTMLInputElement>('[aria-label="组合名称"]')?.value).toBe('新模板')
    expect(session.getState().stamps).toEqual([original])
    const blank = createBlankStampDraft('stamp-user', '新模板', 'starter')
    await waitEditor()
    await clickDraftPoint(blank.anchor, blank)
    expect(session.getState().stamps.map(({ id }) => id)).toEqual(['tree', blank.id])
    expect(session.getState().stamps[0]).toEqual(original)
  })

  test('撤销唯一模板时编辑器退出，不再保留已消失的内容', async () => {
    const session = new EditSession(await state([], {}))
    session.dispatch(new AddStampTemplateCommand(template()))
    await act(async () => root.render(<Harness session={session} />))
    await waitEditor()
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().stamps).toEqual([])
    expect(host.querySelector(canvasSelector)).toBeNull()
    expect(host.querySelector('.stamp-workspace-empty')?.textContent).toContain('创建第一个组合')
  })

  test('深链定位可在已加载的模板间切换并更新真实编辑字段', async () => {
    const session = new EditSession(await state([template('tree'), template('rock')], {}))
    await act(async () => root.render(<Harness session={session} focusObjectId="rock" />))
    expect(host.querySelector('.stamp-library-row.selected')?.getAttribute('data-stamp-id')).toBe(
      'rock',
    )
    await act(async () => root.render(<Harness session={session} focusObjectId="tree" />))
    expect(host.querySelector('.stamp-library-row.selected')?.getAttribute('data-stamp-id')).toBe(
      'tree',
    )
    expect(host.querySelector<HTMLInputElement>('[aria-label="组合名称"]')?.value).toBe('tree')
  })

  test('空库新建组合在首次有效绘制时原子进入全局会话', async () => {
    const session = new EditSession(await state([], {}))
    await act(async () => {
      root.render(<Harness session={session} />)
      await new Promise((resolve) => window.setTimeout(resolve, 0))
    })
    await act(async () => button('新建组合', host).click())
    await setInputValue(
      document.querySelector<HTMLInputElement>('[aria-label="新组合名称"]')!,
      '村口门楼',
    )
    await chooseSelectOption('新组合初始绘制瓦片集', '瓦片 A')
    await act(async () => button('进入内容编辑', document).click())
    await waitEditor()
    await act(async () => button('瓦片', host).click())
    expect(host.querySelectorAll('.tile-picker-item')).toHaveLength(4)
    expect(session.getState().stamps).toHaveLength(0)
    const blank = createBlankStampDraft('stamp-user', '村口门楼', 'tiles-a')
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="瓦片 #1"]')!.click())
    await clickDraftPoint(blank.anchor, blank)

    expect(session.getHistoryVersion()).toBe(1)
    expect(session.getState().stamps[0]).toMatchObject({
      id: 'stamp-user',
      name: '村口门楼',
      tilesetRefs: ['tiles-a'],
      origin: 'authored',
    })
    expect(visualMembers(session.getState().stamps[0]!)).toHaveLength(1)
    await act(async () => session.undo())
    expect(session.getState().stamps).toHaveLength(0)
  })

  test('迁移预置内容显式接管后立即进入全局会话', async () => {
    const migrated = { ...template(), origin: 'migrated' as const }
    const session = new EditSession(await state([migrated], {}))
    await act(async () => {
      root.render(<Harness session={session} />)
      await new Promise((resolve) => window.setTimeout(resolve, 0))
    })
    await act(async () => new Promise((resolve) => window.setTimeout(resolve, 0)))
    await act(async () => {
      const takeover = host.querySelector<HTMLInputElement>(
        '.stamp-content-properties input[type="checkbox"]',
      )
      takeover?.click()
    })
    expect(session.getState().stamps[0]?.origin).toBe('authored')
    await waitEditor()
    await act(async () => button('笔刷', host).click())
    await clickDraftPoint({ row: 1, col: 0 })
    expect(visualMembers(session.getState().stamps[0]!)).toHaveLength(2)
    expect(session.getHistoryVersion()).toBe(2)
    await act(async () => session.undo())
    expect(session.getState().stamps[0]?.origin).toBe('authored')
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().stamps[0]).toEqual(migrated)
    expect(host.querySelector<HTMLInputElement>('[aria-label="组合名称"]')?.disabled).toBe(true)
    expect(
      host.querySelector<HTMLInputElement>('.stamp-content-properties input[type="checkbox"]')
        ?.checked,
    ).toBe(false)
  })

  test('预置组合未接管时编辑控件禁用，接管后恢复', async () => {
    const base = template()
    const migrated = {
      ...base,
      origin: 'migrated' as const,
      layers: [base.layers[0]!, { ...structuredClone(base.layers[0]!), id: 'upper', name: '上层' }],
    }
    const session = new EditSession(await state([migrated], {}))
    await act(async () => {
      root.render(<Harness session={session} />)
      await Promise.resolve()
    })
    expect(host.querySelector<HTMLInputElement>('[aria-label="组合名称"]')?.disabled).toBe(true)
    expect(session.getHistoryVersion()).toBe(0)
    const addLayer = host.querySelector<HTMLButtonElement>('[aria-label="新增图层"]')!
    const deleteLayer = host.querySelector<HTMLButtonElement>('[aria-label="删除选中图层：地板"]')!
    const moveLayer = host.querySelector<HTMLButtonElement>('[aria-label="上移图层：地板"]')!
    expect(addLayer.disabled).toBe(true)
    expect(deleteLayer.disabled).toBe(true)
    expect(moveLayer.disabled).toBe(true)
    expect(host.querySelectorAll('.layer-stack-disabled-reason')).toHaveLength(1)
    expect(host.querySelector('.layer-stack-disabled-reason')?.textContent).toBe(
      '先接管迁移组合，才能增删或排序图层。',
    )
    const visible = host.querySelector<HTMLButtonElement>('[aria-label="图层可见：地板"]')!
    await act(async () => visible.click())
    expect(host.querySelector('[aria-label="图层可见：地板"]')?.getAttribute('aria-pressed')).toBe(
      'false',
    )
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label="图层可见：地板"]')!.click(),
    )
    expect(session.getHistoryVersion()).toBe(0)
    expect(session.isDirty()).toBe(false)

    const takeover = host.querySelector<HTMLInputElement>(
      '.stamp-content-properties input[type="checkbox"]',
    )!
    await act(async () => takeover.click())
    expect(session.getState().stamps[0]?.origin).toBe('authored')
    expect(session.getHistoryVersion()).toBe(1)
    expect(host.querySelector<HTMLInputElement>('[aria-label="组合名称"]')?.disabled).toBe(false)
    expect(host.querySelector('.layer-stack-disabled-reason')).toBeNull()
    expect(host.querySelector<HTMLButtonElement>('[aria-label="新增图层"]')?.disabled).toBe(false)
    expect(
      host.querySelector<HTMLButtonElement>('[aria-label="删除选中图层：地板"]')?.disabled,
    ).toBe(false)

    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label="上移图层：地板"]')!.click(),
    )
    expect(session.getState().stamps[0]?.layers.map((layer) => layer.id)).toEqual([
      'upper',
      'floor',
    ])
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().stamps[0]?.layers.map((layer) => layer.id)).toEqual([
      'floor',
      'upper',
    ])

    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label="删除选中图层：地板"]')!.click(),
    )
    expect(session.getState().stamps[0]?.layers.map((layer) => layer.id)).toEqual(['upper'])
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().stamps[0]?.layers.map((layer) => layer.id)).toEqual([
      'floor',
      'upper',
    ])
  })
})
