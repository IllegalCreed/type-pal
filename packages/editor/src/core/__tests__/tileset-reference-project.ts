import type { MapIndexV1, ProjectMap, StampTemplate } from '@type-pal/content'
import { buildSeedAssets } from '../seed-assets.js'
import { authoredTilesetRecord, legalTilesetState } from './tileset-authoring-project.js'

export const referenceMapIndex: MapIndexV1 = {
  version: 1,
  maps: [
    { id: 'map-a', name: '地图 A', path: 'content/maps/map-a.json' },
    { id: 'map-b', name: '地图 B', path: 'content/maps/map-b.json' },
  ],
}

/** A real project augmented with authored tilesets and maps for controlled cold reads. */
export async function referenceTilesetState(
  mapIndex: MapIndexV1 = referenceMapIndex,
  maps: Record<string, ProjectMap> = {},
  stamps: StampTemplate[] = [],
) {
  const bytes = (await buildSeedAssets()).tilesetRle
  const a = await authoredTilesetRecord('assets/authored/tilesets/a.rle', bytes)
  const b = await authoredTilesetRecord('assets/authored/tilesets/b.rle', bytes)
  return legalTilesetState({
    definitions: [
      { id: 'tiles-a', name: '瓦片 A', category: 'outdoor', asset: 'tileset.a' },
      { id: 'tiles-b', name: '瓦片 B', category: 'outdoor', asset: 'tileset.b' },
    ],
    records: { 'tileset.a': a, 'tileset.b': b },
    blobs: { [a.path]: bytes.slice(0), [b.path]: bytes.slice(0) },
    mapIndex,
    maps,
    stamps,
  })
}
