// @vitest-environment jsdom
import type { ProjectMap, StampTemplate } from '@type-pal/content'
import * as reforge from '@type-pal/reforge'
import { act, useSyncExternalStore } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import { waitForReact } from '../__tests__/react-io-wait.js'
import { deferred } from '../__tests__/test-promises.js'
import {
  referenceMapIndex,
  referenceTilesetState,
} from '../core/__tests__/tileset-reference-project.js'
import { sha256Hex } from '../core/binary-signature.js'
import { UpsertAssetCommand } from '../core/commands.js'
import { EditSession } from '../core/edit-session.js'
import { createEditorAssetReader } from '../core/editor-asset-reader.js'
import type { ProjectReferenceEdge } from '../core/project-reference.js'
import { loadLegalUiProject } from './__tests__/authoring-project-fixture.js'
import {
  buttonByLabel,
  chooseComboboxOption,
  comboboxByAriaLabel,
  useActEnvironment,
} from './__tests__/dom-gestures.js'
import { setCatalogSearch } from './catalog-controls-test-utils.js'
import { verifyInspectorTabs } from './inspector-tabs-test-utils.js'
import { TilesetTab } from './TilesetTab.js'

const { buildBlankProjectMap, compressGzip, encodeSpriteChunk } = reforge

const ASSET_A = 'tileset.a'
const TILESET_A = 'tiles-a'
const TILESET_B = 'tiles-b'

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  useActEnvironment()
  installBrowserHardwarePorts()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function stamp(): StampTemplate {
  return {
    id: 'tree',
    name: '树木组合',
    origin: 'authored',
    anchor: { row: 0, col: 0 },
    width: 1,
    height: 1,
    tilesetRefs: [TILESET_A],
    layers: [{ id: 'floor', name: '地面', tiles: [[0], [null]], sources: [[0], [null]] }],
    collision: [[null], [null]],
  }
}

async function mountTilesetTab(
  options: {
    diskMap?: ProjectMap
    stamps?: StampTemplate[]
    focusObjectId?: string
    loadMap?: (id: string) => Promise<ProjectMap>
  } = {},
) {
  const legal = await loadLegalUiProject('tileset-catalog')
  const state = await referenceTilesetState(
    referenceMapIndex,
    { 'map-a': buildBlankProjectMap(1, 1, TILESET_B) },
    options.stamps,
  )
  const loadMap = vi.fn(
    options.loadMap ??
      (async (id: string) => {
        if (id !== 'map-b') throw new Error(`unexpected map ${id}`)
        return options.diskMap ?? buildBlankProjectMap(1, 1, TILESET_B)
      }),
  )
  const session = new EditSession(state, { loadMap })
  const reader = createEditorAssetReader(legal.source, () => session.getState())
  const opened: ProjectReferenceEdge[] = []
  function Catalog() {
    useSyncExternalStore(
      (listener) => session.subscribe(listener),
      () => session.getVersion(),
    )
    const current = session.getState()
    return (
      <TilesetTab
        tilesets={current.tilesets ?? []}
        assetCatalog={current.assetCatalog}
        assetReader={reader}
        assetBase={legal.assetBase}
        session={session}
        mapIndex={current.mapIndex}
        focusObjectId={options.focusObjectId ?? TILESET_A}
        onOpenReference={(reference) => opened.push(reference)}
      />
    )
  }
  await act(async () => root.render(<Catalog />))
  await waitForReact(() => {
    expect(host.querySelector('[aria-label="瓦片帧预览"]')).not.toBeNull()
    expect(session.getMapReferenceBatch().done).toBe(true)
  })
  return { session, loadMap, reader, opened }
}

function visibleNames(): string[] {
  return [...host.querySelectorAll('.tileset-library-row strong')].map(
    (row) => row.textContent ?? '',
  )
}

async function changeMetadata(label: string, value: string): Promise<void> {
  const field = host.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!
  await act(async () => field.focus())
  await setCatalogSearch(field, value)
  await act(async () => field.blur())
}

async function replacementBytes(width = 2): Promise<ArrayBuffer> {
  const frame = {
    width,
    height: 2,
    pixels: Uint8Array.from({ length: 2 * width }, (_, index) => (index < width ? 3 : 5)),
    opaque: new Uint8Array(2 * width).fill(1),
  }
  return Uint8Array.from(await compressGzip(encodeSpriteChunk([frame]))).buffer
}

