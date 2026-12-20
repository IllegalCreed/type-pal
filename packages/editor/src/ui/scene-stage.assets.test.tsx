// @vitest-environment jsdom

import type { AssetRecordV1 } from '@type-pal/content'
import type { AssetBase } from '@type-pal/reforge'
import {
  buildBlankProjectMap,
  encodeSpriteChunk,
  loadStandardPalette,
  loadTilesetAsset,
  quantizeToRleFrame,
} from '@type-pal/reforge'
import { act, useEffect, useRef, useSyncExternalStore } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import { gatedFileSource } from '../__tests__/gated-file-source.js'
import { atlasColors, solidRgba } from '../__tests__/png-fixtures.js'
import { installReactActEnvironment, waitForReact } from '../__tests__/react-io-wait.js'
import { deferred } from '../__tests__/test-promises.js'
import { sha256Hex } from '../core/binary-signature.js'
import { ApplyProjectMapPatchCommand, UpsertAssetCommand } from '../core/commands.js'
import { EditSession } from '../core/edit-session.js'
import { createEditorAssetReader, type EditorAssetReader } from '../core/editor-asset-reader.js'
import { loadLegalUiProject } from './__tests__/authoring-project-fixture.js'
import { loadLegalProjectWithDiskMaps } from './__tests__/scene-stage-project-fixture.js'
import { type StageAssets, useSceneAssets } from './scene-stage.js'

// Observe decode completion while retaining the real asset loader and its checks.
vi.mock('@type-pal/reforge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@type-pal/reforge')>()
  return { ...actual, loadTilesetAsset: vi.fn(actual.loadTilesetAsset) }
})

const MAP_ID = 'start'
const TILESET_ASSET = 'tileset.generated.starter'

let host: HTMLDivElement
let root: Root
let restoreActEnvironment: () => void

beforeEach(() => {
  restoreActEnvironment = installReactActEnvironment()
  installBrowserHardwarePorts()
  vi.mocked(loadTilesetAsset).mockClear()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
  restoreActEnvironment()
})

interface SceneAssetsStatus {
  status: 'loading' | 'ready' | 'error'
  err: string
  loaded: StageAssets | null
}

function AssetsHarness(props: {
  session: EditSession
  reader: EditorAssetReader
  assetBase: AssetBase
  mapId?: string
  diskFallback?: boolean
  sourceKey?: string
  onReadLatest?: (getLoaded: () => StageAssets | null) => void
  onStatus: (status: SceneAssetsStatus) => void
}) {
  useSyncExternalStore(
    (callback) => props.session.subscribe(callback),
    () => props.session.getVersion(),
  )
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const state = props.session.getState()
  const result = useSceneAssets({
    canvasRef,
    assetBase: props.assetBase,
    mapId: props.mapId ?? MAP_ID,
    spriteAssets: [],
    projectMaps: props.diskFallback ? {} : state.maps,
    mapIndex: state.mapIndex,
    ...(props.sourceKey === undefined ? {} : { sourceKey: props.sourceKey }),
    tilesets: state.tilesets ?? [],
    assetCatalog: state.assetCatalog,
    assetReader: props.reader,
  })
  const { onStatus } = props
  // An already-ready stage may replace the map without replacing the stable ref.
  useEffect(() => {
    onStatus({ status: result.status, err: result.err, loaded: result.loadedRef.current })
    props.onReadLatest?.(() => result.loadedRef.current)
  })
  return <canvas ref={canvasRef} width={100} height={100} />
}

