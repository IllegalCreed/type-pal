import { validateProjectMap } from '@type-pal/content'
import {
  buildBlankProjectMap,
  buildProjectMapLayer,
  insertProjectMapLayer,
  paintProjectMapCollision,
  paintProjectMapTiles,
  withProjectMapStampPlacements,
} from '@type-pal/reforge'
import { describe, expect, test } from 'vitest'
import {
  applyPreparedProjectMapPatch,
  type MapPatchPermissionSnapshot,
  type ProjectMapPatch,
  prepareProjectMapPatch,
  prepareStampGroupMemberPatch,
  prepareStampGroupTransformPatch,
} from './map-patch.js'

function fixtureMap() {
  let map = buildBlankProjectMap(3, 2, 'tiles')
  map = insertProjectMapLayer(map, buildProjectMapLayer(map, 'objects', '物件'))
  map = paintProjectMapTiles(map, [
    { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
    { layerId: 'objects', row: 1, col: 1, tileId: 5, tilesetId: 'tiles', height: 3 },
    { layerId: 'objects', row: 2, col: 1, tileId: 6, tilesetId: 'tiles', height: 7 },
  ])
  return paintProjectMapCollision(map, [{ row: 1, col: 1, value: 2 }])
}

function ownedMap() {
  return withProjectMapStampPlacements(fixtureMap(), [
    {
      id: 'tree-1',
      sourceStampName: '树',
      anchor: { row: 1, col: 1 },
      visualSlots: [{ layerId: 'objects', row: 1, col: 1 }],
      gridPoints: [{ row: 0, col: 0 }],
    },
    {
      id: 'tree-2',
      anchor: { row: 0, col: 0 },
      visualSlots: [{ layerId: 'floor', row: 0, col: 0 }],
      gridPoints: [],
    },
  ])
}

const writable = (
  requiredWritableLayerIds: string[] = ['objects'],
): MapPatchPermissionSnapshot => ({
  hiddenLayerIds: [],
  lockedLayerIds: [],
  requiredWritableLayerIds,
})

describe('map patch application and stamp ownership', () => {
  test('ordinary ownership 在 no-op 前 fail-loud，且 visual/collision 通道正交', () => {
    const map = ownedMap()
    for (const patch of [
      {
        visual: [
          {
            channel: 'tileId' as const,
            ref: { layerId: 'objects', row: 1, col: 1 },
            value: 5,
          },
        ],
        collision: [],
      },
      {
        visual: [
          {
            channel: 'height' as const,
            ref: { layerId: 'objects', row: 1, col: 1 },
            value: 3,
          },
        ],
        collision: [],
      },
      { visual: [], collision: [{ ref: { row: 0, col: 0 }, value: 0 }] },
    ])
      expect(() => prepareProjectMapPatch(map, patch, writable())).toThrow(/进入组内编辑或先解组/)

    const freeRef = { layerId: 'objects', row: 0, col: 0 }
    const prepared = prepareProjectMapPatch(
      map,
      {
        visual: [
          { channel: 'tileId', ref: freeRef, value: 9 },
          { channel: 'tilesetId', ref: freeRef, value: 'tiles' },
        ],
        collision: [{ ref: { row: 1, col: 1 }, value: 7 }],
      },
      writable(),
    )
    const changed = applyPreparedProjectMapPatch(map, prepared)
    expect(changed.layers[1]?.tiles[0]?.[0]).toBe(9)
    expect(changed.collision[1]?.[1]).toBe(7)
  })

  test('组内窄入口只允许本组现有同通道成员，普通格与其他组都拒绝', () => {
    const map = ownedMap()
    const prepared = prepareStampGroupMemberPatch(
      map,
      {
        visual: [{ channel: 'height', ref: { layerId: 'objects', row: 1, col: 1 }, value: 6 }],
        collision: [{ ref: { row: 0, col: 0 }, value: 1 }],
      },
      writable(),
      'tree-1',
    )
    const changed = applyPreparedProjectMapPatch(map, prepared)
    expect(changed.layers[1]?.heights?.[1]?.[1]).toBe(6)
    expect(changed.collision[0]?.[0]).toBe(1)
    expect(() =>
      prepareStampGroupMemberPatch(
        map,
        {
          visual: [
            {
              channel: 'tileId',
              ref: { layerId: 'objects', row: 0, col: 0 },
              value: 8,
            },
          ],
          collision: [],
        },
        writable(),
        'tree-1',
      ),
    ).toThrow(/不能扩张到组外/)
  })

  test('tileId-only / height-only / collision-only 各自保持其他通道', () => {
    const map = fixtureMap()
    const tilePrepared = prepareProjectMapPatch(
      map,
      {
        visual: [
          {
            channel: 'tileId',
            ref: { layerId: 'objects', row: 1, col: 1 },
            value: 9,
          },
        ],
        collision: [],
      },
      writable(),
    )
    const tiled = applyPreparedProjectMapPatch(map, tilePrepared)
    expect(tiled.layers[1]?.tiles[1]?.[1]).toBe(9)
    expect(tiled.layers[1]?.heights?.[1]?.[1]).toBe(3)
    expect(tiled.collision[1]?.[1]).toBe(2)

    const heightPrepared = prepareProjectMapPatch(
      map,
      {
        visual: [
          {
            channel: 'height',
            ref: { layerId: 'objects', row: 1, col: 1 },
            value: 4,
          },
        ],
        collision: [],
      },
      writable(),
    )
    const raised = applyPreparedProjectMapPatch(map, heightPrepared)
    expect(raised.layers[1]?.tiles[1]?.[1]).toBe(5)
    expect(raised.layers[1]?.heights?.[1]?.[1]).toBe(4)
    expect(raised.collision[1]?.[1]).toBe(2)

    const collisionPrepared = prepareProjectMapPatch(
      map,
      { visual: [], collision: [{ ref: { row: 1, col: 1 }, value: 8 }] },
      writable(['floor']),
    )
    const blocked = applyPreparedProjectMapPatch(map, collisionPrepared)
    expect(blocked.collision[1]?.[1]).toBe(8)
    expect(blocked.layers).toBe(map.layers)
  })

  test('mixed 批量高度保留各 tile；跨通道 apply/invert 双 prev 精确往返', () => {
    const map = fixtureMap()
    const patch: ProjectMapPatch = {
      visual: [
        {
          channel: 'height',
          ref: { layerId: 'objects', row: 1, col: 1 },
          value: 2,
        },
        {
          channel: 'height',
          ref: { layerId: 'objects', row: 2, col: 1 },
          value: 2,
        },
      ],
      collision: [{ ref: { row: 1, col: 1 }, value: 0 }],
    }
    const prepared = prepareProjectMapPatch(map, patch, writable())
    const next = applyPreparedProjectMapPatch(map, prepared)
    expect(next.layers[1]?.tiles[1]?.[1]).toBe(5)
    expect(next.layers[1]?.tiles[2]?.[1]).toBe(6)
    expect(next.layers[1]?.heights?.[1]?.[1]).toBe(2)
    expect(next.layers[1]?.heights?.[2]?.[1]).toBe(2)
    expect(next.collision[1]?.[1]).toBe(0)
    expect(applyPreparedProjectMapPatch(next, prepared, 'prev')).toEqual(map)
  })

  test('editing a removed stamp group reports its former identity', () => {
    const map = validateProjectMap(ownedMap())
    expect(() =>
      prepareStampGroupMemberPatch(map, { visual: [], collision: [] }, writable(), 'gone'),
    ).toThrow(
      expect.objectContaining({
        issues: [
          {
            code: 'stamp-placement-missing',
            message: '图章放置组 "gone" 不存在或已被移除',
            ownerPlacementId: 'gone',
          },
        ],
      }),
    )
  })

  test('a stamp transform rejects both channels of another group while free destinations work', () => {
    const map = validateProjectMap(ownedMap())
    const selected = new Set(['tree-2'])
    const visualRef = { layerId: 'objects', row: 1, col: 1 }
    const collisionRef = { row: 0, col: 0 }
    expect(() =>
      prepareStampGroupTransformPatch(
        map,
        {
          visual: [{ channel: 'tileId', ref: visualRef, value: 8 }],
          collision: [{ ref: collisionRef, value: 1 }],
        },
        writable(),
        selected,
      ),
    ).toThrow(
      expect.objectContaining({
        issues: [
          expect.objectContaining({
            code: 'visual-owned',
            ownerPlacementId: 'tree-1',
            ref: visualRef,
          }),
          expect.objectContaining({
            code: 'collision-owned',
            ownerPlacementId: 'tree-1',
            ref: collisionRef,
          }),
        ],
      }),
    )
    const prepared = prepareStampGroupTransformPatch(
      map,
      {
        visual: [{ channel: 'tileId', ref: { layerId: 'objects', row: 2, col: 1 }, value: 8 }],
        collision: [],
      },
      writable(),
      selected,
    )
    expect(applyPreparedProjectMapPatch(map, prepared).layers[1]?.tiles[2]?.[1]).toBe(8)
    expect(prepared.prevVisual[0]?.tileId).toBe(6)
  })

  test('clearing a tile removes its source and height, with exact undo and immutable inputs', () => {
    const map = fixtureMap()
    const ref = { layerId: 'objects', row: 1, col: 1 }
    const patch: ProjectMapPatch = {
      visual: [
        { channel: 'tileId', ref, value: null },
        { channel: 'tilesetId', ref, value: null },
        { channel: 'height', ref, value: 0 },
      ],
      collision: [],
    }
    const permission = writable()
    const original = structuredClone({ map, patch, permission })
    const prepared = prepareProjectMapPatch(map, patch, permission)
    const next = applyPreparedProjectMapPatch(map, prepared)
    expect(next.layers[1]?.tiles[1]?.[1]).toBeNull()
    expect(next.layers[1]?.sources[1]?.[1]).toBeNull()
    expect(next.layers[1]?.heights?.[1]?.[1]).toBe(0)
    expect(applyPreparedProjectMapPatch(next, prepared, 'prev')).toEqual(original.map)
    expect({ map, patch, permission }).toEqual(original)
  })

  test('an unchanged patch returns the original map', () => {
    const map = fixtureMap()
    const prepared = prepareProjectMapPatch(
      map,
      {
        visual: [{ channel: 'tileId', ref: { layerId: 'objects', row: 1, col: 1 }, value: 5 }],
        collision: [],
      },
      writable(),
    )
    expect(applyPreparedProjectMapPatch(map, prepared)).toBe(map)
  })
})