describe('瓦片集登记与预览', () => {
  test('深链选中目标，搜索与分类交集不偷换选中', async () => {
    await mountTilesetTab({ focusObjectId: TILESET_B })
    expect(host.querySelector('h1')?.textContent).toBe('瓦片 B')
    const select = comboboxByAriaLabel(host, '筛选瓦片集分类')
    const search = host.querySelector<HTMLInputElement>('input[aria-label="搜索瓦片集"]')!
    await chooseComboboxOption(select, '室内')
    expect(visibleNames()).toEqual(['瓦片 B'])
    await setCatalogSearch(search, TILESET_A)
    expect(visibleNames()).toEqual([])
    await chooseComboboxOption(select, '户外')
    expect(visibleNames()).toEqual(['瓦片 A'])
    expect(host.querySelector('.tileset-library-row.selected')).toBeNull()
    expect(host.querySelector('h1')?.textContent).toBe('瓦片 B')

    await setCatalogSearch(search, '不存在')
    expect(visibleNames()).toEqual([])
    await chooseComboboxOption(select, '全部分类')
    await setCatalogSearch(search, '')
    expect(visibleNames()).toEqual(['起始地形', '瓦片 A', '瓦片 B'])
    expect(host.querySelector('.tileset-library-row.selected strong')?.textContent).toBe('瓦片 B')
  })

  test('名称与分类失焦只修改登记，逐笔撤销后精确恢复', async () => {
    const { session } = await mountTilesetTab()
    const before = session.getState()
    const original = before.tilesets?.find(({ id }) => id === TILESET_A)
    await changeMetadata('瓦片集名称', '重命名瓦片集')
    await changeMetadata('瓦片集分类', 'indoor')
    const after = session.getState()
    expect(after.tilesets?.find(({ id }) => id === TILESET_A)).toEqual({
      id: TILESET_A,
      name: '重命名瓦片集',
      category: 'indoor',
      asset: ASSET_A,
    })
    expect(host.querySelector('h1')?.textContent).toBe('重命名瓦片集')
    expect(after.assetCatalog).toBe(before.assetCatalog)
    expect(after.assetBlobs).toBe(before.assetBlobs)
    await act(async () => {
      expect(session.undo()).toBe(true)
      expect(session.undo()).toBe(true)
    })
    expect(session.getState().tilesets?.find(({ id }) => id === TILESET_A)).toEqual(original)
  })

  test('选中态使用资源和引用 Tab，进入向导后退出旧检查器', async () => {
    await mountTilesetTab()
    await verifyInspectorTabs(host, '瓦片集检查器', ['资源', '引用 0'])
    await act(async () => buttonByLabel(host, '上传 PNG、WebP 或 GIF 图集').click())
    expect(host.querySelector('[role="tablist"][aria-label="瓦片集检查器"]')).toBeNull()
    expect(host.querySelector('h1')?.textContent).toBe('上传瓦片图集')
  })

  test('同路径实际资源内容更新后以新的帧尺寸重载预览', async () => {
    const { session, reader } = await mountTilesetTab()
    expect(host.querySelector('.tileset-preview-range')?.textContent).toBe('1–4 / 4 块')
    const record = reader.record(ASSET_A, 'tileset')
    const previous = await reader.readBytes(ASSET_A, 'tileset')
    const middle = await replacementBytes()
    const newest = await replacementBytes(3)
    const middleRecord = { ...record, bytes: middle.byteLength, sha256: await sha256Hex(middle) }
    const newestRecord = { ...record, bytes: newest.byteLength, sha256: await sha256Hex(newest) }
    const lateBytes = deferred<ArrayBuffer>()
    const staleLoad = deferred<{ done: ReturnType<typeof reforge.loadTilesetAsset> }>()
    const loadTileset = reforge.loadTilesetAsset
    vi.spyOn(reader, 'readBytes').mockImplementationOnce(() => lateBytes.promise)
    vi.spyOn(reforge, 'loadTilesetAsset').mockImplementationOnce((owner, asset) => {
      const done = loadTileset(owner, asset)
      staleLoad.resolve({ done })
      return done
    })
    await act(async () => {
      session.dispatch(new UpsertAssetCommand(ASSET_A, middleRecord, middle, previous))
    })
    const older = await staleLoad.promise
    try {
      expect(host.querySelector('.tileset-preview-loading')).not.toBeNull()
      await act(async () => {
        session.dispatch(new UpsertAssetCommand(ASSET_A, newestRecord, newest, middle))
      })
      await waitForReact(() =>
        expect(host.querySelector('.tileset-frame')?.getAttribute('title')).toBe('#0 · 3×2'),
      )

      // The older load can finish its own decode, but after cleanup it no longer owns live catalog access.
      const catalogAccess = vi.spyOn(reader, 'record')
      await act(async () => {
        lateBytes.resolve(middle)
        const frames = await older.done
        expect(frames.get(0)?.width).toBe(2)
      })
      expect(catalogAccess).not.toHaveBeenCalled()
      expect(host.querySelector('.tileset-preview-range')?.textContent).toBe('1–1 / 1 块')
      expect(host.querySelector('.tileset-frame')?.getAttribute('title')).toBe('#0 · 3×2')
    } finally {
      lateBytes.resolve(middle)
    }
  })
})

