import type { StampTemplate } from '@type-pal/content'
import { Canvas2DRenderer, type ProjectMap, type RleFrame } from '@type-pal/reforge'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../../__tests__/bitmap-test-port.js'
import { installReactActEnvironment } from '../../__tests__/react-io-wait.js'
import { EditSession } from '../../core/edit-session.js'
import { createEditorAssetReader } from '../../core/editor-asset-reader.js'
import type { EditorDerivedStatus } from '../../core/editor-derived-contract.js'
import { collectCurrentProjectReferenceIndex } from '../../core/project-reference-adapters.js'
import { MapMode } from '../MapMode.js'
import { fixtureMap, loadWorkspaceProject } from './map-workspace-project.js'

const stampMiniPreviewRender = vi.hoisted(() => vi.fn())

export { stampMiniPreviewRender }

vi.mock('@type-pal/reforge', async (importOriginal) => {
  const original = await importOriginal<typeof import('@type-pal/reforge')>()
  return {
    ...original,
    bakeFrame: vi.fn(() => document.createElement('canvas')),
    renderSceneFrame: vi.fn(),
  }
})

vi.mock('../map-selection-overlay.js', () => ({ drawMapSelectionOverlay: vi.fn() }))
vi.mock('../stamp-placement-overlay.js', () => ({ drawStampPlacementOverlay: vi.fn() }))
vi.mock('../stamp-placement-selection-overlay.js', () => ({
  drawStampPlacementSelectionOverlay: vi.fn(),
}))
vi.mock('../StampPreviewCanvas.js', () => ({
  StampMiniPreview: (props: { template: StampTemplate }) => {
    stampMiniPreviewRender(props.template.id)
    return <canvas data-stamp-preview={props.template.id} />
  },
}))

vi.mock('../scene-stage.js', async (importOriginal) => {
  const original = await importOriginal<typeof import('../scene-stage.js')>()
  const React = await import('react')
  // Stable pixel masks isolate the picker from bitmap decoding and viewport layout.
  const opaque: RleFrame = {
    width: 32,
    height: 16,
    pixels: new Uint8Array(32 * 16),
    opaque: new Uint8Array(32 * 16).fill(1),
  }
  const transparent: RleFrame = {
    ...opaque,
    opaque: new Uint8Array(32 * 16),
  }
  const frames = new Map([
    [1, opaque],
    [2, transparent],
  ])
  const tilesets = new Map([['tiles', frames]])
  const palette = {
    colors: Array.from({ length: 256 }, (): [number, number, number] => [0, 0, 0]),
    cycles: [],
  }
  return {
    ...original,
    drawGridBlocked: vi.fn(),
    mapBoxOf: vi.fn(() => ({ minX: 0, minY: 0, maxX: 640, maxY: 480 })),
    useStageSize: vi.fn(() => ({ w: 640, h: 480 })),
    useSceneAssets: (options: { mapId: string; projectMaps: Record<string, ProjectMap> }) => {
      const map = options.projectMaps[options.mapId]
      if (!map) throw new Error('The workbench fixture must have a loaded map')
      const context = document.createElement('canvas').getContext('2d')
      if (!context) throw new Error('The workbench fixture must have a canvas context')
      const loadedRef = React.useRef({
        renderer: new Canvas2DRenderer(context, palette, tilesets),
        map,
        spritesByAsset: new Map(),
        tiles: frames,
        tilesets,
        palette,
      })
      loadedRef.current.map = map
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

export async function mountMapMode(
  options: {
    stamps?: StampTemplate[]
    map?: ProjectMap
    referenceSelectedMap?: boolean
    currentReferenceSelectedMap?: boolean
    currentReferenceError?: string
    referenceStatus?: EditorDerivedStatus
    omitReferenceIndex?: boolean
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
  const project = await loadWorkspaceProject(map, options.stamps, {
    referenced: options.referenceSelectedMap,
  })
  const session = new EditSession(project.state)
  const assetReader = createEditorAssetReader(project.source, () => session.getState())
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const onWorkspaceNotice = vi.fn()
  const onRequestInspectorOpen = vi.fn()
  let referenceStatus = options.referenceStatus ?? 'current'
  mountedRoots.push({ root, host })
  const renderMode = (renderSession: EditSession, renderStamps: StampTemplate[]) => {
    const renderState = renderSession.getState()
    const scene = renderState.scenes[0]
    if (!scene) throw new Error('Fixture has no start scene')
    const referenceIndex = collectCurrentProjectReferenceIndex(renderState)
    root.render(
      <MapMode
        scene={scene}
        session={renderSession}
        assetBase={project.assetBase}
        assetCatalog={renderState.assetCatalog}
        assetReader={assetReader}
        projectMaps={renderState.maps}
        mapIndex={renderState.mapIndex}
        selectedMapId="map-a"
        onSelectMap={vi.fn()}
        referenceIndex={options.omitReferenceIndex ? undefined : referenceIndex}
        referenceStatus={referenceStatus}
        getCurrentReferenceIndex={(current) => {
          if (options.currentReferenceError) throw new Error(options.currentReferenceError)
          if (options.currentReferenceSelectedMap)
            return collectCurrentProjectReferenceIndex({
              ...current,
              scenes: current.scenes.map((entry) => ({ ...entry, mapId: 'map-a' })),
            })
          return collectCurrentProjectReferenceIndex(current)
        }}
        onOpenReference={vi.fn()}
        tilesets={renderState.tilesets ?? []}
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

export function button(host: HTMLElement, text: string): HTMLButtonElement {
  const result = [...host.querySelectorAll<HTMLButtonElement>('button')].find((candidate) =>
    candidate.textContent?.includes(text),
  )
  if (!result) throw new Error(`未找到按钮: ${text}`)
  return result
}

export async function chooseToolOption(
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

export async function openSelectionMenu(host: HTMLElement): Promise<HTMLElement> {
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

export async function runSelectionCommand(host: HTMLElement, text: string): Promise<void> {
  const menu = await openSelectionMenu(host)
  await act(async () => button(menu, text).click())
}

export function inspectorTab(host: HTMLElement, text: string): HTMLButtonElement {
  const result = [
    ...host.querySelectorAll<HTMLButtonElement>(
      '[role="tablist"][aria-label="地图右侧面板"] [role="tab"]',
    ),
  ].find((candidate) => candidate.textContent?.trim() === text)
  if (!result) throw new Error(`未找到地图右栏 Tab: ${text}`)
  return result
}

export function pointer(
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

export async function setInputValue(element: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    setter.call(element, value)
    element.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

export async function selectFloor(host: HTMLElement, canvas: HTMLCanvasElement): Promise<void> {
  await act(async () => button(host, '选择').click())
  await act(async () => {
    pointer(canvas, 'pointerdown')
    pointer(canvas, 'pointerup')
  })
}

export async function activateStamp(host: HTMLElement): Promise<void> {
  const drawTab = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
    (candidate) => candidate.textContent?.trim() === '绘制',
  )!
  await act(async () => drawTab.click())
  await act(async () => host.querySelector<HTMLButtonElement>('.map-stamp-card')?.click())
}

let restoreReactAct: () => void

beforeEach(() => {
  restoreReactAct = installReactActEnvironment()
  installBrowserHardwarePorts()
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
  restoreReactAct()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})
