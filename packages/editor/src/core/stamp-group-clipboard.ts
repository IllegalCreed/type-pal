import type { ProjectMap, StampPlacementGroupV1 } from '@type-pal/content'
import { mapInstanceHeight, mapInstanceTilesetId } from '@type-pal/reforge'
import { type RelativeLatticeOffset, relativeLatticeOffset } from './map-lattice-transform.js'
import { type GridPointRef, type VisualSlotRef, visualSlotKey } from './map-selection.js'
import { buildStampPlacementIndex } from './stamp-ownership.js'

interface StampGroupClipboardVisual {
  sourceRef: VisualSlotRef
  offset: RelativeLatticeOffset
  tileId: number
  tilesetId: string
  height: number
}

interface StampGroupClipboardCollision {
  sourceRef: GridPointRef
  offset: RelativeLatticeOffset
  value: number
}

interface StampGroupClipboardPlacement {
  sourceId: string
  sourceStampId?: string
  sourceStampName?: string
  anchorOffset: RelativeLatticeOffset
  visual: StampGroupClipboardVisual[]
  collision: StampGroupClipboardCollision[]
}

export interface StampGroupClipboard {
  kind: 'stamp-placements'
  sourceMapId: string
  sourceTilesetIds: string[]
  sourceAnchor: GridPointRef
  /** cut 粘贴保留 id；copy/repeat 必须产生新的 map-local id。 */
  identity: 'copy' | 'preserve'
  placements: StampGroupClipboardPlacement[]
}

function firstAnchor(points: readonly GridPointRef[]): GridPointRef | undefined {
  let first: GridPointRef | undefined
  for (const point of points)
    if (!first || point.row < first.row || (point.row === first.row && point.col < first.col))
      first = point
  return first
}

export function captureStampGroupClipboard(
  mapId: string,
  map: ProjectMap,
  placementIds: readonly string[],
  identity: StampGroupClipboard['identity'] = 'copy',
): StampGroupClipboard | undefined {
  if (placementIds.length === 0) return undefined
  const index = buildStampPlacementIndex(map)
  const placements: StampPlacementGroupV1[] = []
  for (const id of new Set(placementIds)) {
    const placement = index.byId.get(id)
    if (!placement) return undefined
    placements.push(placement)
  }
  // The top-left occupied/anchor point remains stable for a same-map transform preview.
  const sourceAnchor = firstAnchor(
    placements.flatMap((placement) => [
      placement.anchor,
      ...placement.visualSlots,
      ...placement.gridPoints,
    ]),
  )
  if (!sourceAnchor) return undefined
  const layersById = new Map(map.layers.map((layer) => [layer.id, layer]))
  return {
    kind: 'stamp-placements',
    sourceMapId: mapId,
    sourceTilesetIds: [...map.tilesetRefs],
    sourceAnchor: { ...sourceAnchor },
    identity,
    placements: placements.map((placement) => ({
      sourceId: placement.id,
      ...(placement.sourceStampId ? { sourceStampId: placement.sourceStampId } : {}),
      ...(placement.sourceStampName ? { sourceStampName: placement.sourceStampName } : {}),
      anchorOffset: relativeLatticeOffset(placement.anchor, sourceAnchor),
      visual: placement.visualSlots.map((ref) => {
        const layer = layersById.get(ref.layerId)
        const tileId = layer?.tiles[ref.row]?.[ref.col]
        if (!layer || tileId === null || tileId === undefined)
          throw new Error(
            `放置组“${placement.id}”的视觉成员 ${visualSlotKey(ref)} 没有普通瓦片值。`,
          )
        const tilesetId = mapInstanceTilesetId(map, layer, ref.row, ref.col)
        if (!tilesetId) throw new Error(`放置组视觉成员 ${visualSlotKey(ref)} 缺少瓦片来源。`)
        return {
          sourceRef: { ...ref },
          offset: relativeLatticeOffset(ref, sourceAnchor),
          tileId,
          tilesetId,
          height: mapInstanceHeight(layer, ref.row, ref.col),
        }
      }),
      collision: placement.gridPoints.map((ref) => ({
        sourceRef: { ...ref },
        offset: relativeLatticeOffset(ref, sourceAnchor),
        value: map.collision[ref.row]?.[ref.col] ?? 0,
      })),
    })),
  }
}
