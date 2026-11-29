import type { ProjectMap, StampPlacementGroupV1 } from '@type-pal/content'
import {
  buildBlankProjectMap,
  buildProjectMapLayer,
  insertProjectMapLayer,
  paintProjectMapTiles,
  withProjectMapStampPlacements,
} from '@type-pal/reforge'
import { describe, expect, test } from 'vitest'
import { editorStateWithMap, legalGroupMap } from './__tests__/cursor-map-logic-fixtures.js'
import { EditSession } from './edit-session.js'
import { visualSlotKey } from './map-selection.js'
import { TransformStampPlacementsCommand } from './stamp-group-command.js'
import { planStampGroupMove } from './stamp-group-transform.js'
import {
  buildStampPlacementIndex,
  directStampPlacementOwners,
  floodFillStampPlacementTiles,
  inheritStampPlacementIndex,
  seedStampPlacementIndexDelta,
  stampCollisionOwner,
  stampVisualOwner,
} from './stamp-ownership.js'

function filledMap(width: number, height: number): ProjectMap {
  const map = buildBlankProjectMap(width, height, 'tiles')
  return {
    ...map,
    layers: map.layers.map((layer) => ({
      ...layer,
      tiles: layer.tiles.map((row) => row.map(() => 1)),
      sources: layer.sources.map((row) => row.map(() => 0)),
    })),
  }
}

function placement(
  id: string,
  visualSlots: StampPlacementGroupV1['visualSlots'],
  gridPoints: StampPlacementGroupV1['gridPoints'],
): StampPlacementGroupV1 {
  const anchor = visualSlots[0] ?? gridPoints[0] ?? { row: 0, col: 0 }
  return {
    id,
    anchor: { row: anchor.row, col: anchor.col },
    visualSlots: visualSlots.map((ref) => ({ ...ref })),
    gridPoints: gridPoints.map((ref) => ({ ...ref })),
  }
}

function expectSameOwners<K, V>(
  indexed: { readonly size: number; get(key: K): V | undefined },
  direct: ReadonlyMap<K, V>,
): void {
  expect(indexed.size).toBe(direct.size)
  for (const [key, owner] of direct) expect(indexed.get(key)).toBe(owner)
}

