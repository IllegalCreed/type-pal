// @vitest-environment jsdom
import type { SceneDef, StampTemplate } from '@type-pal/content'
import type { ProjectMap, RleFrame } from '@type-pal/reforge'
import {
  buildBlankProjectMap,
  buildProjectMapLayer,
  insertProjectMapLayer,
  paintProjectMapCollision,
  paintProjectMapTiles,
  projectMapStampPlacements,
  withProjectMapStampPlacements,
} from '@type-pal/reforge'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { MoveProjectMapLayerCommand, UpdateProjectMapLayerCommand } from '../core/commands.js'
import type { EditorState } from '../core/edit-session.js'
import { EditSession } from '../core/edit-session.js'
import type { EditorDerivedStatus } from '../core/editor-derived-contract.js'
import {
  buildProjectReferenceSnapshot,
  createProjectReferenceIndex,
  createProjectReferenceSource,
  type ProjectReferenceIndex,
} from '../core/project-reference.js'
import { verifyInspectorTabs } from './inspector-tabs-test-utils.js'
import { MapMode, mapLayerVisualToStorageIndex } from './MapMode.js'

const stampMiniPreviewRender = vi.hoisted(() => vi.fn())

vi.mock('@type-pal/reforge', async (importOriginal) => {
  const original = await importOriginal<typeof import('@type-pal/reforge')>()
  return {
    ...original,
    bakeFrame: vi.fn(() => document.createElement('canvas')),
    renderSceneFrame: vi.fn(),
  }
})

vi.mock('./map-selection-overlay.js', () => ({ drawMapSelectionOverlay: vi.fn() }))
vi.mock('./stamp-placement-overlay.js', () => ({ drawStampPlacementOverlay: vi.fn() }))
vi.mock('./stamp-placement-selection-overlay.js', () => ({
  drawStampPlacementSelectionOverlay: vi.fn(),
}))
vi.mock('./StampPreviewCanvas.js', () => ({
  StampMiniPreview: (props: { template: StampTemplate }) => {
    stampMiniPreviewRender(props.template.id)
    return <canvas data-stamp-preview={props.template.id} />
  },
}))

vi.mock('./scene-stage.js', async (importOriginal) => {
  const original = await importOriginal<typeof import('./scene-stage.js')>()
  const React = await import('react')
  const opaque = new Uint8Array(32 * 16).fill(1)
  const frame: RleFrame = {
    width: 32,
    height: 16,
    pixels: new Uint8Array(32 * 16),
    opaque,
  }
  return {
    ...original,
    drawGridBlocked: vi.fn(),
    mapBoxOf: vi.fn(() => ({ minX: 0, minY: 0, maxX: 640, maxY: 480 })),
    useStageSize: vi.fn(() => ({ w: 640, h: 480 })),
    useSceneAssets: (options: { mapId: string; projectMaps?: Record<string, ProjectMap> }) => {
      const loadedRef = React.useRef({
        renderer: {} as never,
        map: options.projectMaps?.[options.mapId] as ProjectMap,
        spritesByNum: new Map(),
        tiles: new Map([[1, frame]]),
        tilesets: new Map([['tiles', new Map([[1, frame]])]]),
        palette: {
          colors: Array.from({ length: 256 }, () => [0, 0, 0] as [number, number, number]),
          cycles: [],
        },
      })
      loadedRef.current.map = options.projectMaps?.[options.mapId] as ProjectMap
      return { status: 'ready' as const, err: '', loadedRef }
    },
    useViewZoomPan: (options: { initial: { zoom: number; panX: number; panY: number } }) => {
      const [view, setView] = React.useState(options.initial)
      const viewRef = React.useRef(view)
      viewRef.current = view
      return { view, viewRef, setView }
    },
  }
})

const mountedRoots: { root: Root; host: HTMLDivElement }[] = []

