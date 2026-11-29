import type { MapIndexV1, ProjectMap, StampTemplate } from '@type-pal/content'
import {
  buildBlankProjectMap,
  paintProjectMapTiles,
  withProjectMapStampPlacements,
} from '@type-pal/reforge'
import { describe, expect, test, vi } from 'vitest'
import {
  referenceMapIndex as mapIndex,
  referenceTilesetState as openState,
} from './__tests__/tileset-reference-project.js'
import { EditSession } from './edit-session.js'
import { DeleteStampTemplateCommand } from './stamp-commands.js'
import { RemoveTilesetCommand } from './tileset-commands.js'
import {
  assertTilesetRemovalAllowed,
  assertTilesetReplacementAllowed,
  StampDeletionProof,
  stampPlacementReferences,
  TilesetRemovalProof,
  TilesetReplacementProof,
  tilesetUsageReferences,
} from './tileset-references.js'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (cause: unknown) => void
  const promise = new Promise<T>((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}

function stamp(tilesetId: string): StampTemplate {
  return {
    id: 'tree',
    name: '树',
    origin: 'authored',
    width: 1,
    height: 1,
    anchor: { row: 0, col: 0 },
    tilesetRefs: [tilesetId],
    layers: [{ id: 'floor', name: '地面', tiles: [[0], [null]], sources: [[0], [null]] }],
    collision: [[null], [null]],
  }
}

describe('author asset reference proofs', () => {
  test('scans exact id/path without hydrating maps and publishes unified map/stamp edges', async () => {
    const maps = {
      'map-a': buildBlankProjectMap(1, 1, 'tiles-b'),
      'map-b': buildBlankProjectMap(1, 1, 'tiles-a'),
    }
    const loadMap = vi.fn(async (id: string, path: string) => {
      expect(path).toBe(mapIndex.maps.find((entry) => entry.id === id)?.path)
      if (id === 'map-a' || id === 'map-b') return maps[id]
      throw new Error(`未登记的测试地图 ${id}`)
    })
    const session = new EditSession(await openState(mapIndex, {}, [stamp('tiles-a')]), { loadMap })
    const before = {
      version: session.getVersion(),
      history: session.getHistoryVersion(),
      revisionA: session.getMapRevision('map-a'),
      dirty: session.isDirty(),
    }

    const batch = await session.ensureMapReferencesIndexed()

    expect(loadMap.mock.calls).toEqual([
      ['map-a', 'content/maps/map-a.json'],
      ['map-b', 'content/maps/map-b.json'],
    ])
    expect(batch).toMatchObject({ completed: 3, total: 3, done: true, failures: [] })
    expect(Object.keys(session.getState().maps)).toEqual(['start'])
    expect(session.getVersion()).toBe(before.version)
    expect(session.getHistoryVersion()).toBe(before.history)
    expect(session.getMapRevision('map-a')).toBe(before.revisionA)
    expect(session.isDirty()).toBe(before.dirty)
    expect(tilesetUsageReferences(batch, 'tiles-a')).toMatchObject([
      {
        source: { owner: { kind: 'map', id: 'map-b' } },
        relation: { kind: 'tileset-use' },
        deletePolicy: 'replace-suggest',
      },
      {
        source: { owner: { kind: 'stamp', id: 'tree' } },
        relation: { kind: 'tileset-use' },
        deletePolicy: 'replace-suggest',
      },
    ])
    expect(() => TilesetRemovalProof.fromBatch(batch, session.getState(), 'tiles-a')).toThrow(
      /仍被 2 个/,
    )
  })

  test('fails closed on read errors and never creates a proof from partial coverage', async () => {
    const loadMap = vi.fn(async (id: string) => {
      if (id === 'map-b') throw new Error('磁盘读取失败')
      return buildBlankProjectMap(1, 1, 'tiles-b')
    })
    const session = new EditSession(await openState(mapIndex), {
      loadMap,
    })
    const batch = await session.ensureMapReferencesIndexed()
    expect(batch.failures).toEqual([
      expect.objectContaining({ mapId: 'map-b', message: '磁盘读取失败' }),
    ])
    expect(() => TilesetRemovalProof.fromBatch(batch, session.getState(), 'tiles-a')).toThrow(
      /扫描不完整/,
    )

    const retried = await session.ensureMapReferencesIndexed({ retryFailures: true })
    expect(retried.failures).toEqual([
      expect.objectContaining({ mapId: 'map-b', message: '磁盘读取失败' }),
    ])
    expect(loadMap).toHaveBeenCalledTimes(3)
  })

  test('an in-flight hydrate makes an old complete proof fail closed until current facts land', async () => {
    const hydrateRead = deferred<ProjectMap>()
    let reads = 0
    const oneMapIndex: MapIndexV1 = { version: 1, maps: [mapIndex.maps[0]!] }
    const session = new EditSession(await openState(oneMapIndex), {
      loadMap: async () => {
        reads++
        if (reads === 1) return buildBlankProjectMap(1, 1, 'tiles-b')
        return hydrateRead.promise
      },
    })
    const complete = await session.ensureMapReferencesIndexed()
    const proof = TilesetRemovalProof.fromBatch(complete, session.getState(), 'tiles-a')
    const command = new RemoveTilesetCommand(
      'tiles-a',
      proof,
      (current) => session.getCurrentMapReferenceBatch(current),
      session.getState().assetBlobs['assets/authored/tilesets/a.rle'],
    )
    const hydrate = session.ensureMapLoaded('map-a')
    await vi.waitFor(() => expect(reads).toBe(2))
    expect(session.getMapReferenceBatch()).toMatchObject({ running: true, done: false })
    const historyBefore = session.getHistoryVersion()
    expect(() => session.dispatch(command)).toThrow(/扫描不完整/)
    expect(session.getHistoryVersion()).toBe(historyBefore)
    expect(session.getState().tilesets?.some((entry) => entry.id === 'tiles-a')).toBe(true)

    hydrateRead.resolve(buildBlankProjectMap(1, 1, 'tiles-a'))
    await hydrate
    expect(tilesetUsageReferences(session.getMapReferenceBatch(), 'tiles-a')).toHaveLength(1)
  })

  test('delete and redo recheck the current batch after a non-history hydrate', async () => {
    let diskTileset = 'tiles-b'
    const session = new EditSession(await openState(mapIndex), {
      loadMap: async () => buildBlankProjectMap(1, 1, diskTileset),
    })
    const batch = await session.ensureMapReferencesIndexed()
    const proof = TilesetRemovalProof.fromBatch(batch, session.getState(), 'tiles-a')
    const command = new RemoveTilesetCommand(
      'tiles-a',
      proof,
      (current) => session.getCurrentMapReferenceBatch(current),
      session.getState().assetBlobs['assets/authored/tilesets/a.rle'],
    )

    session.dispatch(command)
    expect(session.getState().tilesets?.map(({ id }) => id)).toEqual(['starter', 'tiles-b'])
    expect(session.undo()).toBe(true)
    diskTileset = 'tiles-a'
    await session.ensureMapLoaded('map-a')
    expect(() => session.redo()).toThrow(/事实已变化/)
    expect(session.getState().tilesets?.map(({ id }) => id)).toEqual([
      'starter',
      'tiles-a',
      'tiles-b',
    ])
    expect(session.canRedo()).toBe(true)
  })

  test('stamp delete permits confirmed snapshot refs but redo rejects a changed placement set', async () => {
    const point = { row: 0, col: 0 }
    const loaded = paintProjectMapTiles(buildBlankProjectMap(1, 1, 'tiles-b'), [
      { ...point, layerId: 'floor', tileId: 1, tilesetId: 'tiles-b', height: 0 },
    ])
    const place = (id: string) =>
      withProjectMapStampPlacements(loaded, [
        {
          id,
          sourceStampId: 'tree',
          anchor: point,
          visualSlots: [{ ...point, layerId: 'floor' }],
          gridPoints: [],
        },
      ])
    let diskMap = place('first-placement')
    const oneMapIndex: MapIndexV1 = { version: 1, maps: [mapIndex.maps[0]!] }
    const session = new EditSession(await openState(oneMapIndex, {}, [stamp('tiles-b')]), {
      loadMap: async () => diskMap,
    })
    const batch = await session.ensureMapReferencesIndexed()
    const edges = stampPlacementReferences(batch, 'tree')
    expect(edges).toMatchObject([
      { target: { kind: 'stamp', id: 'tree' }, relation: { kind: 'stamp-placement-source' } },
    ])
    expect(stampPlacementReferences(batch, 'missing-stamp')).toEqual([])
    const proof = StampDeletionProof.fromBatch(batch, 'tree')
    expect(proof.referenceCount).toBe(1)
    const command = new DeleteStampTemplateCommand('tree', proof, (current) =>
      session.getCurrentMapReferenceBatch(current),
    )

    expect(session.dispatch(command)).toBe(true)
    expect(session.getState().stamps).toEqual([])
    expect(session.undo()).toBe(true)
    diskMap = place('late-placement')
    await session.ensureMapLoaded('map-a')

    expect(stampPlacementReferences(session.getMapReferenceBatch(), 'tree')).toHaveLength(1)
    expect(() => session.redo()).toThrow(/事实已变化|来源引用已变化/)
    expect(session.getState().stamps).toHaveLength(1)
    expect(session.canRedo()).toBe(true)
  })

  test('地图覆盖和记录相同但扫描 generation 已更换，需重新取得移除确认', async () => {
    const session = new EditSession(await openState({ version: 1, maps: [] }))
    const previous = await session.ensureMapReferencesIndexed()
    const proof = TilesetRemovalProof.fromBatch(previous, session.getState(), 'tiles-a')
    const before = session.getState()
    const current = (state: typeof before) => session.getCurrentMapReferenceBatch(state)
    expect(() => assertTilesetRemovalAllowed(before, 'tiles-a', proof, current)).not.toThrow()
    session.dispatch({
      label: '以新快照刷新相同地图索引',
      apply: (state) => ({ ...state, mapIndex: structuredClone(state.mapIndex) }),
      invert: () => before,
    })
    const refreshed = await session.ensureMapReferencesIndexed()
    expect(refreshed.coverage).toEqual(previous.coverage)
    expect(refreshed.generation).not.toBe(previous.generation)
    expect(() =>
      assertTilesetRemovalAllowed(session.getState(), 'tiles-a', proof, current),
    ).toThrow('地图引用事实已变化')
    const fresh = TilesetRemovalProof.fromBatch(refreshed, session.getState(), 'tiles-a')
    expect(() =>
      assertTilesetRemovalAllowed(session.getState(), 'tiles-a', fresh, current),
    ).not.toThrow()
  })

  test('共享替换许可分别拒绝零帧、缺目标、错误确认对象和记录变更', async () => {
    const session = new EditSession(await openState({ version: 1, maps: [] }))
    const before = session.getState()
    const batch = await session.ensureMapReferencesIndexed()
    const current = (state: typeof before) => session.getCurrentMapReferenceBatch(state)
    const previousRecord = before.assetCatalog.assets['tileset.a']
    if (!previousRecord) throw new Error('缺少已登记瓦片集')
    const asset = 'tileset.a'
    const options = { asset, previousRecord, definitions: [{ id: 'tiles-a', asset }] }
    expect(() => TilesetReplacementProof.fromBatch(batch, 'tiles-a', 0, options)).toThrow(
      '替换瓦片集必须含帧',
    )
    expect(() => TilesetReplacementProof.fromBatch(batch, 'tiles-b', 4, options)).toThrow(
      '共享瓦片集影响范围不含当前定义',
    )
    const proof = TilesetReplacementProof.fromBatch(batch, 'tiles-a', 4, options)
    expect(() =>
      assertTilesetReplacementAllowed(before, 'tiles-a', asset, proof, current),
    ).not.toThrow()
    expect(() => assertTilesetReplacementAllowed(before, 'tiles-b', asset, proof, current)).toThrow(
      '替换瓦片集前必须完成全项目引用扫描',
    )
    session.dispatch({
      label: '替换期间资源登记变化',
      apply: (state) => ({
        ...state,
        assetCatalog: {
          ...state.assetCatalog,
          assets: {
            ...state.assetCatalog.assets,
            [asset]: { ...previousRecord, label: '重新登记的来源' },
          },
        },
      }),
      invert: () => before,
    })
    const after = session.getState()
    expect(() => assertTilesetReplacementAllowed(after, 'tiles-a', asset, proof, current)).toThrow(
      '瓦片集资源已变化',
    )
    expect(proof.previousRecord).toEqual(previousRecord)
    expect(session.getState()).toBe(after)
  })

  test('没有确认凭据的移除不请求引用批', async () => {
    const before = await openState({ version: 1, maps: [] })
    expect(() =>
      assertTilesetRemovalAllowed(before, 'tiles-a', undefined, () => {
        throw new Error('缺许可时不能发起当前引用读取')
      }),
    ).toThrow('移除瓦片集前必须完成全项目引用扫描')
  })
})
