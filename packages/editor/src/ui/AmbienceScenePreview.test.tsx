// @vitest-environment jsdom

import type { ProjectMap } from '@type-pal/reforge'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import {
  installJsdomStageSemantics,
  pointerOn,
  wheelOn,
} from '../__tests__/canvas-stage-test-ports.js'
import { EditSession } from '../core/edit-session.js'
import { createEditorAssetReader } from '../core/editor-asset-reader.js'
import { type LegalProject, loadLegalUiProject } from './__tests__/authoring-project-fixture.js'
import { stubNodeTestHost } from './__tests__/glm-leaf-workflows/node-bridge.js'
import { AmbienceScenePreview, type AmbienceScenePreviewProps } from './AmbienceScenePreview.js'

const mocks = vi.hoisted(() => ({
  compositeAmbienceTint: vi.fn(),
  renderSceneFrame: vi.fn(),
  sceneAssetError: '',
  sceneAssetStatus: 'ready' as 'loading' | 'ready' | 'error',
  sceneAssetOptions: [] as Array<{
    mapId: string
    projectMaps: Record<string, ProjectMap>
    sourceKey?: string
  }>,
}))

vi.mock('@type-pal/reforge', async (importOriginal) => {
  const original = await importOriginal<typeof import('@type-pal/reforge')>()
  return {
    ...original,
    compositeAmbienceTint: mocks.compositeAmbienceTint,
    renderSceneFrame: mocks.renderSceneFrame,
  }
})

vi.mock('./scene-stage.js', async (importOriginal) => {
  const original = await importOriginal<typeof import('./scene-stage.js')>()
  const React = await import('react')
  return {
    ...original,
    buildInitialSceneSpriteDraws: vi.fn(() => []),
    collectInitialSceneSpriteAssets: vi.fn(() => []),
    fitStageView: vi.fn(() => ({ zoom: 1, panX: 0, panY: 0 })),
    mapBoxOf: vi.fn(() => ({ minX: 0, minY: 0, maxX: 32, maxY: 16 })),
    useSceneAssets: (options: {
      mapId: string
      projectMaps: Record<string, ProjectMap>
      sourceKey?: string
    }) => {
      mocks.sceneAssetOptions.push(options)
      const map = options.projectMaps[options.mapId]
      if (!map) throw new Error('The preview fixture must have a loaded map')
      const loadedRef = React.useRef({ renderer: {}, map, spritesByAsset: new Map() })
      return {
        status: mocks.sceneAssetStatus,
        err: mocks.sceneAssetError,
        loadedRef,
      }
    },
    useStageSize: vi.fn(() => ({ w: 320, h: 180 })),
  }
})

// Freeze only layout, frame scheduling and raster output. The data and undo boundary are real.
function previewFixture(legal: LegalProject) {
  const { state, source, assetBase } = legal
  const session = new EditSession(state)
  const ensureMapLoaded = vi.spyOn(session, 'ensureMapLoaded')
  const props: AmbienceScenePreviewProps = {
    session,
    manifest: state.manifest,
    scenes: state.scenes,
    actors: state.actors,
    sprites: state.sprites,
    assetBase,
    assetCatalog: state.assetCatalog,
    assetReader: createEditorAssetReader(source, state),
    mapIndex: state.mapIndex,
    sceneIndex: state.sceneIndex,
    tilesets: state.tilesets ?? [],
    projectKey: 'ambience-scene-preview:workspace-a',
    tint: [117, 229, 255],
  }
  return { props, session, ensureMapLoaded }
}