function fixtureMap(): ProjectMap {
  let map = buildBlankProjectMap(2, 2, 'tiles')
  map = paintProjectMapTiles(map, [
    { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
  ])
  map = insertProjectMapLayer(map, buildProjectMapLayer(map, 'objects', '上层'))
  return paintProjectMapTiles(map, [
    { layerId: 'objects', row: 0, col: 0, tileId: 1, tilesetId: 'tiles', height: 2 },
  ])
}

function stampTemplate(): StampTemplate {
  return {
    id: 'tree-house',
    name: '树屋',
    category: '建筑',
    origin: 'authored',
    anchor: { row: 0, col: 0 },
    width: 1,
    height: 1,
    tilesetRefs: ['tiles'],
    layers: [
      {
        id: 'ground-slot',
        name: '地面槽',
        tiles: [[1], [null]],
        sources: [[0], [null]],
      },
      {
        id: 'object-slot',
        name: '物件槽',
        tiles: [[null], [1]],
        sources: [[null], [0]],
        heights: [[0], [2]],
      },
    ],
    collision: [[null], [0]],
  }
}

function stampTemplates(count: number): StampTemplate[] {
  return Array.from({ length: count }, (_, index) => ({
    ...stampTemplate(),
    id: `tree-house-${index.toString().padStart(4, '0')}`,
    name: `树屋 ${index.toString().padStart(4, '0')}`,
  }))
}

function editorState(map: ProjectMap, stamps: StampTemplate[] = []): EditorState {
  return {
    manifest: { content: {} } as never,
    scenes: [],
    sceneIndex: { version: 1, scenes: [] },
    actors: [],
    skills: [],
    levelUp: {},
    items: [],
    locale: {},
    sprites: [],
    battleSprites: [],
    maps: { 'map-a': map },
    mapIndex: {
      version: 1,
      maps: [{ id: 'map-a', name: '测试地图', path: 'content/maps/map-a.json' }],
    },
    tilesets: [],
    tilesetBlobs: {},
    assetCatalog: { version: 1, assets: {} },
    assetBlobs: {},
    stamps,
    scriptChunks: {},
  } as EditorState
}

async function mountMapMode(
  options: {
    stamps?: StampTemplate[]
    map?: ProjectMap
    referenceSelectedMap?: boolean
    currentReferenceSelectedMap?: boolean
    currentReferenceError?: string
    referenceStatus?: EditorDerivedStatus
    omitReferenceIndex?: boolean
    tilesets?: readonly import('@type-pal/reforge').TilesetDef[]
  } = {},
): Promise<{
  host: HTMLDivElement
  canvas: HTMLCanvasElement
  session: EditSession
  onWorkspaceNotice: ReturnType<typeof vi.fn>
  onRequestInspectorOpen: ReturnType<typeof vi.fn>
  rerenderWithSession: (session: EditSession, stamps?: StampTemplate[]) => Promise<void>
  rerenderWithReferenceStatus: (status: EditorDerivedStatus) => Promise<void>
}> {
  const map = options.map ?? fixtureMap()
  const state = editorState(map, options.stamps ?? [])
  const session = new EditSession(state)
  const scene = {
    id: 's',
    mapId: 'map-a',
    entry: { col: 0, row: 0, height: 0 },
    entities: [],
  } as unknown as SceneDef
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const onWorkspaceNotice = vi.fn()
  const onRequestInspectorOpen = vi.fn()
  let referenceStatus = options.referenceStatus ?? 'current'
  mountedRoots.push({ root, host })
  const mapReferenceIndex = (referenced: boolean): ProjectReferenceIndex =>
    createProjectReferenceIndex(
      buildProjectReferenceSnapshot(
        referenced
          ? [
              {
                target: { kind: 'map', id: 'map-a' },
                source: createProjectReferenceSource(
                  { kind: 'scene', id: scene.id },
                  `场景 ${scene.id}`,
                  { deletedWith: [{ kind: 'scene', id: scene.id }] },
                ),
                relation: { kind: 'scene-map' },
                where: `scenes.${scene.id}.mapId`,
                locator: { kind: 'object', object: { kind: 'scene', id: scene.id } },
                deletePolicy: 'replace-suggest',
              },
            ]
          : [],
      ),
    )
  const renderMode = (renderSession: EditSession, renderStamps: StampTemplate[]) => {
    const renderState = renderSession.getState()
    const referenceIndex = mapReferenceIndex(options.referenceSelectedMap !== false)
    const currentReferenceIndex = mapReferenceIndex(
      options.currentReferenceSelectedMap ?? options.referenceSelectedMap !== false,
    )
    root.render(
      <MapMode
        scene={scene}
        session={renderSession}
        assetBase={{} as never}
        assetCatalog={{ version: 1, assets: {} }}
        assetReader={{} as never}
        projectMaps={renderState.maps}
        mapIndex={renderState.mapIndex}
        selectedMapId="map-a"
        onSelectMap={vi.fn()}
        referenceIndex={options.omitReferenceIndex ? undefined : referenceIndex}
        referenceStatus={referenceStatus}
        getCurrentReferenceIndex={() => {
          if (options.currentReferenceError) throw new Error(options.currentReferenceError)
          return currentReferenceIndex
        }}
        onOpenReference={vi.fn()}
        tilesets={
          options.tilesets ?? [
            { id: 'tiles', name: '测试瓦片', category: 'test', asset: 'tileset.test' },
          ]
        }
        stamps={renderStamps}
        onRequestInspectorOpen={onRequestInspectorOpen}
        onWorkspaceNotice={onWorkspaceNotice}
      />,
    )
  }
  await act(async () => {
    renderMode(session, options.stamps ?? [])
  })
  return {
    host,
    canvas: host.querySelector<HTMLCanvasElement>('[aria-label="地图内容编辑画布"]')!,
    session,
    onWorkspaceNotice,
    onRequestInspectorOpen,
    rerenderWithSession: async (nextSession, nextStamps = nextSession.getState().stamps) => {
      await act(async () => renderMode(nextSession, nextStamps))
    },
    rerenderWithReferenceStatus: async (status) => {
      referenceStatus = status
      await act(async () => renderMode(session, session.getState().stamps))
    },
  }
}

function button(host: HTMLElement, text: string): HTMLButtonElement {
  const result = [...host.querySelectorAll<HTMLButtonElement>('button')].find((candidate) =>
    candidate.textContent?.includes(text),
  )
  if (!result) throw new Error(`未找到按钮: ${text}`)
  return result
}

async function chooseToolOption(
  host: HTMLElement,
  label: string,
  optionLabel: string,
): Promise<void> {
  const trigger = host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!
  await act(async () => trigger.click())
  const listbox = document.getElementById(trigger.getAttribute('aria-controls')!)!
  const option = [...listbox.querySelectorAll<HTMLButtonElement>('[role="option"]')].find(
    (candidate) => candidate.getAttribute('aria-label') === optionLabel,
  )!
  await act(async () => option.click())
}

async function openSelectionMenu(host: HTMLElement): Promise<HTMLElement> {
  const canvas = host.querySelector<HTMLCanvasElement>('[data-map-canvas="true"]')!
  await act(async () =>
    canvas.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        button: 2,
        clientX: 24,
        clientY: 24,
      }),
    ),
  )
  const menu = host.querySelector<HTMLElement>('[role="menu"][aria-label="地图选区操作"]')
  if (!menu) throw new Error('未找到地图选区右键菜单')
  return menu
}

async function runSelectionCommand(host: HTMLElement, text: string): Promise<void> {
  const menu = await openSelectionMenu(host)
  await act(async () => button(menu, text).click())
}

function inspectorTab(host: HTMLElement, text: string): HTMLButtonElement {
  const result = [
    ...host.querySelectorAll<HTMLButtonElement>(
      '[role="tablist"][aria-label="地图右侧面板"] [role="tab"]',
    ),
  ].find((candidate) => candidate.textContent?.trim() === text)
  if (!result) throw new Error(`未找到地图右栏 Tab: ${text}`)
  return result
}

function pointer(
  target: HTMLCanvasElement,
  type: 'click' | 'dblclick' | 'pointerdown' | 'pointermove' | 'pointerup',
  options: {
    altKey?: boolean
    shiftKey?: boolean
    ctrlKey?: boolean
    metaKey?: boolean
    clientX?: number
    clientY?: number
  } = {},
): void {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    button: 0,
    clientX: options.clientX ?? 1,
    clientY: options.clientY ?? 1,
    altKey: options.altKey,
    shiftKey: options.shiftKey,
    ctrlKey: options.ctrlKey,
    metaKey: options.metaKey,
  })
  Object.defineProperty(event, 'pointerId', { value: 7 })
  target.dispatchEvent(event)
}