describe('stamp ownership derived index', () => {
  test('3000 groups × 20 members build exact owners once and cached lookup does not rescan authoring', () => {
    const width = 200
    const placements = Array.from({ length: 3_000 }, (_, placementIndex) => {
      const visualSlots = Array.from({ length: 12 }, (_, memberIndex) => {
        const index = placementIndex * 12 + memberIndex
        return { layerId: 'floor', row: Math.floor(index / width), col: index % width }
      })
      const gridPoints = Array.from({ length: 8 }, (_, memberIndex) => {
        const index = placementIndex * 8 + memberIndex
        return { row: Math.floor(index / width), col: index % width }
      })
      return placement(
        `placement-${placementIndex.toString().padStart(4, '0')}`,
        visualSlots,
        gridPoints,
      )
    })
    const map = withProjectMapStampPlacements(filledMap(width, 90), placements)
    expect(map.version).toBe(4)

    let authoringReads = 0
    const observed = { ...map }
    Object.defineProperty(observed, 'authoring', {
      enumerable: true,
      get: () => {
        authoringReads++
        return map.authoring
      },
    })

    const index = buildStampPlacementIndex(observed)
    const readsAfterBuild = authoringReads
    expect(index.byId.size).toBe(3_000)
    expect(index.visualOwnerByKey.size).toBe(36_000)
    expect(index.collisionOwnerByKey.size).toBe(24_000)
    expect(buildStampPlacementIndex(observed)).toBe(index)

    let found = 0
    for (let query = 0; query < 10_000; query++) {
      const memberIndex = query % 36_000
      const key = visualSlotKey({
        layerId: 'floor',
        row: Math.floor(memberIndex / width),
        col: memberIndex % width,
      })
      if (index.visualOwnerByKey.has(key)) found++
    }
    expect(found).toBe(10_000)
    expect(authoringReads).toBe(readsAfterBuild)

    const direct = directStampPlacementOwners(observed)
    expectSameOwners(index.visualOwnerByKey, direct.visual)
    expectSameOwners(index.collisionOwnerByKey, direct.collision)
  })

  test('delta seed removes and upserts only affected ownership while ordinary map edits share the index', () => {
    const basePlacements = [
      placement('a', [{ layerId: 'floor', row: 0, col: 0 }], [{ row: 0, col: 0 }]),
      placement('b', [{ layerId: 'floor', row: 1, col: 0 }], [{ row: 1, col: 0 }]),
      placement('c', [{ layerId: 'floor', row: 2, col: 0 }], [{ row: 2, col: 0 }]),
    ]
    const before = withProjectMapStampPlacements(filledMap(8, 8), basePlacements)
    const beforeIndex = buildStampPlacementIndex(before)
    const changedA = placement(
      'a',
      [
        { layerId: 'floor', row: 4, col: 1 },
        { layerId: 'floor', row: 3, col: 1 },
      ],
      [
        { row: 4, col: 1 },
        { row: 3, col: 1 },
      ],
    )
    const addedD = placement('d', [{ layerId: 'floor', row: 1, col: 0 }], [{ row: 1, col: 0 }])
    const after = withProjectMapStampPlacements(filledMap(8, 8), [
      changedA,
      basePlacements[2]!,
      addedD,
    ])

    const seeded = seedStampPlacementIndexDelta(before, after, {
      removedPlacementIds: ['b'],
      upsertPlacementIds: [changedA.id, addedD.id],
    })
    const direct = directStampPlacementOwners(after)
    expect(buildStampPlacementIndex(after)).toBe(seeded)
    expect(seeded.byId.size).toBe(3)
    expect(seeded.byId.has('b')).toBe(false)
    expect(seeded.byId.get('a')).toEqual(
      after.authoring?.stampPlacements.find((candidate) => candidate.id === 'a'),
    )
    expect(seeded.visualOwnerByKey.has(visualSlotKey({ layerId: 'floor', row: 0, col: 0 }))).toBe(
      false,
    )
    expect(seeded.visualOwnerByKey.get(visualSlotKey({ layerId: 'floor', row: 2, col: 0 }))).toBe(
      'c',
    )
    expect(seeded.visualOwnerByKey.get(visualSlotKey({ layerId: 'floor', row: 1, col: 0 }))).toBe(
      'd',
    )
    expectSameOwners(seeded.visualOwnerByKey, direct.visual)
    expectSameOwners(seeded.collisionOwnerByKey, direct.collision)

    const ordinaryEdit = {
      ...after,
      layers: after.layers.map((layer) => ({ ...layer, name: `${layer.name}*` })),
    }
    inheritStampPlacementIndex(after, ordinaryEdit)
    expect(buildStampPlacementIndex(ordinaryEdit)).toBe(seeded)
    expect(buildStampPlacementIndex(before)).toBe(beforeIndex)
  })

  test('long edit sessions compact bounded overlay chains without changing owner semantics', () => {
    let current = withProjectMapStampPlacements(filledMap(8, 40), [
      placement('moving', [{ layerId: 'floor', row: 0, col: 0 }], [{ row: 0, col: 0 }]),
    ])
    buildStampPlacementIndex(current)

    for (let step = 1; step <= 80; step++) {
      const nextPlacement = placement(
        'moving',
        [{ layerId: 'floor', row: step % 70, col: step % 8 }],
        [{ row: step % 70, col: step % 8 }],
      )
      const next = withProjectMapStampPlacements(filledMap(8, 40), [nextPlacement])
      seedStampPlacementIndexDelta(current, next, { upsertPlacementIds: [nextPlacement.id] })
      current = next
    }

    const indexed = buildStampPlacementIndex(current)
    const direct = directStampPlacementOwners(current)
    expectSameOwners(indexed.visualOwnerByKey, direct.visual)
    expectSameOwners(indexed.collisionOwnerByKey, direct.collision)
  })
})

