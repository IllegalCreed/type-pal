import type { ProjectMap } from '@type-pal/content'
import {
  buildBlankProjectMap,
  buildProjectMapLayer,
  insertProjectMapLayer,
  paintProjectMapCollision,
  paintProjectMapTiles,
  projectMapStampPlacements,
  withProjectMapStampPlacements,
} from '@type-pal/reforge'
import { describe, expect, test } from 'vitest'
import { loadBoundaryProject } from './__tests__/cursor-command-boundary-fixtures.js'
import {
  CreateMapAssetCommand,
  DeleteMapAssetCommand,
  DuplicateMapAssetCommand,
  RemoveProjectMapLayerCommand,
  ResizeProjectMapCommand,
} from './commands.js'
import { EditSession } from './edit-session.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'
import {
  inspectStampStructureImpact,
  resolveStampStructureOperation,
  StampStructureLifecycleError,
} from './stamp-lifecycle.js'

function fixtureMap(): ProjectMap {
  let map: ProjectMap = buildBlankProjectMap(3, 2, 'starter')
  map = insertProjectMapLayer(map, buildProjectMapLayer(map, 'objects', '物件'))
  map = paintProjectMapTiles(map, [
    { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: 'starter', height: 0 },
    { layerId: 'objects', row: 1, col: 0, tileId: 0, tilesetId: 'starter', height: 3 },
    { layerId: 'floor', row: 3, col: 2, tileId: 1, tilesetId: 'starter', height: 0 },
  ])
  map = paintProjectMapCollision(map, [
    { row: 1, col: 0, value: 5 },
    { row: 3, col: 2, value: 6 },
  ])
  return withProjectMapStampPlacements(map, [
    {
      id: 'span',
      sourceStampName: '跨层树',
      anchor: { row: 0, col: 0 },
      visualSlots: [
        { layerId: 'floor', row: 0, col: 0 },
        { layerId: 'objects', row: 1, col: 0 },
      ],
      gridPoints: [{ row: 1, col: 0 }],
    },
    {
      id: 'edge',
      sourceStampName: '边缘组合',
      anchor: { row: 3, col: 2 },
      visualSlots: [{ layerId: 'floor', row: 3, col: 2 }],
      gridPoints: [{ row: 3, col: 2 }],
    },
  ])
}

async function openPlacedMap() {
  const { state } = await loadBoundaryProject('placed-map-structure')
  const session = new EditSession(state)
  session.dispatch(
    new CreateMapAssetCommand(
      { id: 'map-a', name: '地图 A', path: 'content/maps/map-a.json' },
      fixtureMap(),
    ),
  )
  session.markSaved()
  const readMap = (id = 'map-a') => {
    const map = session.getState().maps[id]
    if (!map) throw new Error(`地图工作区缺已登记的组合地图 "${id}"`)
    return map
  }
  return { map: readMap(), readMap, session }
}

const writable = { hiddenLayerIds: [], lockedLayerIds: [] }

