// @vitest-environment jsdom
import type { ProjectMap, SceneDef } from '@type-pal/content'
import { buildBlankProjectMap } from '@type-pal/reforge'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import { waitForReact } from '../__tests__/react-io-wait.js'
import { EditSession } from '../core/edit-session.js'
import { createEditorAssetReader } from '../core/editor-asset-reader.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { collectCurrentProjectReferenceIndex } from '../core/project-reference-adapters.js'
import { loadLegalUiProject } from './__tests__/authoring-project-fixture.js'
import { buttonByLabel } from './__tests__/dom-gestures.js'
import { MapMode } from './MapMode.js'

let host: HTMLDivElement
let root: Root
let project: Awaited<ReturnType<typeof loadLegalUiProject>>
let restoreDomPorts: () => void

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  installBrowserHardwarePorts()
  project = await loadLegalUiProject('map-gesture-lifecycle')
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  // jsdom's canvas backend has Canvas2D, but does not expose the browser's Path2D constructor.
  vi.stubGlobal(
    'Path2D',
    class {
      moveTo() {}
      lineTo() {}
      closePath() {}
      rect() {}
    },
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    return new DOMRect(0, 0, this.width, this.height)
  })
  const ports = [
    [HTMLCanvasElement.prototype, 'setPointerCapture'],
    [HTMLCanvasElement.prototype, 'releasePointerCapture'],
    [HTMLElement.prototype, 'scrollIntoView'],
  ] as const
  const restores = ports.map(([owner, name]) => {
    const original = Object.getOwnPropertyDescriptor(owner, name)
    Object.defineProperty(owner, name, { configurable: true, value: () => {} })
    return () => {
      if (original) Object.defineProperty(owner, name, original)
      else Reflect.deleteProperty(owner, name)
    }
  })
  restoreDomPorts = () => {
    for (const restore of restores) restore()
  }
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  restoreDomPorts()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function authoringSession(options: { map?: ProjectMap; second?: ProjectMap } = {}): EditSession {
  const map = options.map ?? buildBlankProjectMap(3, 2, 'starter')
  const state = {
    ...project.state,
    maps: { ...project.state.maps, start: map, ...(options.second && { second: options.second }) },
    mapIndex: {
      ...project.state.mapIndex,
      maps: [
        ...project.state.mapIndex.maps,
        ...(options.second
          ? [{ id: 'second', name: '乙图', path: 'content/maps/second.json' }]
          : []),
      ],
    },
  }
  assertProjectSaveValid(state)
  return new EditSession(state)
}

function primaryScene(): SceneDef {
  const scene = project.state.scenes.find(({ mapId }) => mapId === 'start')
  if (!scene) throw new Error('Seed project has no starting scene')
  return scene
}

async function renderWorkspace(session: EditSession, selectedMapId = 'start') {
  const state = session.getState()
  const reader = createEditorAssetReader(project.source, () => session.getState())
  await act(async () =>
    root.render(
      <MapMode
        scene={primaryScene()}
        session={session}
        assetBase={project.assetBase}
        assetCatalog={state.assetCatalog}
        assetReader={reader}
        projectMaps={state.maps}
        mapIndex={state.mapIndex}
        selectedMapId={selectedMapId}
        onSelectMap={() => undefined}
        referenceStatus="current"
        getCurrentReferenceIndex={collectCurrentProjectReferenceIndex}
        onOpenReference={() => undefined}
        tilesets={state.tilesets ?? []}
        stamps={state.stamps}
        onRequestInspectorOpen={() => undefined}
      />,
    ),
  )
  const canvas = host.querySelector<HTMLCanvasElement>('canvas[data-map-canvas]')
  if (!canvas) throw new Error('MapMode did not mount a map canvas')
  return canvas
}

async function showTiles(): Promise<void> {
  const drawTab = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
    (tab) => tab.textContent?.trim() === '绘制',
  )
  if (!drawTab) throw new Error('MapMode did not mount the drawing tab')
  await act(async () => drawTab.click())
  await waitForReact(() => expect(buttonByLabel(host, '瓦片 #0')).not.toBeNull())
  await act(async () => buttonByLabel(host, '瓦片 #0').click())
}

const testPoint = { x: 48, y: 57 }

function pointer(
  canvas: HTMLCanvasElement,
  type: string,
  point = testPoint,
  button = 0,
  buttons = type === 'pointerdown' || type === 'pointermove' ? 1 : 0,
): void {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    button,
    buttons,
    clientX: point.x,
    clientY: point.y,
  })
  Object.defineProperty(event, 'pointerId', { value: 7 })
  canvas.dispatchEvent(event)
}

async function startStroke(canvas: HTMLCanvasElement) {
  await act(async () => {
    pointer(canvas, 'pointerdown')
    pointer(canvas, 'pointermove', { x: 49, y: 58 })
  })
}

async function clickCanvas(canvas: HTMLCanvasElement) {
  await act(async () => {
    pointer(canvas, 'pointerdown')
    pointer(canvas, 'pointerup')
  })
}