describe('scene stage asset publication', () => {
  test('useSceneAssets：live 编辑只换 map 引用不重读；catalog 换字节真实重载解出新帧', async () => {
    const legal = await loadLegalUiProject('stage-assets')
    const gate = gatedFileSource(legal.source)
    const session = new EditSession(legal.state)
    const reader = createEditorAssetReader(gate.source, () => session.getState())
    const tilesetPath = session.getState().assetCatalog.assets[TILESET_ASSET]!.path
    const statuses: SceneAssetsStatus[] = []
    await act(async () => {
      root.render(
        <AssetsHarness
          session={session}
          reader={reader}
          assetBase={legal.assetBase}
          onStatus={(status) => statuses.push(status)}
        />,
      )
    })
    await waitForReact(() => {
      expect(statuses.at(-1)?.status).toBe('ready')
    })
    const first = statuses.at(-1)!.loaded!
    expect(first.map).toBe(session.getState().maps[MAP_ID])
    expect(first.tilesets.get('starter')?.get(0)?.height).toBe(15)
    expect(gate.calls).toEqual([tilesetPath])
    const loadingCount = () => statuses.filter((status) => status.status === 'loading').length
    const loadingAtReady = loadingCount()

    // live 地图编辑：只换 map 引用（无 loading 闪烁、无磁盘重读、tilesets 身份不变）。
    await act(async () => {
      session.dispatch(
        new ApplyProjectMapPatchCommand(
          MAP_ID,
          {
            visual: [{ channel: 'height', ref: { layerId: 'floor', row: 0, col: 0 }, value: 9 }],
            collision: [],
          },
          { hiddenLayerIds: [], lockedLayerIds: [], requiredWritableLayerIds: ['floor'] },
          '测试内编辑',
        ),
      )
    })
    const afterEdit = statuses.at(-1)!
    expect(afterEdit.status).toBe('ready')
    expect(afterEdit.loaded!.map).toBe(session.getState().maps[MAP_ID])
    expect(afterEdit.loaded!.map).not.toBe(first.map)
    expect(afterEdit.loaded!.tilesets).toBe(first.tilesets)
    expect(loadingCount()).toBe(loadingAtReady)
    expect(gate.calls).toEqual([tilesetPath])

    // catalog 换字节：真实量化 4 帧 32×16 → gzip → UpsertAssetCommand → 重载真实解出新帧。
    const palette = await loadStandardPalette(legal.assetBase)
    const colors = atlasColors(4)
    const expectedFrames = colors.map((color) =>
      quantizeToRleFrame(solidRgba(32, 16, color), 32, 16, palette),
    )
    const { gzipSync } = await vi.importActual<{
      gzipSync(input: Uint8Array, options: { level: number }): Uint8Array
    }>('node:zlib')
    // Stored gzip keeps the byte length identical when equally sized frames swap order.
    const bytes = Uint8Array.from(gzipSync(encodeSpriteChunk(expectedFrames), { level: 0 })).buffer
    const sha256 = await sha256Hex(bytes)
    const originalRecord = session.getState().assetCatalog.assets[TILESET_ASSET]!
    const originalBytes = await legal.source.readBytes(originalRecord.path)
    const record: AssetRecordV1 = {
      ...originalRecord,
      path: `assets/authored/tilesets/${sha256}.rle`,
      bytes: bytes.byteLength,
      sha256,
    }
    await act(async () => {
      session.dispatch(new UpsertAssetCommand(TILESET_ASSET, record, bytes, originalBytes))
    })
    await waitForReact(() => {
      expect(statuses.at(-1)?.loaded?.tilesets.get('starter')?.get(0)?.height).toBe(16)
    })
    const reloaded = statuses.at(-1)!
    expect(reloaded.status).toBe('ready')
    // 重载从 pending blob 读新字节，不再碰磁盘闸门。
    expect(gate.calls).toEqual([tilesetPath])
    expect([...reloaded.loaded!.tilesets.get('starter')!.values()]).toEqual(expectedFrames)
    // live 地图副本在重载后仍然是会话里的那一份。
    expect(reloaded.loaded!.map).toBe(session.getState().maps[MAP_ID])
    expect(loadingCount()).toBeGreaterThan(loadingAtReady)

    const reorderedFrames = [...expectedFrames].reverse()
    const reordered = Uint8Array.from(
      gzipSync(encodeSpriteChunk(reorderedFrames), { level: 0 }),
    ).buffer
    const reorderedSha = await sha256Hex(reordered)
    expect(reordered.byteLength).toBe(bytes.byteLength)
    expect(reorderedSha).not.toBe(sha256)
    await act(async () => {
      session.dispatch(
        new UpsertAssetCommand(
          TILESET_ASSET,
          { ...record, sha256: reorderedSha },
          reordered,
          bytes,
        ),
      )
    })
    await waitForReact(() => {
      expect([...statuses.at(-1)!.loaded!.tilesets.get('starter')!.values()]).toEqual(
        reorderedFrames,
      )
    })
    expect(statuses.at(-1)?.status).toBe('ready')
    expect(gate.calls).toEqual([tilesetPath])
  })

  test('publishes an edit made during the first tileset read in the first ready scene', async () => {
    const legal = await loadLegalUiProject('scene-stage-in-flight-edit')
    const disk = gatedFileSource(legal.source)
    const session = new EditSession(legal.state)
    const reader = createEditorAssetReader(disk.source, () => session.getState())
    const tilesetPath = reader.record(TILESET_ASSET, 'tileset').path
    const hold = disk.gate(tilesetPath)
    const statuses: SceneAssetsStatus[] = []
    try {
      await act(async () => {
        root.render(
          <AssetsHarness
            session={session}
            reader={reader}
            assetBase={legal.assetBase}
            onStatus={(status) => statuses.push(status)}
          />,
        )
      })
      await waitForReact(() => expect(disk.calls).toEqual([tilesetPath]))
      expect(statuses.at(-1)?.status).toBe('loading')
      await act(async () => {
        session.dispatch(
          new ApplyProjectMapPatchCommand(
            MAP_ID,
            {
              visual: [{ channel: 'height', ref: { layerId: 'floor', row: 0, col: 0 }, value: 9 }],
              collision: [],
            },
            { hiddenLayerIds: [], lockedLayerIds: [], requiredWritableLayerIds: ['floor'] },
            '编辑刚打开的地图',
          ),
        )
      })
    } finally {
      await act(async () => hold.resolve(undefined))
    }

    await waitForReact(() => expect(statuses.at(-1)?.status).toBe('ready'))
    const firstReadyMap = statuses.find(({ status }) => status === 'ready')?.loaded?.map
    expect(session.getState().maps[MAP_ID]?.layers[0]?.heights?.[0]?.[0]).toBe(9)
    expect(firstReadyMap?.layers[0]?.heights?.[0]?.[0]).toBe(9)
    expect(firstReadyMap).toBe(session.getState().maps[MAP_ID])
    expect(disk.completed).toEqual([tilesetPath])
  })

  test('磁盘回退读取失败：error 状态带真实路径消息，不冒充 loading', async () => {
    const legal = await loadLegalUiProject('unavailable-stage-map')
    const failure = new Error('目录读取失败')
    const assetBase: AssetBase = {
      ...legal.assetBase,
      source: {
        ...legal.source,
        async readJson<T>(path: string, signal?: AbortSignal): Promise<T> {
          if (path === 'content/maps/start.json') throw failure
          return legal.source.readJson<T>(path, signal)
        },
      },
    }
    const session = new EditSession(legal.state)
    const reader = createEditorAssetReader(legal.source, () => session.getState())
    const statuses: SceneAssetsStatus[] = []
    await act(async () => {
      root.render(
        <AssetsHarness
          session={session}
          reader={reader}
          assetBase={assetBase}
          diskFallback
          onStatus={(status) => statuses.push(status)}
        />,
      )
    })
    await waitForReact(() => {
      expect(statuses.at(-1)?.status).toBe('error')
    })
    expect(statuses.at(-1)!.err).toContain('content/maps/start.json')
    expect(statuses.at(-1)!.err).toContain(failure.message)
    expect(statuses.at(-1)!.loaded).toBeNull()
  })
  test.each([
    { change: 'map identity', mapId: 'constructor', sourceKey: 'same-project', expectedWidth: 8 },
    { change: 'source identity', mapId: MAP_ID, sourceKey: 'reopened-project', expectedWidth: 12 },
  ])('disk fallback ignores a late previous map after a change of $change', async (next) => {
    const legal = await loadLegalProjectWithDiskMaps('stage-source-order', [
      { id: 'constructor', map: buildBlankProjectMap(8, 8, 'starter') },
      { id: 'previous', map: buildBlankProjectMap(16, 16, 'starter') },
    ])
    const session = new EditSession(legal.state)
    const tiles = session.getState().assetCatalog.assets[TILESET_ASSET]!.path
    const disk = gatedFileSource(legal.source)
    const reader = createEditorAssetReader(disk.source, () => session.getState())
    const oldRead = deferred<void>()
    const oldStarted = deferred<void>()
    let first = true
    const assetBase: AssetBase = {
      ...legal.assetBase,
      source: {
        ...legal.source,
        async readJson<T>(path: string, signal?: AbortSignal): Promise<T> {
          if (!first) return legal.source.readJson<T>(path, signal)
          first = false
          oldStarted.resolve(undefined)
          await oldRead.promise
          // The previous binding had a different map at the same physical path.
          return legal.source.readJson<T>('content/maps/previous.json', signal)
        },
      },
    }
    const statuses: SceneAssetsStatus[] = []
    let getLoaded: (() => StageAssets | null) | undefined
    async function render(mapId: string, sourceKey: string): Promise<void> {
      await act(async () => {
        root.render(
          <AssetsHarness
            session={session}
            reader={reader}
            assetBase={assetBase}
            mapId={mapId}
            sourceKey={sourceKey}
            diskFallback
            onStatus={(status) => statuses.push(status)}
            onReadLatest={(read) => {
              getLoaded = read
            }}
          />,
        )
      })
    }
    try {
      await render(MAP_ID, 'same-project')
      await oldStarted.promise
      await render(next.mapId, next.sourceKey)
      await waitForReact(() => {
        expect(getLoaded?.()?.map.width).toBe(next.expectedWidth)
      })
      expect(statuses.at(-1)?.status).toBe('ready')
      expect(getLoaded?.()?.tilesets.get('starter')?.get(0)?.height).toBe(15)
      expect(disk.completed).toEqual([tiles])
    } finally {
      await act(async () => {
        oldRead.resolve(undefined)
      })
    }
    await waitForReact(() => expect(loadTilesetAsset).toHaveBeenCalledTimes(2))
    await act(async () => {
      await vi.mocked(loadTilesetAsset).mock.results[1]!.value
    })
    expect(disk.completed).toEqual([tiles, tiles])
    expect(getLoaded?.()?.map.width).toBe(next.expectedWidth)
  })
})
