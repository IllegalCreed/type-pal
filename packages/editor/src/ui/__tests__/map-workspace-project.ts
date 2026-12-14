import type { MapIndexV1, StampTemplate } from '@type-pal/content'
import { formatProjectMap, validateAuthorScenes } from '@type-pal/content'
import {
  buildBlankProjectMap,
  buildProjectMapLayer,
  insertProjectMapLayer,
  type ProjectMap,
  paintProjectMapCollision,
  paintProjectMapTiles,
  projectMapStampPlacements,
  withProjectMapStampPlacements,
} from '@type-pal/reforge'
import { buildBlankProject } from '../../core/seed.js'
import { loadLegalUiProjectFiles } from './authoring-project-fixture.js'

export function fixtureMap(): ProjectMap {
  let map = buildBlankProjectMap(2, 2, 'tiles')
  map = paintProjectMapTiles(map, [
    { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
  ])
  map = insertProjectMapLayer(map, buildProjectMapLayer(map, 'objects', '上层'))
  return paintProjectMapTiles(map, [
    { layerId: 'objects', row: 0, col: 0, tileId: 1, tilesetId: 'tiles', height: 2 },
  ])
}

export function stampTemplate(): StampTemplate {
  return {
    id: 'tree-house',
    name: '树屋',
    category: '建筑',
    origin: 'authored',
    anchor: { row: 0, col: 0 },
    width: 1,
    height: 1,
    tilesetRefs: ['tiles'],
    layers: [
      {
        id: 'ground-slot',
        name: '地面槽',
        tiles: [[1], [null]],
        sources: [[0], [null]],
      },
      {
        id: 'object-slot',
        name: '物件槽',
        tiles: [[null], [1]],
        sources: [[null], [0]],
        heights: [[0], [2]],
      },
    ],
    collision: [[null], [0]],
  }
}

export function stampTemplates(count: number): StampTemplate[] {
  return Array.from({ length: count }, (_, index) => ({
    ...stampTemplate(),
    id: `tree-house-${index.toString().padStart(4, '0')}`,
    name: `树屋 ${index.toString().padStart(4, '0')}`,
  }))
}

export async function loadWorkspaceProject(
  map: ProjectMap,
  stamps: StampTemplate[] = [],
  options: { referenced?: boolean; secondMap?: ProjectMap } = {},
) {
  const files = await buildBlankProject('map-workspace')
  const [initialScene] = validateAuthorScenes([files['content/scenes/start.json']])
  if (!initialScene) throw new Error('Fixture has no start scene')
  const index: MapIndexV1 = {
    version: 1,
    maps: [{ id: 'map-a', name: '第一张地图', path: 'content/maps/map-a.json' }],
  }
  if (options.referenced === false) {
    index.maps.push({ id: 'start', name: '起始地图', path: 'content/maps/start.json' })
  } else {
    files['content/scenes/start.json'] = {
      ...initialScene,
      mapId: 'map-a',
      entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
    }
  }
  if (options.secondMap) {
    index.maps.push({ id: 'map-b', name: '第二张地图', path: 'content/maps/map-b.json' })
    files['content/maps/map-b.json'] = formatProjectMap(options.secondMap)
  }
  files['content/maps/index.json'] = index
  files['content/maps/map-a.json'] = formatProjectMap(map)
  files['content/tilesets.json'] = [
    { id: 'tiles', name: '测试瓦片', category: 'test', asset: 'tileset.generated.starter' },
    { id: 'starter', name: '起始地形', category: 'outdoor', asset: 'tileset.generated.starter' },
  ]
  files['content/stamps.json'] = stamps
  return loadLegalUiProjectFiles(files)
}

export function placementMap(two = false): ProjectMap {
  let map: ProjectMap = fixtureMap()
  map = paintProjectMapCollision(map, [
    { row: 0, col: 0, value: 0 },
    { row: 2, col: 0, value: 1 },
  ])
  if (two)
    map = paintProjectMapTiles(map, [
      { layerId: 'floor', row: 2, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
      { layerId: 'objects', row: 2, col: 0, tileId: 1, tilesetId: 'tiles', height: 2 },
    ])
  return withProjectMapStampPlacements(map, [
    {
      id: 'tree-a',
      sourceStampId: 'tree-house',
      sourceStampName: '树屋 A',
      anchor: { row: 0, col: 0 },
      visualSlots: [
        { layerId: 'floor', row: 0, col: 0 },
        { layerId: 'objects', row: 0, col: 0 },
      ],
      gridPoints: [{ row: 0, col: 0 }],
    },
    ...(two
      ? [
          {
            id: 'tree-b',
            sourceStampId: 'tree-house',
            sourceStampName: '树屋 B',
            anchor: { row: 2, col: 0 },
            visualSlots: [
              { layerId: 'floor', row: 2, col: 0 },
              { layerId: 'objects', row: 2, col: 0 },
            ],
            gridPoints: [{ row: 2, col: 0 }],
          },
        ]
      : []),
  ])
}

export function placementMapWithTwoFloorMembers(): ProjectMap {
  let map = placementMap()
  map = paintProjectMapTiles(map, [
    { layerId: 'floor', row: 0, col: 1, tileId: 3, tilesetId: 'tiles', height: 0 },
  ])
  const [placement] = projectMapStampPlacements(map)
  return withProjectMapStampPlacements(map, [
    {
      ...placement!,
      visualSlots: [...placement!.visualSlots, { layerId: 'floor', row: 0, col: 1 }],
    },
  ])
}

export function splitFillPlacementMap(): ProjectMap {
  let map: ProjectMap = buildBlankProjectMap(2, 2, 'tiles')
  map = paintProjectMapTiles(map, [
    { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
    { layerId: 'floor', row: 1, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
    { layerId: 'floor', row: 2, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
  ])
  return withProjectMapStampPlacements(map, [
    {
      id: 'split',
      sourceStampName: '分离成员',
      anchor: { row: 0, col: 0 },
      visualSlots: [
        { layerId: 'floor', row: 0, col: 0 },
        { layerId: 'floor', row: 2, col: 0 },
      ],
      gridPoints: [],
    },
  ])
}