describe('组合归属的读取和实际编辑', () => {
  test('stampVisualOwner/stampCollisionOwner 在真实放置图上精确返回 id，普通邻格 undefined', () => {
    const map = legalGroupMap()
    const mapSnap = structuredClone(map)
    const visualRef = { layerId: 'floor', row: 0, col: 0 }
    const collisionRef = { row: 1, col: 0 }
    const visualSnap = structuredClone(visualRef)
    const collisionSnap = structuredClone(collisionRef)
    expect(stampVisualOwner(map, visualRef)).toBe('tree-a')
    expect(stampVisualOwner(map, { layerId: 'objects', row: 1, col: 0 })).toBe('tree-a')
    expect(stampCollisionOwner(map, collisionRef)).toBe('tree-a')
    expect(stampVisualOwner(map, { layerId: 'floor', row: 2, col: 2 })).toBeUndefined()
    expect(stampCollisionOwner(map, { row: 0, col: 1 })).toBeUndefined()
    expect(map).toEqual(mapSnap)
    expect(visualRef).toEqual(visualSnap)
    expect(collisionRef).toEqual(collisionSnap)
  })

  test('inheritStampPlacementIndex 在普通 paint 后公开 owner 不变，并与直接扫描一致', () => {
    const before = legalGroupMap()
    const after = paintProjectMapTiles(before, [
      { layerId: 'floor', row: 2, col: 2, tileId: 9, tilesetId: 'tiles', height: 0 },
    ])
    const beforeSnap = structuredClone(before)
    const afterSnap = structuredClone(after)
    inheritStampPlacementIndex(before, after)
    expect(before).toEqual(beforeSnap)
    expect(after).toEqual(afterSnap)
    expect(stampVisualOwner(after, { layerId: 'floor', row: 0, col: 0 })).toBe('tree-a')
    expect(stampVisualOwner(after, { layerId: 'floor', row: 2, col: 2 })).toBeUndefined()
  })

  test('seedStampPlacementIndexDelta 缺 upsert id 抛出该 id；不读私有缓存', () => {
    const map = legalGroupMap()
    const mapSnap = structuredClone(map)
    const delta = { upsertPlacementIds: ['missing-id'] }
    const deltaSnap = structuredClone(delta)
    expect(() => seedStampPlacementIndexDelta(map, map, delta)).toThrow(
      '组合归属索引无法在 afterMap 找到 placement：missing-id',
    )
    expect(map).toEqual(mapSnap)
    expect(delta).toEqual(deltaSnap)
    expect(stampVisualOwner(map, { layerId: 'floor', row: 0, col: 0 })).toBe('tree-a')
  })

  test('planStampGroupMove 应用后公开查询：旧成员空，目标 tree-a，tree-b 组员仍在', async () => {
    const before = legalGroupMap()
    const mapSnap = structuredClone(before)
    const session = new EditSession(await editorStateWithMap('map-a', before))
    const input = {
      mapId: 'map-a',
      map: before,
      mapRevision: 0,
      placementIds: ['tree-a'],
      targetAnchor: { row: 2, col: 1 },
      permission: { hiddenLayerIds: [], lockedLayerIds: [] },
    }
    const inputSnapValue = structuredClone(input)
    const plan = planStampGroupMove(input)
    expect(before).toEqual(mapSnap)
    expect(input).toEqual(inputSnapValue)
    expect(plan.canApply).toBe(true)
    const planSnap = structuredClone(plan)
    const command = new TransformStampPlacementsCommand(plan)
    expect(session.dispatch(command)).toBe(true)
    expect(plan).toEqual(planSnap)
    expect(before).toEqual(mapSnap)
    const after = session.getState().maps['map-a']!
    expect(stampVisualOwner(after, { layerId: 'floor', row: 0, col: 0 })).toBeUndefined()
    expect(stampVisualOwner(after, { layerId: 'floor', row: 2, col: 1 })).toBe('tree-a')
    expect(stampVisualOwner(after, { layerId: 'floor', row: 4, col: 3 })).toBe('tree-b')
  })
})