function paintAtPoint(session: EditSession, mapId = 'start'): number | null {
  const map = session.getState().maps[mapId]
  if (!map) throw new Error(`Map ${mapId} missing`)
  return map.layers[0]?.tiles[0]?.[1] ?? null
}

describe('地图画布手势的提交权和取消', () => {
  test.each([
    'pointercancel',
    'lostpointercapture',
    'blur',
  ])('%s 放弃笔画，迟到事件不落盘，下一笔写到指定格', async (ending) => {
    const session = authoringSession()
    const canvas = await renderWorkspace(session)
    await showTiles()
    const before = session.getState()
    await startStroke(canvas)
    await act(async () => {
      if (ending === 'blur') window.dispatchEvent(new Event('blur'))
      else pointer(canvas, ending)
      pointer(canvas, 'pointermove', { x: 50, y: 59 })
      pointer(canvas, 'pointerup', { x: 50, y: 59 })
    })
    expect(session.getState()).toBe(before)
    expect(session.getHistoryVersion()).toBe(0)
    await clickCanvas(canvas)
    expect(paintAtPoint(session)).toBe(0)
    expect(session.getHistoryVersion()).toBe(1)
  })

  test('框选取消后没有选区，新的选择能删除真正已画的格', async () => {
    const session = authoringSession()
    const canvas = await renderWorkspace(session)
    await showTiles()
    await clickCanvas(canvas)
    expect(paintAtPoint(session)).toBe(0)
    await act(async () => buttonByLabel(host, '选择地图内容').click())
    await act(async () => {
      pointer(canvas, 'pointerdown')
      pointer(canvas, 'pointermove', { x: 85, y: 87 })
      pointer(canvas, 'pointercancel', { x: 85, y: 87 })
      pointer(canvas, 'pointerup', { x: 85, y: 87 })
    })
    expect(host.querySelector('.map-content-selection-preview')).toBeNull()
    expect(paintAtPoint(session)).toBe(0)
    await clickCanvas(canvas)
    expect(host.querySelector('.map-content-selection-preview')).not.toBeNull()
    await act(async () =>
      canvas.dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }),
      ),
    )
    const menu = host.querySelector<HTMLElement>('[role="menu"][aria-label="地图选区操作"]')
    if (!menu) throw new Error('Selected content has no context menu')
    const remove = [...menu.querySelectorAll<HTMLButtonElement>('button')].find((button) =>
      button.textContent?.trim().startsWith('删除'),
    )!
    await act(async () => remove.click())
    expect(paintAtPoint(session)).toBeNull()
    expect(session.getHistoryVersion()).toBe(2)
  })

  test('同地图换会话时迟到笔画不进入任一历史，新会话新笔画正常', async () => {
    const previous = authoringSession()
    const canvas = await renderWorkspace(previous)
    await showTiles()
    const next = authoringSession()
    await startStroke(canvas)
    const currentCanvas = await renderWorkspace(next)
    await act(async () => pointer(currentCanvas, 'pointerup'))
    expect(previous.getHistoryVersion()).toBe(0)
    expect(next.getHistoryVersion()).toBe(0)
    await showTiles()
    await clickCanvas(currentCanvas)
    expect(paintAtPoint(next)).toBe(0)
    expect(paintAtPoint(previous)).toBeNull()
  })

  test('跨地图切换不会把旧笔画写进目标地图', async () => {
    const session = authoringSession({ second: buildBlankProjectMap(3, 2, 'starter') })
    const canvas = await renderWorkspace(session)
    await showTiles()
    const before = session.getState()
    await startStroke(canvas)
    const targetCanvas = await renderWorkspace(session, 'second')
    await act(async () => pointer(targetCanvas, 'pointerup'))
    expect(session.getState()).toBe(before)
    await showTiles()
    await clickCanvas(targetCanvas)
    expect(paintAtPoint(session, 'second')).toBe(0)
    expect(paintAtPoint(session)).toBeNull()
  })

  test('正进行的框选不能进入替换后的会话', async () => {
    const previous = authoringSession()
    const canvas = await renderWorkspace(previous)
    await showTiles()
    await clickCanvas(canvas)
    const painted = previous.getState().maps.start!
    const next = authoringSession({ map: structuredClone(painted) })
    await act(async () => buttonByLabel(host, '选择地图内容').click())
    await act(async () => {
      pointer(canvas, 'pointerdown')
      pointer(canvas, 'pointermove', { x: 85, y: 87 })
    })
    const currentCanvas = await renderWorkspace(next)
    await act(async () => pointer(currentCanvas, 'pointerup', { x: 85, y: 87 }))
    expect(host.querySelector('.map-content-selection-preview')).toBeNull()
    expect(paintAtPoint(next)).toBe(0)
    expect(next.getHistoryVersion()).toBe(0)
    expect(previous.getState().maps.start).toBe(painted)
  })
})
