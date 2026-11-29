import type { ProjectMap, RleFrame, TilesetFrameRegistry } from '@type-pal/reforge'
import {
  mapInstanceHeight,
  mapInstanceTilesetId,
  pixelToLattice,
  projectMapTileBlitRect,
} from '@type-pal/reforge'
import type { GridPointRef, VisualSlotRef } from './map-selection.js'

export interface MapHitCandidate {
  ref: VisualSlotRef
  layerName: string
  layerIndex: number
  tileId: number | null
  height: number
  pixelHit: boolean
  logicalHit: boolean
  locked: boolean
  selectable: boolean
  /** 非空实例的真实绘制边界；用于“图像边界 + 源格”双反馈。 */
  imageBounds?: { x: number; y: number; width: number; height: number }
}

export interface MapPointerHit {
  logicalPoint: GridPointRef
  /** 活动层的不透明像素优先；未命中像素时退回活动层逻辑槽。 */
  primary: MapHitCandidate | undefined
  /** 按图层面板从上到下，再按源格的行、列排列。 */
  candidates: MapHitCandidate[]
}

function frameHit(
  frame: RleFrame,
  drawX: number,
  drawY: number,
  worldX: number,
  worldY: number,
): boolean {
  const x = Math.floor(worldX - drawX)
  const y = Math.floor(worldY - drawY)
  if (x < 0 || y < 0 || x >= frame.width || y >= frame.height) return false
  return frame.opaque[y * frame.width + x] === 1
}

/**
 * 普通选择使用活动层；跨层像素只进入供调用者解释的候选。
 * hidden 不出现；locked 可在候选中灰显，但不可成为 primary。
 */
export function hitTestMapContent(
  map: ProjectMap,
  tilesets: TilesetFrameRegistry,
  worldX: number,
  worldY: number,
  options: {
    activeLayerId: string
    hiddenLayerIds?: ReadonlySet<string>
    lockedLayerIds?: ReadonlySet<string>
  },
): MapPointerHit {
  const logicalPoint = pixelToLattice(worldX, worldY)
  const candidates: MapHitCandidate[] = []

  // 地图已保证 layer ID 唯一；倒序遍历图层可直接产出面板顺序。
  for (let layerIndex = map.layers.length - 1; layerIndex >= 0; layerIndex--) {
    const layer = map.layers[layerIndex]
    if (!layer || options.hiddenLayerIds?.has(layer.id)) continue
    const locked = options.lockedLayerIds?.has(layer.id) ?? false
    for (let row = 0; row < map.height * 2; row++) {
      for (let col = 0; col < map.width; col++) {
        const tileId = layer.tiles[row]?.[col]
        if (tileId === undefined) continue
        const logicalHit = row === logicalPoint.row && col === logicalPoint.col
        const sourceId = tileId === null ? undefined : mapInstanceTilesetId(map, layer, row, col)
        const frame = sourceId && tileId !== null ? tilesets.get(sourceId)?.get(tileId) : undefined
        const imageBounds = frame ? projectMapTileBlitRect({ row, col }, frame) : undefined
        const pixelHit =
          frame !== undefined &&
          imageBounds !== undefined &&
          frameHit(frame, imageBounds.x, imageBounds.y, worldX, worldY)
        if (!logicalHit && !pixelHit) continue
        const ref = { layerId: layer.id, row, col }
        candidates.push({
          ref,
          layerName: layer.name,
          layerIndex,
          tileId,
          height: mapInstanceHeight(layer, row, col),
          pixelHit,
          logicalHit,
          locked,
          selectable: !locked,
          imageBounds,
        })
      }
    }
  }

  // 画布底图按行、列绘制，同层最后画出的不透明像素盖住前面。
  const isActiveAndWritable = (candidate: MapHitCandidate): boolean =>
    candidate.ref.layerId === options.activeLayerId && candidate.selectable
  let primary: MapHitCandidate | undefined
  for (const candidate of candidates) {
    if (!isActiveAndWritable(candidate)) continue
    if (candidate.pixelHit || (!primary && candidate.logicalHit)) primary = candidate
  }
  return { logicalPoint, primary, candidates }
}