describe('瓦片集引用保护', () => {
  test('真实地图编辑和撤销只刷新当前事实，不重读无关地图', async () => {
    const { session, loadMap } = await mountTilesetTab()
    const before = session.getState().maps['map-a']!
    const changed = buildBlankProjectMap(1, 1, TILESET_A)
    await act(async () => {
      session.dispatch({
        label: '改变当前地图瓦片集',
        apply: (current) => ({ ...current, maps: { ...current.maps, 'map-a': changed } }),
        invert: (current) => ({ ...current, maps: { ...current.maps, 'map-a': before } }),
      })
    })
    await waitForReact(() => expect(buttonByLabel(host, '查看 1 处阻断引用')).toBeDefined())
    await act(async () => expect(session.undo()).toBe(true))
    await waitForReact(() => expect(buttonByLabel(host, '确认移除')).toBeDefined())
    expect(loadMap.mock.calls).toEqual([['map-b', 'content/maps/map-b.json']])
  })

  test('未加载地图与组合均作为可定位的移除阻断项', async () => {
    const { session, opened } = await mountTilesetTab({
      diskMap: buildBlankProjectMap(1, 1, TILESET_A),
      stamps: [stamp()],
    })
    const history = session.getHistoryVersion()
    await act(async () => buttonByLabel(host, '查看 2 处阻断引用').click())
    await act(async () => {
      buttonByLabel(host, '打开地图 地图 B').click()
      buttonByLabel(host, '打开组合 树木组合').click()
    })
    expect(opened.map((reference) => reference.locator)).toEqual([
      { kind: 'object', object: { kind: 'map', id: 'map-b' } },
      { kind: 'object', object: { kind: 'stamp', id: 'tree' } },
    ])
    expect(session.getHistoryVersion()).toBe(history)
    expect(session.getState().maps['map-b']).toBeUndefined()
  })

  test('冷地图扫描首次失败时禁止删除，重试完成才放行', async () => {
    let attempts = 0
    const { session } = await mountTilesetTab({
      loadMap: async () => {
        if (++attempts === 1) throw new Error('磁盘读取失败')
        return buildBlankProjectMap(1, 1, TILESET_B)
      },
    })
    expect(session.getMapReferenceBatch().failures).toHaveLength(1)
    await act(async () => buttonByLabel(host, '重新检查引用').click())
    await waitForReact(() => expect(buttonByLabel(host, '确认移除')).toBeDefined())
    expect(attempts).toBe(2)
    expect(host.querySelector('.ds-reference-panel')?.textContent).toContain('均未引用')
    expect(session.isDirty()).toBe(false)
    expect(session.getState().tilesets?.some(({ id }) => id === TILESET_A)).toBe(true)
  })

  test('删除读到旧字节时保留并发更新的资源和历史', async () => {
    const { session, reader } = await mountTilesetTab()
    const pending = deferred<ArrayBuffer>()
    const previous = await reader.readBytes(ASSET_A, 'tileset')
    const record = reader.record(ASSET_A, 'tileset')
    const bytes = await replacementBytes()
    const next = {
      ...record,
      path: 'assets/authored/tilesets/a-updated.rle',
      bytes: bytes.byteLength,
      sha256: await sha256Hex(bytes),
    }
    const read = vi.spyOn(reader, 'readBytes').mockImplementationOnce(() => pending.promise)
    try {
      await act(async () => buttonByLabel(host, '确认移除').click())
      expect(read).toHaveBeenCalledWith(ASSET_A, 'tileset')
      await act(async () => {
        session.dispatch(new UpsertAssetCommand(ASSET_A, next, bytes, previous))
      })
      const history = session.getHistoryVersion()
      await act(async () => pending.resolve(previous))
      await waitForReact(() =>
        expect(host.querySelector('.tileset-error')?.textContent).toContain('瓦片集或源资源已变化'),
      )
      expect(session.getHistoryVersion()).toBe(history)
      expect(reader.record(ASSET_A, 'tileset')).toEqual(next)
      expect(session.getState().tilesets?.some(({ id }) => id === TILESET_A)).toBe(true)
    } finally {
      pending.resolve(previous)
    }
  })
})