function twoCellPlacementMap(): ProjectMap {
  let map = buildBlankProjectMap(3, 2, 'tiles')
  map = insertProjectMapLayer(map, buildProjectMapLayer(map, 'objects', '物件'))
  map = paintProjectMapTiles(map, [
    { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
    { layerId: 'floor', row: 1, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
  ])
  return withProjectMapStampPlacements(map, [
    {
      id: 'duo',
      sourceStampId: 'duo',
      sourceStampName: '双格',
      anchor: { row: 0, col: 0 },
      visualSlots: [
        { layerId: 'floor', row: 0, col: 0 },
        { layerId: 'floor', row: 1, col: 0 },
      ],
      gridPoints: [],
    },
  ])
}

describe('组内填充和差分索引边界', () => {
  test('组内 fill 对未知组、未知层与出界起点都返回空编辑', () => {
    const map = twoCellPlacementMap()
    expect(
      floodFillStampPlacementTiles(map, 'nope', 'floor', { row: 0, col: 0 }, 9, 'tiles', 0),
    ).toEqual([])
    expect(
      floodFillStampPlacementTiles(map, 'duo', 'missing-layer', { row: 0, col: 0 }, 9, 'tiles', 0),
    ).toEqual([])
    expect(
      floodFillStampPlacementTiles(map, 'duo', 'floor', { row: 99, col: 0 }, 9, 'tiles', 0),
    ).toEqual([])
  })

  test('差分登记对同一 afterMap 幂等返回同一索引', () => {
    const before = twoCellPlacementMap()
    const after = withProjectMapStampPlacements(before, [])
    const first = seedStampPlacementIndexDelta(before, after, {
      removedPlacementIds: ['duo'],
    })
    const second = seedStampPlacementIndexDelta(before, after, {
      removedPlacementIds: ['duo'],
    })
    expect(second).toBe(first)
    expect(first.byId.has('duo')).toBe(false)
    expect(buildStampPlacementIndex(before).byId.has('duo')).toBe(true)
  })

  test('移除登记里的未知 id 被安全跳过，不改变既有归属', () => {
    const before = twoCellPlacementMap()
    const after = withProjectMapStampPlacements(before, [])
    const index = seedStampPlacementIndexDelta(before, after, {
      removedPlacementIds: ['duo', 'ghost'],
    })
    expect(index.byId.size).toBe(0)
    expect(index.visualOwnerByKey.get('floor:0:0')).toBeUndefined()
    expect(index.visualOwnerByKey.get('floor:1:0')).toBeUndefined()
  })
})

describe('stamp member flood fill', () => {
  test('组内 fill 不能从组外起步，也不能借普通格桥接两个成员', () => {
    let map: ProjectMap = buildBlankProjectMap(2, 2, 'tiles')
    map = paintProjectMapTiles(map, [
      { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
      { layerId: 'floor', row: 1, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
      { layerId: 'floor', row: 2, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
    ])
    map = withProjectMapStampPlacements(map, [
      {
        id: 'split',
        anchor: { row: 0, col: 0 },
        visualSlots: [
          { layerId: 'floor', row: 0, col: 0 },
          { layerId: 'floor', row: 2, col: 0 },
        ],
        gridPoints: [],
      },
    ])
    expect(
      floodFillStampPlacementTiles(map, 'split', 'floor', { row: 1, col: 0 }, 9, 'tiles', 0),
    ).toEqual([])
    expect(
      floodFillStampPlacementTiles(map, 'split', 'floor', { row: 0, col: 0 }, 9, 'tiles', 0),
    ).toEqual([{ layerId: 'floor', row: 0, col: 0, tileId: 9, tilesetId: 'tiles', height: 0 }])
  })

  test('组内 fill 以 tileId + height 连通，不跨越同 tile 的其他高度', () => {
    let map: ProjectMap = buildBlankProjectMap(2, 2, 'tiles')
    map = insertProjectMapLayer(map, buildProjectMapLayer(map, 'objects', '物件'))
    map = paintProjectMapTiles(map, [
      { layerId: 'objects', row: 0, col: 0, tileId: 1, tilesetId: 'tiles', height: 1 },
      { layerId: 'objects', row: 1, col: 0, tileId: 1, tilesetId: 'tiles', height: 2 },
    ])
    map = withProjectMapStampPlacements(map, [
      {
        id: 'mixed-height',
        anchor: { row: 0, col: 0 },
        visualSlots: [
          { layerId: 'objects', row: 0, col: 0 },
          { layerId: 'objects', row: 1, col: 0 },
        ],
        gridPoints: [],
      },
    ])
    expect(
      floodFillStampPlacementTiles(
        map,
        'mixed-height',
        'objects',
        { row: 0, col: 0 },
        9,
        'tiles',
        3,
      ),
    ).toEqual([{ layerId: 'objects', row: 0, col: 0, tileId: 9, tilesetId: 'tiles', height: 3 }])
  })
})
