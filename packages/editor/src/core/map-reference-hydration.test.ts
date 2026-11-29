import type { MapIndexV1, ProjectMap } from '@type-pal/content'
import { buildBlankProjectMap } from '@type-pal/reforge'
import { describe, expect, test, vi } from 'vitest'
import {
  referenceMapIndex as mapIndex,
  referenceTilesetState as openState,
} from './__tests__/tileset-reference-project.js'
import { EditSession } from './edit-session.js'
import { tilesetUsageReferences } from './tileset-references.js'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (cause: unknown) => void
  const promise = new Promise<T>((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}

describe('map reference scans and document hydration', () => {
  test('discards a late old-path result and continues until the latest map index is covered', async () => {
    const oldRead = deferred<ProjectMap>()
    const newRead = deferred<ProjectMap>()
    const addedRead = deferred<ProjectMap>()
    const loadMap = vi
      .fn<(id: string, path: string) => Promise<ProjectMap>>()
      .mockImplementationOnce(() => oldRead.promise)
      .mockImplementationOnce(() => newRead.promise)
      .mockImplementationOnce(() => addedRead.promise)
    const initialIndex: MapIndexV1 = {
      version: 1,
      maps: [{ id: 'map-a', name: '旧地图', path: 'content/maps/old.json' }],
    }
    const session = new EditSession(await openState(initialIndex), { loadMap })
    const scan = session.ensureMapReferencesIndexed()
    await vi.waitFor(() => expect(loadMap).toHaveBeenCalledTimes(1))
    session.dispatch({
      label: '替换地图路径',
      apply: (current) => ({
        ...current,
        mapIndex: {
          version: 1,
          maps: [
            ...current.mapIndex.maps.filter(({ id }) => id === 'start'),
            { id: 'map-a', name: '新地图', path: 'content/maps/new.json' },
            { id: 'map-b', name: '新增地图', path: 'content/maps/added.json' },
          ],
        },
      }),
      invert: (current) => current,
    })
    oldRead.resolve(buildBlankProjectMap(1, 1, 'tiles-a'))
    await vi.waitFor(() => expect(loadMap).toHaveBeenCalledTimes(3))
    expect(loadMap.mock.calls[1]).toEqual(['map-a', 'content/maps/new.json'])
    expect(loadMap.mock.calls[2]).toEqual(['map-b', 'content/maps/added.json'])
    newRead.resolve(buildBlankProjectMap(1, 1, 'tiles-b'))
    addedRead.resolve(buildBlankProjectMap(1, 1, 'tiles-b'))

    const batch = await scan
    expect(batch.coverage.filter(({ mapId }) => mapId !== 'start')).toMatchObject([
      { mapId: 'map-a', path: 'content/maps/new.json' },
      { mapId: 'map-b', path: 'content/maps/added.json' },
    ])
    expect(tilesetUsageReferences(batch, 'tiles-a')).toEqual([])
    expect(Object.keys(session.getState().maps)).toEqual(['start'])
  })

  test('does not start a stale read for a later captured map after its identity changes', async () => {
    const blockers = Array.from({ length: 6 }, () => deferred<ProjectMap>())
    const currentSecondRead = deferred<ProjectMap>()
    const loadMap = vi.fn((id: string, path: string) => {
      if (id.startsWith('blocker-')) return blockers[Number(id.slice('blocker-'.length))]!.promise
      if (id === 'map-b' && path === 'content/maps/map-b-new.json') return currentSecondRead.promise
      throw new Error(`不应读取旧目标 ${id}:${path}`)
    })
    const blockedIndex: MapIndexV1 = {
      version: 1,
      maps: [
        ...blockers.map((_, index) => ({
          id: `blocker-${index}`,
          name: `阻塞地图 ${index}`,
          path: `content/maps/blocker-${index}.json`,
        })),
        { id: 'map-b', name: '目标地图', path: 'content/maps/map-b-old.json' },
      ],
    }
    const session = new EditSession(await openState(blockedIndex), { loadMap })
    const scan = session.ensureMapReferencesIndexed()
    await vi.waitFor(() => expect(loadMap).toHaveBeenCalledTimes(6))
    session.dispatch({
      label: '更新第二张地图路径',
      apply: (current) => ({
        ...current,
        mapIndex: {
          version: 1,
          maps: current.mapIndex.maps.map((entry) =>
            entry.id === 'map-b' ? { ...entry, path: 'content/maps/map-b-new.json' } : entry,
          ),
        },
      }),
      invert: (current) => current,
    })
    const hydrate = session.ensureMapLoaded('map-b')
    await vi.waitFor(() => expect(loadMap).toHaveBeenCalledTimes(7))
    for (const blocker of blockers) blocker.resolve(buildBlankProjectMap(1, 1, 'tiles-b'))
    currentSecondRead.resolve(buildBlankProjectMap(1, 1, 'tiles-b'))
    await Promise.all([scan, hydrate])

    expect(loadMap.mock.calls).not.toContainEqual(['map-b', 'content/maps/map-b-old.json'])
    expect(loadMap).toHaveBeenCalledWith('map-b', 'content/maps/map-b-new.json')
  })

  test('prefers an in-session map edit over a late disk scan result', async () => {
    const pending = deferred<ProjectMap>()
    const oneMapIndex: MapIndexV1 = { version: 1, maps: [mapIndex.maps[0]!] }
    const loadMap = vi.fn(() => pending.promise)
    const session = new EditSession(await openState(oneMapIndex), { loadMap })
    const scan = session.ensureMapReferencesIndexed()
    await vi.waitFor(() => expect(loadMap).toHaveBeenCalledOnce())
    const edited = buildBlankProjectMap(1, 1, 'tiles-a')
    session.dispatch({
      label: '编辑当前地图',
      apply: (current) => ({ ...current, maps: { ...current.maps, 'map-a': edited } }),
      invert: (current) => current,
    })
    pending.resolve(buildBlankProjectMap(1, 1, 'tiles-b'))

    const batch = await scan
    expect(loadMap).toHaveBeenCalledOnce()
    expect(tilesetUsageReferences(batch, 'tiles-a')).toHaveLength(1)
    expect(tilesetUsageReferences(batch, 'tiles-b')).toEqual([])
    expect(batch.coverage.find(({ mapId }) => mapId === 'map-a')?.mapRevision).toBe(
      session.getMapRevision('map-a'),
    )
  })

  test('shares one raw read when fact scanning starts before map hydration', async () => {
    const pending = deferred<ProjectMap>()
    const oneMapIndex: MapIndexV1 = { version: 1, maps: [mapIndex.maps[0]!] }
    const loadMap = vi.fn(() => pending.promise)
    const session = new EditSession(await openState(oneMapIndex), { loadMap })
    const scan = session.ensureMapReferencesIndexed()
    await vi.waitFor(() => expect(loadMap).toHaveBeenCalledOnce())
    const hydrate = session.ensureMapLoaded('map-a')
    await Promise.resolve()
    expect(loadMap).toHaveBeenCalledOnce()

    pending.resolve(buildBlankProjectMap(1, 1, 'tiles-a'))
    await hydrate
    const batch = await scan
    expect(session.getState().maps['map-a']).toBeDefined()
    expect(tilesetUsageReferences(batch, 'tiles-a')).toHaveLength(1)
    expect(batch.coverage.find(({ mapId }) => mapId === 'map-a')?.mapRevision).toBe(
      session.getMapRevision('map-a'),
    )
  })
})