async function setInputValue(element: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    setter.call(element, value)
    element.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

function placementMap(two = false): ProjectMap {
  let map: ProjectMap = fixtureMap()
  map = paintProjectMapCollision(map, [
    { row: 0, col: 0, value: 0 },
    { row: 2, col: 0, value: 1 },
  ])
  if (two)
    map = paintProjectMapTiles(map, [
      { layerId: 'floor', row: 2, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
      { layerId: 'objects', row: 2, col: 0, tileId: 1, tilesetId: 'tiles', height: 2 },
    ])
  return withProjectMapStampPlacements(map, [
    {
      id: 'tree-a',
      sourceStampId: 'tree-house',
      sourceStampName: '树屋 A',
      anchor: { row: 0, col: 0 },
      visualSlots: [
        { layerId: 'floor', row: 0, col: 0 },
        { layerId: 'objects', row: 0, col: 0 },
      ],
      gridPoints: [{ row: 0, col: 0 }],
    },
    ...(two
      ? [
          {
            id: 'tree-b',
            sourceStampId: 'tree-house',
            sourceStampName: '树屋 B',
            anchor: { row: 2, col: 0 },
            visualSlots: [
              { layerId: 'floor', row: 2, col: 0 },
              { layerId: 'objects', row: 2, col: 0 },
            ],
            gridPoints: [{ row: 2, col: 0 }],
          },
        ]
      : []),
  ])
}

function placementMapWithTwoFloorMembers(): ProjectMap {
  let map = placementMap()
  map = paintProjectMapTiles(map, [
    { layerId: 'floor', row: 0, col: 1, tileId: 4, tilesetId: 'tiles', height: 0 },
  ])
  const [placement] = projectMapStampPlacements(map)
  return withProjectMapStampPlacements(map, [
    {
      ...placement!,
      visualSlots: [...placement!.visualSlots, { layerId: 'floor', row: 0, col: 1 }],
    },
  ])
}

function splitFillPlacementMap(): ProjectMap {
  let map: ProjectMap = buildBlankProjectMap(2, 2, 'tiles')
  map = paintProjectMapTiles(map, [
    { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
    { layerId: 'floor', row: 1, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
    { layerId: 'floor', row: 2, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
  ])
  return withProjectMapStampPlacements(map, [
    {
      id: 'split',
      sourceStampName: '分离成员',
      anchor: { row: 0, col: 0 },
      visualSlots: [
        { layerId: 'floor', row: 0, col: 0 },
        { layerId: 'floor', row: 2, col: 0 },
      ],
      gridPoints: [],
    },
  ])
}

async function selectFloor(host: HTMLElement, canvas: HTMLCanvasElement): Promise<void> {
  await act(async () => button(host, '选择').click())
  await act(async () => {
    pointer(canvas, 'pointerdown')
    pointer(canvas, 'pointerup')
  })
}

async function activateStamp(host: HTMLElement): Promise<void> {
  const drawTab = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
    (candidate) => candidate.textContent?.trim() === '绘制',
  )!
  await act(async () => drawTab.click())
  await act(async () => host.querySelector<HTMLButtonElement>('.map-stamp-card')?.click())
}

beforeEach(() => {
  ;(
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn(),
  })
  Object.defineProperty(HTMLCanvasElement.prototype, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 640,
      bottom: 480,
      width: 640,
      height: 480,
      toJSON: () => ({}),
    }),
  })
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value(this: HTMLCanvasElement) {
      return {
        canvas: this,
        clearRect: vi.fn(),
        drawImage: vi.fn(),
        setTransform: vi.fn(),
        save: vi.fn(),
        restore: vi.fn(),
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        closePath: vi.fn(),
        stroke: vi.fn(),
      }
    },
  })
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    },
  })
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.removeAttribute('open')
    },
  })
  Object.defineProperty(HTMLCanvasElement.prototype, 'setPointerCapture', {
    configurable: true,
    value: vi.fn(),
  })
  Object.defineProperty(HTMLCanvasElement.prototype, 'releasePointerCapture', {
    configurable: true,
    value: vi.fn(),
  })
})

afterEach(async () => {
  while (mountedRoots.length) {
    const mounted = mountedRoots.pop()!
    await act(async () => mounted.root.unmount())
    mounted.host.remove()
  }
  vi.clearAllMocks()
})

