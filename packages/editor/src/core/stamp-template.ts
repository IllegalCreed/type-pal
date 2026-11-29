import {
  mapInstanceHeight,
  mapInstanceTilesetId,
  type ProjectMap,
  type StampTemplate,
  validateStampTemplates,
} from '@type-pal/content'
import { isLatticeInside } from '@type-pal/reforge'
import { relativeLatticeOffset, resolveRelativeLatticeOffset } from './map-lattice-transform.js'
import type { GridPointRef, MapSelection, VisualSlotRef } from './map-selection.js'
import { earliestCellSelectionPoint, gridPointKey, visualSlotKey } from './map-selection.js'

export interface BuildStampTemplateInput {
  map: ProjectMap
  selection: Extract<MapSelection, { kind: 'cells' }>
  id: string
  name: string
  category?: string
  /** 作者显式确认的地图锚点；保存后转为组合内容内的局部 anchor。 */
  anchor: GridPointRef
  includeCollision: boolean
  /** source layerId → 组合局部层显示名；稳定 id 复用 source layerId。 */
  layerSlotNames?: Readonly<Record<string, string>>
}

export interface StampSelectionSource {
  mapId: string
  selection: Extract<MapSelection, { kind: 'cells' }>
}

export function defaultStampTemplateAnchor(
  selection: Extract<MapSelection, { kind: 'cells' }>,
): GridPointRef | undefined {
  return earliestCellSelectionPoint(selection)
}

function normalizedTemplateId(input: string): string {
  return input
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}-]+/gu, '-')
    .replace(/^-+|-+$/g, '')
}

export function nextStampTemplateId(preferred: string, existingIds: Iterable<string>): string {
  const used = new Set(existingIds)
  const stem = normalizedTemplateId(preferred) || 'stamp'
  if (!used.has(stem)) return stem
  for (let index = 2; ; index++) {
    const candidate = `${stem}-${index}`
    if (!used.has(candidate)) return candidate
  }
}

function matrix<T>(rows: number, cols: number, value: T): T[][] {
  return Array.from({ length: rows }, () => Array<T>(cols).fill(value))
}

/**
 * 将地图选区裁成与地图同构的局部等距内容。来源、高度、图层和 nullable collision
 * 都原样保留；组合 anchor 只从世界坐标平移为局部坐标。
 */
export function buildStampTemplateFromSelection(input: BuildStampTemplateInput): StampTemplate {
  const { map, selection } = input
  if (!isLatticeInside(map, input.anchor)) throw new Error('组合锚点必须位于当前地图内。')

  const layerById = new Map(map.layers.map((layer) => [layer.id, layer] as const))
  const selectedVisual = new Map<string, { ref: VisualSlotRef; tileId: number }>()
  for (const ref of selection.visualSlots) {
    const key = visualSlotKey(ref)
    if (selectedVisual.has(key)) continue
    if (!isLatticeInside(map, ref)) throw new Error(`视觉槽 ${key} 已超出地图边界。`)
    const layer = layerById.get(ref.layerId)
    if (!layer) throw new Error(`选区引用的图层 "${ref.layerId}" 不存在。`)
    const tileId = layer.tiles[ref.row]?.[ref.col]
    if (tileId !== null && tileId !== undefined) selectedVisual.set(key, { ref, tileId })
  }
  if (selectedVisual.size === 0) throw new Error('选区没有可保存的非空视觉实例。')

  const selectedCollision = new Map<string, GridPointRef>()
  if (input.includeCollision)
    for (const ref of selection.gridPoints) {
      const key = gridPointKey(ref)
      if (selectedCollision.has(key)) continue
      if (!isLatticeInside(map, ref)) throw new Error(`碰撞格点 ${key} 已超出地图边界。`)
      selectedCollision.set(key, { ...ref })
    }

  const points = [
    input.anchor,
    ...Array.from(selectedVisual.values(), ({ ref }) => ref),
    ...selectedCollision.values(),
  ]
  let topRow = input.anchor.row
  for (const point of points) topRow = Math.min(topRow, point.row)
  const localAnchorRow = Math.ceil((input.anchor.row - topRow) / 2) * 2
  const provisionalAnchor = { row: localAnchorRow, col: 0 }
  let minCol = 0
  let maxCol = 0
  let maxRow = localAnchorRow
  // A dense 256 × 256 map has 131,072 lattice cells before layering or collision.
  // Scan bounds without passing the selection as a function's argument list.
  for (const point of points) {
    const local = resolveRelativeLatticeOffset(
      provisionalAnchor,
      relativeLatticeOffset(point, input.anchor),
    )
    minCol = Math.min(minCol, local.col)
    maxCol = Math.max(maxCol, local.col)
    maxRow = Math.max(maxRow, local.row)
  }
  const anchor = { row: localAnchorRow, col: Math.max(0, -minCol) }
  const toLocal = (point: GridPointRef): GridPointRef =>
    resolveRelativeLatticeOffset(anchor, relativeLatticeOffset(point, input.anchor))
  const width = maxCol - minCol + 1
  const height = Math.ceil((maxRow + 1) / 2)
  const rows = height * 2

  const membersByLayer = new Map<
    string,
    { point: GridPointRef; tileId: number; tilesetId: string; height: number }[]
  >()
  const usedTilesetIds = new Set<string>()
  for (const { ref, tileId } of selectedVisual.values()) {
    const sourceLayer = layerById.get(ref.layerId)
    const tilesetId = sourceLayer && mapInstanceTilesetId(map, sourceLayer, ref.row, ref.col)
    if (!sourceLayer || !tilesetId) throw new Error(`视觉槽 ${visualSlotKey(ref)} 缺少瓦片集来源。`)
    usedTilesetIds.add(tilesetId)
    const member = {
      point: toLocal(ref),
      tileId,
      tilesetId,
      height: mapInstanceHeight(sourceLayer, ref.row, ref.col),
    }
    const members = membersByLayer.get(ref.layerId)
    if (members) members.push(member)
    else membersByLayer.set(ref.layerId, [member])
  }
  const tilesetRefs = [...usedTilesetIds].sort()
  const sourceIndex = new Map(tilesetRefs.map((tilesetId, index) => [tilesetId, index]))

  const layers = map.layers.flatMap((sourceLayer) => {
    const members = membersByLayer.get(sourceLayer.id)
    if (!members) return []
    const tiles = matrix<number | null>(rows, width, null)
    const sources = matrix<number | null>(rows, width, null)
    const heights = matrix(rows, width, 0)
    let hasHeight = false
    for (const { point, tileId, tilesetId, height } of members) {
      tiles[point.row]![point.col] = tileId
      sources[point.row]![point.col] = sourceIndex.get(tilesetId)!
      heights[point.row]![point.col] = height
      if (height !== 0) hasHeight = true
    }
    return [
      {
        id: sourceLayer.id,
        name: input.layerSlotNames?.[sourceLayer.id]?.trim() || sourceLayer.name,
        tiles,
        sources,
        ...(hasHeight ? { heights } : {}),
      },
    ]
  })
  const collision = matrix<number | null>(rows, width, null)
  for (const ref of selectedCollision.values()) {
    const point = toLocal(ref)
    collision[point.row]![point.col] = map.collision[ref.row]![ref.col]!
  }

  const category = input.category?.trim()
  const [template] = validateStampTemplates([
    {
      id: input.id.trim(),
      name: input.name.trim(),
      ...(category ? { category } : {}),
      origin: 'authored',
      width,
      height,
      anchor,
      tilesetRefs,
      layers,
      collision,
    },
  ])
  if (!template) throw new Error('组合模板构建失败。')
  return template
}
