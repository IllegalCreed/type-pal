import { type ProjectMap, validateProjectMap } from '@type-pal/content'
import {
  buildBlankProjectMap,
  buildProjectMapLayer,
  compressGzip,
  encodeSpriteChunk,
  insertProjectMapLayer,
  paintProjectMapCollision,
  paintProjectMapTiles,
  withProjectMapStampPlacements,
} from '@type-pal/reforge'
import { expect } from 'vitest'
import type { EditorState } from '../edit-session.js'
import type { ProjectMapPatch } from '../map-patch.js'
import { applyPreparedProjectMapPatch, prepareProjectMapPatch } from '../map-patch.js'
import { authoredTilesetRecord, legalTilesetState } from './tileset-authoring-project.js'

const TILES = 'tiles'

export function legalBlankMap(width = 5, height = 4): ProjectMap {
  return validateProjectMap(buildBlankProjectMap(width, height, TILES))
}

export function legalPaintedMap(): ProjectMap {
  let map = buildBlankProjectMap(5, 4, TILES)
  map = insertProjectMapLayer(map, buildProjectMapLayer(map, 'objects', '物件'))
  map = paintProjectMapTiles(map, [
    { layerId: 'objects', row: 0, col: 0, tileId: 2, tilesetId: TILES, height: 1 },
    { layerId: 'objects', row: 1, col: 0, tileId: 3, tilesetId: TILES, height: 2 },
    { layerId: 'objects', row: 4, col: 3, tileId: 9, tilesetId: TILES, height: 4 },
  ])
  map = paintProjectMapCollision(map, [
    { row: 0, col: 0, value: 5 },
    { row: 1, col: 0, value: 0 },
  ])
  return validateProjectMap(map)
}

export function legalGroupMap(withOther = true): ProjectMap {
  let map: ProjectMap = buildBlankProjectMap(5, 3, TILES)
  map = insertProjectMapLayer(map, buildProjectMapLayer(map, 'objects', '物件'))
  map = paintProjectMapTiles(map, [
    { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: TILES, height: 0 },
    { layerId: 'objects', row: 1, col: 0, tileId: 2, tilesetId: TILES, height: 3 },
    ...(withOther
      ? [
          { layerId: 'floor', row: 4, col: 3, tileId: 4, tilesetId: TILES, height: 0 },
          { layerId: 'objects', row: 5, col: 3, tileId: 5, tilesetId: TILES, height: 2 },
        ]
      : []),
  ])
  map = paintProjectMapCollision(map, [
    { row: 1, col: 0, value: 0 },
    ...(withOther ? [{ row: 5, col: 3, value: 2 }] : []),
  ])
  return withProjectMapStampPlacements(map, [
    {
      id: 'tree-a',
      sourceStampId: 'tree',
      sourceStampName: '树 A',
      anchor: { row: 0, col: 0 },
      visualSlots: [
        { layerId: 'floor', row: 0, col: 0 },
        { layerId: 'objects', row: 1, col: 0 },
      ],
      gridPoints: [{ row: 1, col: 0 }],
    },
    ...(withOther
      ? [
          {
            id: 'tree-b',
            sourceStampId: 'tree',
            sourceStampName: '树 B',
            anchor: { row: 4, col: 3 },
            visualSlots: [
              { layerId: 'floor', row: 4, col: 3 },
              { layerId: 'objects', row: 5, col: 3 },
            ],
            gridPoints: [{ row: 5, col: 3 }],
          },
        ]
      : []),
  ])
}

/** 双组图上另有未选普通格，不属于任一 placement。 */
export function legalGroupMapWithOrdinarySentinel(): ProjectMap {
  const map = paintProjectMapCollision(
    paintProjectMapTiles(legalGroupMap(true), [
      { layerId: 'floor', row: 2, col: 2, tileId: 9, tilesetId: TILES, height: 1 },
    ]),
    [{ row: 2, col: 2, value: 6 }],
  )
  return validateProjectMap(map)
}

/** A real author project with the test map and every referenced fixture tileset registered. */
export async function editorStateWithMap(mapId: string, map: ProjectMap): Promise<EditorState> {
  validateProjectMap(map)
  const frames = Array.from({ length: 10 }, (_, index) => ({
    width: 1,
    height: 1,
    pixels: Uint8Array.of(index),
    opaque: Uint8Array.of(1),
  }))
  const bytes = Uint8Array.from(await compressGzip(encodeSpriteChunk(frames))).buffer
  const path = 'assets/authored/tilesets/map-fixture.rle'
  const record = await authoredTilesetRecord(path, bytes)
  const definitions = map.tilesetRefs
    .filter((id) => id !== 'starter')
    .map((id) => ({
      id,
      name: id,
      category: 'outdoor',
      asset: `tileset.fixture.${id}`,
    }))
  return legalTilesetState({
    definitions,
    records: Object.fromEntries(definitions.map(({ asset }) => [asset, record])),
    blobs: definitions.length > 0 ? { [path]: bytes } : undefined,
    maps: { [mapId]: map },
    ...(mapId === 'start'
      ? {}
      : {
          mapIndex: {
            version: 1,
            maps: [{ id: mapId, name: mapId, path: `content/maps/${mapId}.json` }],
          },
        }),
  })
}

export function applyPlanPatch(
  map: ProjectMap,
  patch: ProjectMapPatch,
  requiredWritableLayerIds: readonly string[],
): ProjectMap {
  const patchSnap = structuredClone(patch)
  const writableSnap = structuredClone(requiredWritableLayerIds)
  const prepared = prepareProjectMapPatch(map, patch, {
    hiddenLayerIds: [],
    lockedLayerIds: [],
    requiredWritableLayerIds: [...requiredWritableLayerIds],
  })
  const next = applyPreparedProjectMapPatch(map, prepared)
  expect(patch).toEqual(patchSnap)
  expect(requiredWritableLayerIds).toEqual(writableSnap)
  return next
}