describe('MapMode 地图内容选择交互', () => {
  test('顶部优先的可视图层索引严格映射到反向 canonical 存储索引', () => {
    expect([0, 1, 2].map((visualIndex) => mapLayerVisualToStorageIndex(3, visualIndex))).toEqual([
      2, 1, 0,
    ])
  })
  test('地图目录搜索覆盖命中、空结果与清空恢复，且不会偷换当前地图', async () => {
    const mounted = await mountMapMode()
    const nextState = editorState(fixtureMap())
    nextState.maps['map-b'] = fixtureMap()
    nextState.mapIndex = {
      version: 1,
      maps: [
        { id: 'map-a', name: '第一张地图', path: 'content/maps/map-a.json' },
        { id: 'map-b', name: '第二张地图', path: 'content/maps/map-b.json' },
      ],
    }
    await mounted.rerenderWithSession(new EditSession(nextState))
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

  test('共享 Inspector Tab 完整键盘合同仍触发原有打开与组合按需访问副作用', async () => {
    const { host, onRequestInspectorOpen } = await mountMapMode({ stamps: [stampTemplate()] })
    await verifyInspectorTabs(host, '地图右侧面板', ['属性', '绘制', '引用 1'])
    expect(onRequestInspectorOpen).toHaveBeenCalled()
    expect(host.querySelector('[aria-label="搜索地图组合"]')).not.toBeNull()
  })

  test('地图与选中图层使用同级 Inspector 分区', async () => {
    const { host } = await mountMapMode()
    const sections = [
      ...host.querySelectorAll<HTMLElement>('.map-properties-section > .ds-inspector-section'),
    ]

    expect(sections.map((section) => section.querySelector('h2')?.textContent)).toEqual([
      '地图',
      '选中图层',
    ])
    expect(sections[0]?.querySelector('[aria-label="地图名称"]')).not.toBeNull()
    expect(sections[1]?.querySelector('[aria-label="图层名称"]')).not.toBeNull()
    expect(host.querySelector('.map-properties-section .in')).toBeNull()
    expect(host.querySelectorAll('.map-properties-section .ds-input--compact')).toHaveLength(4)
  })

  test('右栏三 Tab 关联完整且键盘循环，切换不改地图、选区或组合筛选状态', async () => {
    const { host, canvas, session } = await mountMapMode({ stamps: [stampTemplate()] })
    await selectFloor(host, canvas)
    const beforeMap = session.getState().maps['map-a']
    const tabs = [
      ...host.querySelectorAll<HTMLButtonElement>(
        '[role="tablist"][aria-label="地图右侧面板"] [role="tab"]',
      ),
    ]
    expect(tabs.map((tab) => tab.textContent?.trim())).toEqual(['属性', '绘制', '引用 1'])
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1])
    for (const tab of tabs) {
      const panel = document.getElementById(tab.getAttribute('aria-controls')!)
      expect(panel).not.toBeNull()
      expect(panel?.getAttribute('aria-labelledby')).toBe(tab.id)
    }

    await act(async () => {
      tabs[0]?.focus()
      tabs[0]?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
      )
    })
    expect(document.activeElement).toBe(tabs[1])
    expect(tabs[1]?.getAttribute('aria-selected')).toBe('true')
    expect(host.querySelectorAll('.tile-picker-item')).toHaveLength(1)
    expect(host.querySelector('.map-stamp-palette')).not.toBeNull()

    const search = host.querySelector<HTMLInputElement>('[aria-label="搜索地图组合"]')!
    await setInputValue(search, '树')
    expect(host.querySelectorAll('.map-stamp-card')).toHaveLength(1)

    await act(async () => {
      tabs[1]?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }),
      )
    })
    expect(document.activeElement).toBe(tabs[2])
    expect(host.querySelector('.map-references-panel .ds-reference-panel')).not.toBeNull()
    expect(host.querySelector('.map-properties-panel .ds-reference-panel')).toBeNull()
    await act(async () => tabs[0]?.click())
    expect(host.querySelector('.map-selection-head')).not.toBeNull()
    await act(async () => tabs[1]?.click())
    expect(host.querySelector<HTMLInputElement>('[aria-label="搜索地图组合"]')?.value).toBe('树')
    expect(session.getState().maps['map-a']).toBe(beforeMap)
    expect(session.getMapRevision('map-a')).toBe(0)
    expect(session.isDirty()).toBe(false)
    expect(button(host, '选择').getAttribute('aria-pressed')).toBe('true')
  })

  test('右栏选择组合即进入直接放置态，不出现映射或确认面板', async () => {
    const { host } = await mountMapMode({ stamps: [stampTemplate()] })
    expect(
      [...host.querySelectorAll('button')].some((candidate) =>
        candidate.textContent?.includes('放置组合'),
      ),
    ).toBe(false)
    expect(inspectorTab(host, '属性').getAttribute('aria-selected')).toBe('true')

    await activateStamp(host)
    expect(host.querySelector('.map-stamp-card[aria-pressed="true"]')).not.toBeNull()
    expect(host.querySelector('.stamp-placement-inspector')).toBeNull()
    expect(host.querySelector('.stamp-mapping-list')).toBeNull()
    await act(async () => button(host, '笔刷').click())
    await act(async () => inspectorTab(host, '属性').click())
    expect(inspectorTab(host, '属性').getAttribute('aria-selected')).toBe('true')
    expect(inspectorTab(host, '绘制').getAttribute('aria-selected')).toBe('false')

    await activateStamp(host)
    expect(inspectorTab(host, '绘制').getAttribute('aria-selected')).toBe('true')
    expect(host.querySelector('.map-stamp-card[aria-pressed="true"]')).not.toBeNull()
    expect(host.querySelector('.stamp-placement-inspector')).toBeNull()
  })

  test('工具栏只保留主工具，选区命令进入右键菜单，画布显示进入视图菜单', async () => {
    const { host } = await mountMapMode()
    const optionGroup = (label: string): HTMLFieldSetElement | undefined =>
      [...host.querySelectorAll<HTMLFieldSetElement>('fieldset.map-inline-option')].find(
        (candidate) => candidate.querySelector('legend')?.textContent === label,
      )
    expect(optionGroup('选择工具选项')).toBeUndefined()
    expect(optionGroup('碰撞工具选项')).toBeUndefined()
    expect(host.querySelector('.map-transform-tools')).toBeNull()
    expect(host.querySelector('[role="menubar"][aria-label="画布显示"]')).not.toBeNull()
    expect(host.querySelector('[aria-label="笔刷面积"]')).toBeNull()
    expect(host.querySelector('[aria-label="绘制高度"]')).toBeNull()

    const contextMenu = await openSelectionMenu(host)
    expect(contextMenu.textContent).toContain('复制')
    expect(contextMenu.textContent).toContain('移动')
    expect(contextMenu.textContent).not.toContain('包含碰撞')

    await act(async () => button(host, '选择').click())
    expect(optionGroup('选择工具选项')?.textContent).toContain('跨层')
    expect(optionGroup('选择工具选项')?.textContent).toContain('包含碰撞')
    const includeCollision = [...host.querySelectorAll<HTMLLabelElement>('.ds-check-label')]
      .find((label) => label.textContent?.includes('包含碰撞'))
      ?.querySelector<HTMLInputElement>('input')
    expect(includeCollision?.checked).toBe(false)
    await act(async () => includeCollision?.click())
    expect(includeCollision?.checked).toBe(true)
    expect((await openSelectionMenu(host)).textContent).not.toContain('包含碰撞')
    expect(includeCollision?.checked).toBe(true)
    await act(async () => button(host, '碰撞').click())
    expect(optionGroup('选择工具选项')).toBeUndefined()
    expect(optionGroup('碰撞工具选项')?.textContent).toContain('标记')
    expect(optionGroup('碰撞工具选项')?.textContent).toContain('清除')
    await act(async () => button(host, '笔刷').click())
    expect(optionGroup('碰撞工具选项')).toBeUndefined()
    expect(host.querySelector('[aria-label="笔刷面积"]')).not.toBeNull()
    expect(host.querySelector('[aria-label="绘制高度"]')).not.toBeNull()
    await act(async () => button(host, '矩形').click())
    expect(host.querySelector('[aria-label="笔刷面积"]')).toBeNull()
    expect(host.querySelectorAll('[aria-label="绘制高度"]')).toHaveLength(1)
    await act(async () => button(host, '填充').click())
    expect(host.querySelector('[aria-label="笔刷面积"]')).toBeNull()
    expect(host.querySelectorAll('[aria-label="绘制高度"]')).toHaveLength(1)
    expect(host.querySelector('[role="combobox"][aria-label="绘制高度"]')).toBeNull()
    const paintHeight = host.querySelector<HTMLButtonElement>('[aria-label="绘制高度"]')!
    expect(paintHeight.textContent).toBe('H0')
    expect(paintHeight.querySelector('i')).toBeNull()
    await act(async () => button(host, '擦除').click())
    expect(host.querySelector('[aria-label="绘制高度"]')).toBeNull()
  })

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

  test('左侧承载层高控件，瓦片/组合在右栏绘制页上下挂载，中央画布无 DOM 遮挡', async () => {
    const { host, canvas } = await mountMapMode({ stamps: [stampTemplate()] })
    const viewport = host.querySelector<HTMLElement>('.viewport')!
    const paintContext = host.querySelector<HTMLElement>('.map-paint-context')!
    const outliner = paintContext.closest<HTMLElement>('.map-outliner')!
    const layerStack = paintContext.closest<HTMLElement>('.layer-stack-controls')!
    expect(outliner).not.toBeNull()
    expect(outliner.lastElementChild).toBe(layerStack)
    expect(layerStack.lastElementChild).toBe(paintContext)
    expect(paintContext.textContent).toContain('绘制层级')
    expect(viewport.querySelector('.map-paint-context')).toBeNull()
    expect(viewport.querySelector('.canvas-note')).toBeNull()
    expect(viewport.querySelector('.map-transform-bar')).toBeNull()
    expect(viewport.querySelector('.map-candidate-menu')).toBeNull()
    expect(viewport.querySelector('.map-canvas-context-menu')).toBeNull()
    expect(viewport.firstElementChild?.tagName).toBe('CANVAS')
    expect(viewport.querySelectorAll('.map-viewport-status')).toHaveLength(3)
    expect(viewport.querySelector('.map-viewport-status--coordinate')?.textContent).toBe('R— · C—')
    await act(async () => pointer(canvas, 'pointermove', { clientX: 1, clientY: 1 }))
    expect(viewport.querySelector('.map-viewport-status--coordinate')?.textContent).toMatch(
      /^R\d+ · C\d+$/,
    )
    expect(host.querySelectorAll('.tile-picker-item')).toHaveLength(0)
    expect(host.querySelector('.map-stamp-palette')).toBeNull()

    await act(async () => inspectorTab(host, '绘制').click())
    const tilePalette = host.querySelector('.map-inspector .tile-palette-picker')!
    expect(tilePalette.querySelector(':scope > .ds-select')).not.toBeNull()
    expect(tilePalette.querySelector(':scope > .tile-picker-grid')).not.toBeNull()
    expect(host.querySelector('.map-outliner .tile-picker-grid')).toBeNull()
    expect(host.querySelector('.map-inspector .map-stamp-palette')).not.toBeNull()
    const sections = [...host.querySelectorAll<HTMLElement>('.map-draw-section')]
    expect(sections.map((section) => section.querySelector('.pane-h')?.textContent)).toEqual([
      expect.stringContaining('瓦片'),
      expect.stringContaining('组合'),
    ])
    expect(host.textContent).not.toContain('图章')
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

  test('600 个组合只挂载首批 60 个，真实画布 hover 不重渲染缩略图', async () => {
    const { host, canvas } = await mountMapMode({ stamps: stampTemplates(600) })
    await act(async () => inspectorTab(host, '绘制').click())
    expect(host.querySelectorAll('.map-stamp-card')).toHaveLength(60)
    expect(host.querySelectorAll('[data-stamp-preview]')).toHaveLength(60)

    await act(async () => host.querySelector<HTMLButtonElement>('.map-stamp-card')!.click())
    const renderCount = stampMiniPreviewRender.mock.calls.length
    await act(async () => {
      for (let index = 0; index < 300; index++)
        pointer(canvas, 'pointermove', {
          clientX: 1 + (index % 20) * 16,
          clientY: 1 + (index % 12) * 8,
        })
    })
    expect(host.querySelectorAll('.map-stamp-card')).toHaveLength(60)
    expect(stampMiniPreviewRender).toHaveBeenCalledTimes(renderCount)
  })

  test('候选与变换自动回到右侧属性，不在画布内生成浮层', async () => {
    const { host, canvas, onRequestInspectorOpen } = await mountMapMode()
    await act(async () => inspectorTab(host, '绘制').click())
    await selectFloor(host, canvas)
    await runSelectionCommand(host, '复制')
    await runSelectionCommand(host, '粘贴')
    expect(inspectorTab(host, '属性').getAttribute('aria-selected')).toBe('true')
    expect(host.querySelector('.map-properties-panel .map-transform-bar')).not.toBeNull()
    expect(host.querySelector('.viewport .map-transform-bar')).toBeNull()
    expect(onRequestInspectorOpen).toHaveBeenCalled()

    await act(async () => button(host, '平移').click())
    await act(async () => inspectorTab(host, '绘制').click())
    await act(async () => button(host, '选择').click())
    await act(async () => {
      pointer(canvas, 'pointerdown', { altKey: true })
      pointer(canvas, 'pointerup', { altKey: true })
      pointer(canvas, 'click', { altKey: true })
      await new Promise((resolve) => window.setTimeout(resolve, 0))
    })
    expect(inspectorTab(host, '属性').getAttribute('aria-selected')).toBe('true')
    expect(host.querySelector('.map-properties-panel .map-candidate-menu')).not.toBeNull()
    expect(host.querySelector('.viewport .map-candidate-menu')).toBeNull()
  })

  test('点击成员选择完整放置组，Enter/Esc 两级进退，解组保留矩阵且可撤销', async () => {
    const map = placementMap()
    const { host, canvas, session } = await mountMapMode({ map, stamps: [stampTemplate()] })
    await act(async () => button(host, '选择').click())
    await act(async () => pointer(canvas, 'pointerdown'))
    expect(host.querySelector('.stamp-group-selection-head')?.textContent).toContain('2 个视觉成员')
    expect(host.querySelector('.stamp-group-summary')?.textContent).toContain('tree-a')
    expect(host.querySelector('.map-content-selection-preview')?.textContent).toContain(
      '所选组合 · 树屋 A',
    )
    expect(host.querySelector('.map-content-selection-preview canvas')).not.toBeNull()

    await act(async () =>
      canvas.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
      ),
    )
    expect(host.querySelector('.stamp-group-selection-head.editing')?.textContent).toContain(
      'Esc 退出组内',
    )
    await act(async () =>
      canvas.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      ),
    )
    expect(host.querySelector('.stamp-group-selection-head.editing')).toBeNull()
    expect(host.querySelector('.stamp-group-selection-head')).not.toBeNull()
    await act(async () =>
      canvas.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      ),
    )
    expect(host.querySelector('.stamp-group-selection-head')).toBeNull()

    await act(async () => pointer(canvas, 'pointerdown'))
    const beforeLayers = session.getState().maps['map-a']!.layers
    const beforeCollision = session.getState().maps['map-a']!.collision
    await act(async () => button(host, '解组（保留地图内容）').click())
    const ungrouped = session.getState().maps['map-a']!
    expect(ungrouped.version).toBe(4)
    expect(ungrouped.layers).toBe(beforeLayers)
    expect(ungrouped.collision).toBe(beforeCollision)
    await act(async () => session.undo())
    expect(projectMapStampPlacements(session.getState().maps['map-a']!)[0]?.id).toBe('tree-a')
  })

  test('Ctrl 对完整放置组追加或移除，相邻同款按 placementId 不串组', async () => {
    const { host, canvas } = await mountMapMode({ map: placementMap(true) })
    await act(async () => button(host, '选择').click())
    await act(async () => pointer(canvas, 'pointerdown', { clientX: 1, clientY: 1 }))
    await act(async () =>
      pointer(canvas, 'pointerdown', { clientX: 1, clientY: 17, ctrlKey: true }),
    )
    expect(host.querySelector('.stamp-group-selection-head')?.textContent).toContain('2 组')
    await act(async () => pointer(canvas, 'pointerdown', { clientX: 1, clientY: 1, ctrlKey: true }))
    expect(host.querySelector('.stamp-group-selection-head')?.textContent).toContain('1 组')
    expect(host.querySelector('.stamp-group-summary')?.textContent).toContain('tree-b')
  })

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

  test('整组删除走单条原子命令；整组剪切只提示使用移动且零写', async () => {
    const map = paintProjectMapCollision(placementMap(), [{ row: 0, col: 0, value: 6 }])
    const { host, canvas, session, onWorkspaceNotice } = await mountMapMode({ map })
    const before = session.getState().maps['map-a']!
    await act(async () => button(host, '选择').click())
    await act(async () => pointer(canvas, 'pointerdown'))
    await runSelectionCommand(host, '剪切')
    expect(session.getState().maps['map-a']).toBe(before)
    expect(session.getMapRevision('map-a')).toBe(0)
    expect(onWorkspaceNotice).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'error', message: expect.stringContaining('请使用“移动”') }),
    )

    await runSelectionCommand(host, '删除')
    const deleted = session.getState().maps['map-a']!
    expect(session.getMapRevision('map-a')).toBe(1)
    expect(projectMapStampPlacements(deleted)).toEqual([])
    expect(deleted.layers[0]?.tiles[0]?.[0]).toBeNull()
    expect(deleted.layers[1]?.tiles[0]?.[0]).toBeNull()
    expect(deleted.layers[1]?.heights?.[0]?.[0] ?? 0).toBe(0)
    expect(deleted.collision[0]?.[0]).toBe(0)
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

  test('组内编辑与整组变换互斥，按钮和 Inspector 都不能制造交叉状态', async () => {
    const { host, canvas, session } = await mountMapMode({ map: placementMap() })
    const before = session.getState().maps['map-a']!
    await act(async () => button(host, '选择').click())
    await act(async () => pointer(canvas, 'pointerdown'))
    await act(async () => button(host, '进入组内编辑').click())

    const menu = await openSelectionMenu(host)
    for (const label of ['复制', '剪切', '移动', '重复', '删除'])
      expect(button(menu, label).disabled).toBe(true)
    expect(session.getState().maps['map-a']).toBe(before)

    await act(async () => button(host, '退出组内').click())
    await runSelectionCommand(host, '移动')
    expect(button(host, '进入组内编辑').disabled).toBe(true)
    expect(button(host, '解组（保留地图内容）').disabled).toBe(true)
    expect(host.querySelector('.map-selection-warning')?.textContent).toContain('正在预览组合变换')
    expect(session.getMapRevision('map-a')).toBe(0)
  })

  test('Alt 对同组跨层命中去重；hidden 不命中、locked 仅能显式选为只读整组', async () => {
    const { host, canvas } = await mountMapMode({ map: placementMap() })
    await act(async () => button(host, '选择').click())
    const rows = [...host.querySelectorAll<HTMLElement>('.map-layer-row')]
    const floor = rows.find((row) => row.textContent?.includes('地板'))!
    const objects = rows.find((row) => row.textContent?.includes('上层'))!
    await act(async () =>
      floor.querySelector<HTMLButtonElement>('[aria-label="图层锁定：地板"]')?.click(),
    )
    await act(async () =>
      objects.querySelector<HTMLButtonElement>('[aria-label="图层可见：上层"]')?.click(),
    )

    await act(async () => {
      pointer(canvas, 'pointerdown')
      pointer(canvas, 'pointerup')
    })
    expect(host.querySelector('.stamp-group-selection-head')).toBeNull()
    await act(async () => {
      pointer(canvas, 'pointerdown', { altKey: true })
      pointer(canvas, 'pointerup', { altKey: true })
      pointer(canvas, 'click', { altKey: true })
      await new Promise((resolve) => window.setTimeout(resolve, 0))
    })
    const options = host.querySelectorAll<HTMLButtonElement>('[role="option"]')
    expect(options).toHaveLength(1)
    expect(options[0]?.textContent).toContain('树屋 A')
    expect(options[0]?.textContent).toContain('整组')
    await act(async () => options[0]?.click())
    expect(host.querySelector('.stamp-group-selection-head')?.textContent).toContain('2 个视觉成员')
    expect(host.querySelector('.map-selection-warning')?.textContent).toContain('隐藏或锁定')
  })

  test('双击 fresh placement hit 直接进入组内，不依赖上一次 selection render', async () => {
    const { host, canvas } = await mountMapMode({ map: placementMap() })
    await act(async () => button(host, '选择').click())
    await act(async () => pointer(canvas, 'dblclick'))
    expect(host.querySelector('.stamp-group-selection-head.editing')).not.toBeNull()
  })

  test('组内双击其他放置组不会绕过隔离切换编辑目标', async () => {
    const { host, canvas, onWorkspaceNotice } = await mountMapMode({ map: placementMap(true) })
    await act(async () => button(host, '选择').click())
    await act(async () => pointer(canvas, 'dblclick', { clientX: 1, clientY: 1 }))
    expect(host.querySelector('.stamp-group-selection-head.editing')?.textContent).toContain(
      '树屋 A',
    )

    await act(async () => pointer(canvas, 'dblclick', { clientX: 1, clientY: 17 }))
    expect(host.querySelector('.stamp-group-selection-head.editing')?.textContent).toContain(
      '树屋 A',
    )
    expect(host.querySelector('.stamp-group-selection-head.editing')?.textContent).not.toContain(
      '树屋 B',
    )
    expect(onWorkspaceNotice).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'error', message: expect.stringContaining('请先按 Esc') }),
    )
  })

  test('组内 cells 可单选当前层成员，Inspector 只修改该子选区，Ctrl+A 恢复全组', async () => {
    const { host, canvas, session } = await mountMapMode({
      map: placementMapWithTwoFloorMembers(),
    })
    await act(async () => button(host, '选择').click())
    await act(async () => pointer(canvas, 'dblclick', { clientX: 1, clientY: 1 }))
    expect(host.querySelector('.stamp-group-edit-summary')?.textContent).toContain(
      '当前层选中 2 个',
    )

    await act(async () => {
      pointer(canvas, 'pointerdown', { clientX: 33, clientY: 1 })
      pointer(canvas, 'pointerup', { clientX: 33, clientY: 1 })
    })
    expect(host.querySelector('.stamp-group-edit-summary')?.textContent).toContain(
      '当前层选中 1 个',
    )
    const tileInput = host.querySelector<HTMLInputElement>('[aria-label="组内当前层 tileId"]')!
    await act(async () => {
      tileInput.focus()
      tileInput.value = '9'
      tileInput.blur()
    })
    const edited = session.getState().maps['map-a']!
    expect(edited.layers[0]?.tiles[0]?.[0]).toBe(1)
    expect(edited.layers[0]?.tiles[0]?.[1]).toBe(9)
    expect(edited.layers[1]?.tiles[0]?.[0]).toBe(1)

    await act(async () =>
      canvas.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
      ),
    )
    expect(host.querySelector('.stamp-group-edit-summary')?.textContent).toContain(
      '当前层选中 1 个',
    )

    await act(async () =>
      canvas.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'a',
          ctrlKey: true,
          bubbles: true,
          cancelable: true,
        }),
      ),
    )
    expect(host.querySelector('.stamp-group-edit-summary')?.textContent).toContain(
      '当前层选中 2 个',
    )
  })

  test('活动层普通逻辑槽不被非活动层 placement 的透明逻辑命中劫持', async () => {
    let map: ProjectMap = fixtureMap()
    map = paintProjectMapTiles(map, [
      { layerId: 'objects', row: 0, col: 0, tileId: 9, tilesetId: 'tiles', height: 2 },
    ])
    map = withProjectMapStampPlacements(map, [
      {
        id: 'upper-only',
        sourceStampName: '透明上层组',
        anchor: { row: 0, col: 0 },
        visualSlots: [{ layerId: 'objects', row: 0, col: 0 }],
        gridPoints: [],
      },
    ])
    const { host, canvas } = await mountMapMode({ map })
    await act(async () => button(host, '选择').click())
    await act(async () => {
      pointer(canvas, 'pointerdown')
      pointer(canvas, 'pointerup')
    })
    expect(host.querySelector('.map-selection-head')).not.toBeNull()
    expect(host.querySelector('.stamp-group-selection-head')).toBeNull()
  })

  test('活动层普通不透明像素优先于非活动层 placement 的不透明像素', async () => {
    let map: ProjectMap = fixtureMap()
    map = withProjectMapStampPlacements(map, [
      {
        id: 'upper-opaque',
        sourceStampName: '上层不透明组',
        anchor: { row: 0, col: 0 },
        visualSlots: [{ layerId: 'objects', row: 0, col: 0 }],
        gridPoints: [],
      },
    ])
    const { host, canvas } = await mountMapMode({ map })
    await act(async () => button(host, '选择').click())
    await act(async () => {
      pointer(canvas, 'pointerdown')
      pointer(canvas, 'pointerup')
    })
    expect(host.querySelector('.map-selection-head')).not.toBeNull()
    expect(host.querySelector('.stamp-group-selection-head')).toBeNull()
  })

  test('活动层普通视觉命中优先于同坐标 placement collision ownership', async () => {
    let map: ProjectMap = fixtureMap()
    map = paintProjectMapTiles(map, [
      { layerId: 'objects', row: 2, col: 0, tileId: 1, tilesetId: 'tiles', height: 2 },
    ])
    map = withProjectMapStampPlacements(map, [
      {
        id: 'collision-owner',
        sourceStampName: '碰撞归组',
        anchor: { row: 2, col: 0 },
        visualSlots: [{ layerId: 'objects', row: 2, col: 0 }],
        gridPoints: [{ row: 0, col: 0 }],
      },
    ])
    const { host, canvas } = await mountMapMode({ map })
    await act(async () => button(host, '选择').click())
    await act(async () => {
      pointer(canvas, 'pointerdown')
      pointer(canvas, 'pointerup')
    })
    expect(host.querySelector('.map-selection-head')).not.toBeNull()
    expect(host.querySelector('.stamp-group-selection-head')).toBeNull()
  })

  test('活动层空视觉槽不会压住 placement collision 的直接整组选中', async () => {
    let map: ProjectMap = buildBlankProjectMap(2, 2, 'tiles')
    map = paintProjectMapTiles(map, [
      { layerId: 'floor', row: 2, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
    ])
    map = withProjectMapStampPlacements(map, [
      {
        id: 'collision-only-hit',
        sourceStampName: '远处视觉成员',
        anchor: { row: 2, col: 0 },
        visualSlots: [{ layerId: 'floor', row: 2, col: 0 }],
        gridPoints: [{ row: 0, col: 0 }],
      },
    ])
    const { host, canvas } = await mountMapMode({ map })
    await act(async () => button(host, '选择').click())
    await act(async () => {
      pointer(canvas, 'pointerdown')
      pointer(canvas, 'pointerup')
    })
    expect(host.querySelector('.stamp-group-selection-head')?.textContent).toContain('1 组')
    expect(host.querySelector('.stamp-group-summary')?.textContent).toContain('collision-only-hit')
  })

  test('切换到同 mapId / placementId 的另一项目会话会清空组选择与组内上下文', async () => {
    const { host, canvas, rerenderWithSession } = await mountMapMode({ map: placementMap() })
    await act(async () => button(host, '选择').click())
    await act(async () => pointer(canvas, 'dblclick'))
    expect(host.querySelector('.stamp-group-selection-head.editing')).not.toBeNull()

    const nextSession = new EditSession(editorState(placementMap()))
    await rerenderWithSession(nextSession)
    expect(host.querySelector('.stamp-group-selection-head')).toBeNull()
    expect(host.querySelector('.stamp-group-selection-head.editing')).toBeNull()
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

  test('组内 Alt 与普通剪贴板快捷键不能打开外部候选或变换', async () => {
    let map = placementMap(true)
    map = paintProjectMapTiles(map, [
      { layerId: 'floor', row: 0, col: 1, tileId: 1, tilesetId: 'tiles', height: 0 },
    ])
    const { host, canvas, onWorkspaceNotice } = await mountMapMode({ map })
    await act(async () => button(host, '选择').click())
    await act(async () => {
      pointer(canvas, 'pointerdown', { clientX: 33, clientY: 1 })
      pointer(canvas, 'pointerup', { clientX: 33, clientY: 1 })
    })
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
    await act(async () => pointer(canvas, 'pointerdown', { clientX: 1, clientY: 1 }))
    await act(async () =>
      canvas.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
      ),
    )
    expect(host.querySelector('.stamp-group-selection-head.editing')?.textContent).toContain(
      '树屋 A',
    )

    await act(async () => {
      pointer(canvas, 'pointerdown', { clientX: 1, clientY: 17, altKey: true })
      pointer(canvas, 'pointerup', { clientX: 1, clientY: 17, altKey: true })
      pointer(canvas, 'click', { clientX: 1, clientY: 17, altKey: true })
    })
    expect(host.querySelector('[role="dialog"]')).toBeNull()
    expect(host.querySelector('.stamp-group-selection-head.editing')?.textContent).toContain(
      '树屋 A',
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
    expect(host.querySelector('.map-transform-bar')).toBeNull()
    expect(host.querySelector('.stamp-group-selection-head.editing')?.textContent).toContain(
      '树屋 A',
    )
    expect(onWorkspaceNotice).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'error', message: expect.stringContaining('先按 Esc') }),
    )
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

    const nextSession = new EditSession(editorState(fixtureMap()))
    await rerenderWithSession(nextSession)
    expect(host.querySelector('.map-transform-bar')).toBeNull()
    expect(button(host, '平移').getAttribute('aria-pressed')).toBe('true')
    expect(button(await openSelectionMenu(host), '粘贴').disabled).toBe(true)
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

    const nextSession = new EditSession(editorState(fixtureMap()))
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

  test.each([
    '笔刷',
    '矩形',
    '填充',
    '擦除',
  ])('%s 命中组成员整笔零写并提示进入组内或解组', async (tool) => {
    const map = placementMap()
    const { host, canvas, session, onWorkspaceNotice } = await mountMapMode({ map })
    await act(async () => button(host, tool).click())
    const before = session.getState()
    await act(async () => {
      pointer(canvas, 'pointerdown')
      if (tool === '矩形') pointer(canvas, 'pointermove', { clientX: 17, clientY: 9 })
      pointer(canvas, 'pointerup')
    })
    expect(session.getState()).toBe(before)
    expect(session.getMapRevision('map-a')).toBe(0)
    expect(session.isDirty()).toBe(false)
    expect(onWorkspaceNotice).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'error', message: expect.stringContaining('先解组') }),
    )
  })

  test.each(['标记', '清除'])('普通碰撞%s 命中组成员整笔零写', async (mode) => {
    const map = placementMap()
    const { host, canvas, session, onWorkspaceNotice } = await mountMapMode({ map })
    await act(async () => button(host, '碰撞').click())
    await act(async () => button(host, mode).click())
    const before = session.getState()
    await act(async () => {
      pointer(canvas, 'pointerdown')
      pointer(canvas, 'pointerup')
    })
    expect(session.getState()).toBe(before)
    expect(session.getMapRevision('map-a')).toBe(0)
    expect(session.isDirty()).toBe(false)
    expect(onWorkspaceNotice).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'error', message: expect.stringContaining('先解组') }),
    )
  })

  test('普通 fill 即使写回同值也先报告 ownership，不被 helper no-op 吞掉', async () => {
    let map = placementMap()
    map = paintProjectMapTiles(map, [
      { layerId: 'floor', row: 0, col: 0, tileId: 0, tilesetId: 'tiles', height: 0 },
    ])
    const { host, canvas, session, onWorkspaceNotice } = await mountMapMode({ map })
    await act(async () => button(host, '填充').click())
    await act(async () => pointer(canvas, 'pointerdown'))
    expect(session.getMapRevision('map-a')).toBe(0)
    expect(session.isDirty()).toBe(false)
    expect(onWorkspaceNotice).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'error', message: expect.stringContaining('组合内编辑') }),
    )
  })

  test('组内 fill 从组外起点零写，且普通格不能桥接两个组成员', async () => {
    const { host, canvas, session, onWorkspaceNotice } = await mountMapMode({
      map: splitFillPlacementMap(),
    })
    await act(async () => button(host, '笔刷').click())
    await chooseToolOption(host, '绘制高度', 'H1')
    await act(async () => button(host, '选择').click())
    await act(async () => {
      pointer(canvas, 'pointerdown', { clientX: 1, clientY: 1, altKey: true })
      pointer(canvas, 'pointerup', { clientX: 1, clientY: 1, altKey: true })
      pointer(canvas, 'click', { clientX: 1, clientY: 1, altKey: true })
      await new Promise((resolve) => window.setTimeout(resolve, 0))
    })
    await act(async () => host.querySelector<HTMLButtonElement>('.stamp-group-candidate')?.click())
    await act(async () => button(host, '进入组内编辑').click())
    expect(host.querySelector('.stamp-group-selection-head.editing')).not.toBeNull()
    await act(async () => button(host, '填充').click())
    const before = session.getState().maps['map-a']!
    await act(async () => pointer(canvas, 'pointerdown', { clientX: 16, clientY: 9 }))
    expect(session.getState().maps['map-a']).toBe(before)

    await act(async () => pointer(canvas, 'pointerdown', { clientX: 1, clientY: 1 }))
    expect(onWorkspaceNotice).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'info', message: expect.stringContaining('可撤销') }),
    )
    const edited = session.getState().maps['map-a']!
    expect(edited.layers[0]?.tiles[0]?.[0]).toBe(1)
    expect(edited.layers[0]?.heights?.[0]?.[0]).toBe(1)
    expect(edited.layers[0]?.tiles[1]?.[0]).toBe(1)
    expect(edited.layers[0]?.heights?.[1]?.[0] ?? 0).toBe(0)
    expect(edited.layers[0]?.tiles[2]?.[0]).toBe(1)
  })

  test('组内 Inspector 只改活动层；collision=0/非零均保留身份，显式移出只删身份', async () => {
    const { host, canvas, session } = await mountMapMode({ map: placementMap() })
    await act(async () => button(host, '选择').click())
    await act(async () => pointer(canvas, 'pointerdown'))
    await act(async () => button(host, '进入组内编辑').click())

    const tileInput = host.querySelector<HTMLInputElement>('[aria-label="组内当前层 tileId"]')!
    await act(async () => {
      tileInput.focus()
      tileInput.value = '9'
      tileInput.blur()
    })
    let edited = session.getState().maps['map-a']!
    expect(edited.layers[0]?.tiles[0]?.[0]).toBe(9)
    expect(edited.layers[1]?.tiles[0]?.[0]).toBe(1)

    const collisionInput = host.querySelector<HTMLInputElement>('[aria-label="组内碰撞值"]')!
    await act(async () => {
      collisionInput.focus()
      collisionInput.value = '3'
      collisionInput.blur()
    })
    edited = session.getState().maps['map-a']!
    expect(edited.collision[0]?.[0]).toBe(3)
    expect(projectMapStampPlacements(edited)[0]?.gridPoints).toHaveLength(1)
    await act(async () => button(host, '移出碰撞成员').click())
    edited = session.getState().maps['map-a']!
    expect(edited.collision[0]?.[0]).toBe(3)
    expect(projectMapStampPlacements(edited)[0]?.gridPoints).toEqual([])
  })

  test('组内碰撞控件在任一 placement 视觉层锁定时只读', async () => {
    const { host, canvas } = await mountMapMode({ map: placementMap() })
    const objectRow = [...host.querySelectorAll<HTMLElement>('.map-layer-row')].find((row) =>
      row.textContent?.includes('上层'),
    )!
    await act(async () =>
      objectRow.querySelector<HTMLButtonElement>('[aria-label="图层锁定：上层"]')?.click(),
    )
    await act(async () => button(host, '选择').click())
    await act(async () => pointer(canvas, 'pointerdown'))
    await act(async () => button(host, '进入组内编辑').click())
    expect(host.querySelector<HTMLInputElement>('[aria-label="组内碰撞值"]')?.disabled).toBe(true)
    expect(host.querySelector('.map-selection-warning')?.textContent).toContain('所有视觉层可写')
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
    })
    expect(onWorkspaceNotice).toHaveBeenCalledTimes(noticeCount)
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

    const nextSession = new EditSession(editorState(fixtureMap(), [template]))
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