describe('placed stamp ownership across map structure edits', () => {
  test('impact 只包含真正受删层/缩图影响的 placement', () => {
    const map = fixtureMap()
    expect(
      inspectStampStructureImpact(map, { kind: 'remove-layer', layerId: 'objects' }).placementIds,
    ).toEqual(['span'])
    expect(
      inspectStampStructureImpact(map, { kind: 'resize', width: 2, height: 1 }).placementIds,
    ).toEqual(['edge'])
    expect(
      inspectStampStructureImpact(map, { kind: 'resize', width: 4, height: 3 }).placementIds,
    ).toEqual([])
  })

  test('layer removal rejects by default and each resolution is one undoable edit', async () => {
    const { map, readMap, session } = await openPlacedMap()
    const before = session.getState()
    const version = session.getHistoryVersion()
    expect(() => session.dispatch(new RemoveProjectMapLayerCommand('map-a', 'objects'))).toThrow(
      expect.objectContaining({ name: StampStructureLifecycleError.name, placementIds: ['span'] }),
    )
    expect(session.getState()).toBe(before)
    expect(session.getHistoryVersion()).toBe(version)
    expect(session.isDirty()).toBe(false)

    const ungroup = new RemoveProjectMapLayerCommand('map-a', 'objects', {
      resolution: 'ungroup',
      permission: writable,
    })
    expect(session.dispatch(ungroup)).toBe(true)
    const ungroupedMap = readMap()
    expect(ungroupedMap.layers.map((layer) => layer.id)).toEqual(['floor'])
    expect(projectMapStampPlacements(ungroupedMap).map((placement) => placement.id)).toEqual([
      'edge',
    ])
    expect(ungroupedMap.layers[0]?.tiles[0]?.[0]).toBe(1)
    expect(ungroupedMap.collision[1]?.[0]).toBe(5)
    expect(session.undo()).toBe(true)
    expect(session.getState().maps['map-a']).toBe(map)

    const removeGroup = new RemoveProjectMapLayerCommand('map-a', 'objects', {
      resolution: 'delete-groups',
      permission: writable,
    })
    expect(session.dispatch(removeGroup)).toBe(true)
    const deletedMap = readMap()
    expect(deletedMap.layers[0]?.tiles[0]?.[0]).toBeNull()
    expect(deletedMap.collision[1]?.[0]).toBe(0)
    expect(projectMapStampPlacements(deletedMap).map((placement) => placement.id)).toEqual(['edge'])
    expect(session.undo()).toBe(true)
    expect(session.getState().maps['map-a']).toBe(map)
  })

  test('cropping needs explicit resolution while expansion keeps both groups', async () => {
    const { map, readMap, session } = await openPlacedMap()
    expect(() => session.dispatch(new ResizeProjectMapCommand('map-a', 2, 1))).toThrow(
      expect.objectContaining({ placementIds: ['edge'] }),
    )

    const shrink = new ResizeProjectMapCommand('map-a', 2, 1, {
      resolution: 'ungroup',
      permission: writable,
    })
    expect(session.dispatch(shrink)).toBe(true)
    const shrunk = readMap()
    expect(shrunk).toMatchObject({ width: 2, height: 1 })
    expect(projectMapStampPlacements(shrunk).map(({ id }) => id)).toEqual(['span'])
    expect(session.undo()).toBe(true)
    expect(session.getState().maps['map-a']).toBe(map)

    expect(session.dispatch(new ResizeProjectMapCommand('map-a', 4, 3))).toBe(true)
    const expanded = readMap()
    expect(projectMapStampPlacements(expanded).map(({ id }) => id)).toEqual(['edge', 'span'])
  })

  test.each([
    {
      resolution: 'ungroup',
      permission: { hiddenLayerIds: [], lockedLayerIds: ['floor'] },
      code: 'locked-layer',
    },
    {
      resolution: 'delete-groups',
      permission: { hiddenLayerIds: ['floor'], lockedLayerIds: [] },
      code: 'hidden-layer',
    },
  ] as const)('$resolution needs permission on every affected group layer', ({
    code,
    ...options
  }) => {
    const map = fixtureMap()
    const before = structuredClone(map)
    expect(() =>
      resolveStampStructureOperation(map, { kind: 'remove-layer', layerId: 'objects' }, options),
    ).toThrow(expect.objectContaining({ issues: [expect.objectContaining({ code })] }))
    expect(map).toEqual(before)
  })

  test('对话确认持有 beforeMap 引用，任何中途地图变化都 fail-loud', () => {
    const map = fixtureMap()
    const changed = paintProjectMapCollision(map, [{ row: 0, col: 1, value: 2 }])
    expect(() =>
      resolveStampStructureOperation(
        changed,
        { kind: 'remove-layer', layerId: 'objects' },
        {
          resolution: 'ungroup',
          permission: writable,
          expectedMap: map,
        },
      ),
    ).toThrow(/确认已过期/)
  })

  test('cloning and deleting a map keeps stamp group ownership in that map document', async () => {
    const { map, readMap, session } = await openPlacedMap()
    const duplicate = new DuplicateMapAssetCommand('map-a', {
      id: 'map-copy',
      name: '地图副本',
      path: 'content/maps/map-copy.json',
    })
    expect(session.dispatch(duplicate)).toBe(true)
    const copy = readMap('map-copy')
    expect(projectMapStampPlacements(copy).map(({ id }) => id)).toEqual(['edge', 'span'])
    expect(copy).not.toBe(map)
    expect(copy.layers).not.toBe(map.layers)
    expect(session.undo()).toBe(true)
    expect(session.getState().maps['map-copy']).toBeUndefined()

    expect(
      session.dispatch(new DeleteMapAssetCommand('map-a', collectCurrentProjectReferenceIndex)),
    ).toBe(true)
    expect(session.getState().maps['map-a']).toBeUndefined()
    expect(session.undo()).toBe(true)
    expect(projectMapStampPlacements(readMap()).map(({ id }) => id)).toEqual(['edge', 'span'])
  })
})