describe('AmbienceScenePreview', () => {
  let host: HTMLDivElement
  let root: Root
  let nextFrameId: number
  let frames: Map<number, FrameRequestCallback>
  let legal: LegalProject
  let restorePorts: () => void

  const flushFrames = (): void => {
    const pending = [...frames.values()]
    frames.clear()
    for (const callback of pending) callback(0)
  }

  beforeEach(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    await stubNodeTestHost()
    legal = await loadLegalUiProject('ambience-scene-preview')
    restorePorts = installJsdomStageSemantics()
    vi.clearAllMocks()
    mocks.sceneAssetError = ''
    mocks.sceneAssetStatus = 'ready'
    mocks.sceneAssetOptions.length = 0
    nextFrameId = 1
    frames = new Map()
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      const id = nextFrameId++
      frames.set(id, callback)
      return id
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      frames.delete(id)
    })
    const contexts = new WeakMap<HTMLCanvasElement, CanvasRenderingContext2D>()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function getContext(
      this: HTMLCanvasElement,
    ) {
      let context = contexts.get(this)
      if (!context) {
        context = {
          clearRect: vi.fn(),
          drawImage: vi.fn(),
        } as unknown as CanvasRenderingContext2D
        contexts.set(this, context)
      }
      return context
    })
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    host.remove()
    restorePorts()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  test('复用已绘制底帧，连续调色只合成最后一帧且不写入项目', async () => {
    const current = previewFixture(legal)
    const initial = current.props
    await act(async () => root.render(<AmbienceScenePreview {...initial} />))
    await act(async () => flushFrames())

    expect(mocks.renderSceneFrame).toHaveBeenCalledTimes(1)
    expect(mocks.compositeAmbienceTint).toHaveBeenCalledWith(
      expect.anything(),
      [117, 229, 255],
      320,
      180,
    )
    expect(mocks.sceneAssetOptions[0]?.projectMaps.start).toBe(legal.state.maps.start)
    expect(mocks.sceneAssetOptions[0]?.sourceKey).toBe(
      'ambience-scene-preview:workspace-a\0start\0start',
    )
    expect(current.ensureMapLoaded).not.toHaveBeenCalled()
    expect(current.session.getState()).toBe(legal.state)
    expect(current.session.getHistoryVersion()).toBe(0)

    mocks.compositeAmbienceTint.mockClear()
    await act(async () => root.render(<AmbienceScenePreview {...initial} tint={[80, 90, 100]} />))
    await act(async () => root.render(<AmbienceScenePreview {...initial} tint={[10, 20, 30]} />))
    await act(async () => flushFrames())

    expect(mocks.renderSceneFrame).toHaveBeenCalledTimes(1)
    expect(mocks.compositeAmbienceTint).toHaveBeenCalledTimes(1)
    expect(mocks.compositeAmbienceTint).toHaveBeenLastCalledWith(
      expect.anything(),
      [10, 20, 30],
      320,
      180,
    )
    expect(current.session.getState()).toBe(legal.state)
    expect(current.session.getHistoryVersion()).toBe(0)
  })

  test('原图与滤镜切换不重建底帧，跨项目则换掉画布和缓存', async () => {
    const current = previewFixture(legal)
    const initial = current.props
    await act(async () => root.render(<AmbienceScenePreview {...initial} />))
    await act(async () => flushFrames())
    const firstCanvas = host.querySelector('canvas')

    mocks.compositeAmbienceTint.mockClear()
    const original = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent === '原图',
    )!
    await act(async () => original.click())
    await act(async () => flushFrames())
    expect(mocks.renderSceneFrame).toHaveBeenCalledTimes(1)
    expect(mocks.compositeAmbienceTint).not.toHaveBeenCalled()

    await act(async () =>
      root.render(
        <AmbienceScenePreview {...initial} projectKey="ambience-scene-preview:workspace-b" />,
      ),
    )
    await act(async () => flushFrames())
    expect(host.querySelector('canvas')).not.toBe(firstCanvas)
    expect(mocks.renderSceneFrame).toHaveBeenCalledTimes(2)
    expect(current.session.getState()).toBe(legal.state)
    expect(current.session.getHistoryVersion()).toBe(0)
  })

  test('入口或默认入口场景失效时明确报错，不静默选择首个场景', async () => {
    const current = previewFixture(legal)
    const [defaultEntry, ...otherEntries] = legal.state.manifest.entryPoints
    await act(async () =>
      root.render(
        <AmbienceScenePreview
          {...current.props}
          manifest={{ ...legal.state.manifest, defaultEntryId: 'missing' }}
        />,
      ),
    )
    expect(host.textContent).toContain('直接启动入口“missing”不存在')
    expect(host.querySelector('canvas')).toBeNull()

    await act(async () =>
      root.render(
        <AmbienceScenePreview
          {...current.props}
          manifest={{
            ...legal.state.manifest,
            entryPoints: [{ ...defaultEntry, scene: 'missing-scene' }, ...otherEntries],
          }}
        />,
      ),
    )
    expect(host.textContent).toContain('默认入口场景“missing-scene”不在当前项目')
    expect(host.querySelector('canvas')).toBeNull()
  })

  test('区分无场景、资产加载中与加载失败，且不写入工程', async () => {
    const current = previewFixture(legal)
    await act(async () => root.render(<AmbienceScenePreview {...current.props} scenes={[]} />))
    expect(host.textContent).toContain('当前项目没有可预览场景')
    expect(host.querySelector('canvas')).toBeNull()

    mocks.sceneAssetStatus = 'loading'
    await act(async () => root.render(<AmbienceScenePreview {...current.props} />))
    expect(host.querySelector('[role="status"]')?.textContent).toContain('正在读取场景')
    expect(mocks.renderSceneFrame).not.toHaveBeenCalled()

    mocks.sceneAssetStatus = 'error'
    mocks.sceneAssetError = '地图文件损坏'
    await act(async () => root.render(<AmbienceScenePreview {...current.props} />))
    expect(host.textContent).toContain('场景预览失败：地图文件损坏')
    expect(mocks.renderSceneFrame).not.toHaveBeenCalled()
    expect(current.session.getState()).toBe(legal.state)
    expect(current.session.getHistoryVersion()).toBe(0)
  })

  test('a second touch cannot take over a preview pan; lost capture ends the pan', async () => {
    const current = previewFixture(legal)
    await act(async () => root.render(<AmbienceScenePreview {...current.props} />))
    await act(async () => flushFrames())
    const canvas = host.querySelector('canvas')!
    await act(async () => {
      pointerOn(canvas, 'pointerdown', {
        pointerId: 7,
        pointerType: 'touch',
        clientX: 20,
        clientY: 20,
      })
      pointerOn(canvas, 'pointerdown', {
        pointerId: 8,
        pointerType: 'touch',
        clientX: 100,
        clientY: 100,
      })
      pointerOn(canvas, 'pointermove', {
        pointerId: 8,
        pointerType: 'touch',
        clientX: 145,
        clientY: 145,
      })
      pointerOn(canvas, 'pointerup', {
        pointerId: 8,
        pointerType: 'touch',
        clientX: 145,
        clientY: 145,
      })
      pointerOn(canvas, 'pointermove', {
        pointerId: 7,
        pointerType: 'touch',
        clientX: 44,
        clientY: 36,
      })
    })
    await act(async () => flushFrames())
    expect(mocks.renderSceneFrame.mock.lastCall?.[2]).toMatchObject({ camera: { x: -24, y: -16 } })

    await act(async () => {
      canvas.releasePointerCapture(7)
      pointerOn(canvas, 'pointermove', {
        pointerId: 7,
        pointerType: 'touch',
        clientX: 80,
        clientY: 90,
      })
    })
    await act(async () => flushFrames())
    expect(mocks.renderSceneFrame.mock.lastCall?.[2]).toMatchObject({ camera: { x: -24, y: -16 } })
    expect(current.session.getHistoryVersion()).toBe(0)
  })

  test('适应、平移与缩放只改视图，不产生编辑命令', async () => {
    const current = previewFixture(legal)
    await act(async () => root.render(<AmbienceScenePreview {...current.props} />))
    await act(async () => flushFrames())

    const canvas = host.querySelector('canvas')!
    const fit = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent === '适应画布',
    )!
    await act(async () => fit.click())
    await act(async () => {
      pointerOn(canvas, 'pointerdown', { button: 0, clientX: 20, clientY: 20 })
      pointerOn(canvas, 'pointermove', { clientX: 44, clientY: 36 })
      pointerOn(canvas, 'pointerup', { clientX: 44, clientY: 36 })
    })
    await act(async () => flushFrames())
    expect(mocks.renderSceneFrame.mock.lastCall?.[2]).toMatchObject({
      worldScale: 1,
      camera: { x: -24, y: -16 },
    })
    await act(async () => wheelOn(canvas, { deltaY: -100, clientX: 80, clientY: 0 }))
    await act(async () => flushFrames())
    expect(host.querySelector('output')?.textContent).toBe('112%')
    expect(mocks.renderSceneFrame.mock.lastCall?.[2]).toMatchObject({ worldScale: 1.12 })
    await act(async () => fit.click())
    await act(async () => flushFrames())
    expect(mocks.renderSceneFrame.mock.lastCall?.[2]).toMatchObject({
      worldScale: 1,
      camera: { x: 0, y: 0 },
    })
    expect(current.session.getState()).toBe(legal.state)
    expect(current.session.getHistoryVersion()).toBe(0)
  })
})
