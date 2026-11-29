import { mapInstanceTilesetId, type StampTemplate, validateStampTemplates } from '@type-pal/content'
import { isLatticeInside } from '@type-pal/reforge'
import type { GridPointRef } from './map-selection.js'

function matrix<T>(rows: number, cols: number, value: T): T[][] {
  return Array.from({ length: rows }, () => Array<T>(cols).fill(value))
}

function resizeMatrix<T>(
  source: readonly (readonly T[])[],
  rows: number,
  cols: number,
  value: T,
): T[][] {
  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => source[row]?.[col] ?? value),
  )
}

export function openStampDraft(template: StampTemplate): StampTemplate {
  return structuredClone(template)
}

/** Blank draft 在首个视觉瓦片落笔前允许暂时不满足持久化 validator。 */
export function createBlankStampDraft(id: string, name: string, tilesetId: string): StampTemplate {
  const width = 16
  const height = 8
  const rows = height * 2
  return {
    id,
    name,
    origin: 'authored',
    width,
    height,
    anchor: { row: 8, col: 7 },
    tilesetRefs: [tilesetId],
    layers: [
      {
        id: 'base',
        name: '基础',
        tiles: matrix<number | null>(rows, width, null),
        sources: matrix<number | null>(rows, width, null),
      },
    ],
    collision: matrix<number | null>(rows, width, null),
  }
}

export function canonicalizeStampDraft(
  draft: StampTemplate,
  availableTiles?: ReadonlyMap<string, ReadonlySet<number>>,
): StampTemplate {
  if (availableTiles)
    for (const layer of draft.layers)
      for (let row = 0; row < draft.height * 2; row++)
        for (let col = 0; col < draft.width; col++) {
          const tileId = layer.tiles[row]?.[col]
          if (tileId === null || tileId === undefined) continue
          const tilesetId = mapInstanceTilesetId(draft, layer, row, col)
          const available = tilesetId ? availableTiles.get(tilesetId) : undefined
          if (!available?.has(tileId))
            throw new Error(`瓦片集 ${tilesetId ?? '(缺失来源)'} 缺少 tileId：${tileId}。`)
        }
  return validateStampTemplates([
    {
      ...draft,
      id: draft.id.trim(),
      name: draft.name.trim(),
      ...(draft.category?.trim() ? { category: draft.category.trim() } : { category: undefined }),
      layers: draft.layers.map((layer) => ({ ...layer, name: layer.name.trim() })),
    },
  ])[0]!
}

export function nextStampLayerSlotId(draft: StampTemplate, base = 'layer'): string {
  const used = new Set(draft.layers.map(({ id }) => id))
  if (!used.has(base)) return base
  let suffix = 2
  while (used.has(`${base}-${suffix}`)) suffix++
  return `${base}-${suffix}`
}

export function addStampDraftLayer(
  draft: StampTemplate,
  layer: { id: string; name: string },
): StampTemplate {
  const id = layer.id.trim()
  const name = layer.name.trim()
  if (!id || !name) throw new Error('组合图层 ID 和名称不能为空。')
  if (draft.layers.some((candidate) => candidate.id === id))
    throw new Error(`组合图层 ID “${id}” 已存在。`)
  const rows = draft.height * 2
  return {
    ...draft,
    layers: [
      ...draft.layers,
      {
        id,
        name,
        tiles: matrix<number | null>(rows, draft.width, null),
        sources: matrix<number | null>(rows, draft.width, null),
      },
    ],
  }
}

export function updateStampDraftLayer(
  draft: StampTemplate,
  layerId: string,
  patch: { name?: string },
): StampTemplate {
  if (!draft.layers.some(({ id }) => id === layerId))
    throw new Error(`组合图层 “${layerId}” 不存在。`)
  return {
    ...draft,
    layers: draft.layers.map((layer) =>
      layer.id === layerId
        ? { ...layer, ...(patch.name === undefined ? {} : { name: patch.name }) }
        : layer,
    ),
  }
}

export function moveStampDraftLayerTo(
  draft: StampTemplate,
  layerId: string,
  target: number,
): StampTemplate {
  const index = draft.layers.findIndex(({ id }) => id === layerId)
  if (index < 0) throw new Error(`组合图层 “${layerId}” 不存在。`)
  if (target < 0 || target >= draft.layers.length || target === index) return draft
  const layers = [...draft.layers]
  const [layer] = layers.splice(index, 1)
  layers.splice(target, 0, layer!)
  return { ...draft, layers }
}

export function deleteStampDraftLayer(draft: StampTemplate, layerId: string): StampTemplate {
  if (draft.layers.length <= 1) throw new Error('组合必须至少保留一个视觉层。')
  if (!draft.layers.some(({ id }) => id === layerId))
    throw new Error(`组合图层 “${layerId}” 不存在。`)
  const remaining = draft.layers.filter(({ id }) => id !== layerId)
  const hasVisualMember = remaining.some(({ tiles }) =>
    tiles.some((row) => row.some((tileId) => tileId !== null)),
  )
  if (!hasVisualMember) throw new Error('不能删除包含最后一个视觉成员的图层。')
  return { ...draft, layers: remaining }
}

function ensureTilesetSource(
  draft: StampTemplate,
  tilesetId: string,
): { draft: StampTemplate; source: number } {
  const refs = [...new Set([...draft.tilesetRefs, tilesetId])].sort()
  const source = refs.indexOf(tilesetId)
  if (refs.every((ref, index) => ref === draft.tilesetRefs[index])) return { draft, source }
  const indexByRef = new Map(refs.map((ref, index) => [ref, index]))
  return {
    source,
    draft: {
      ...draft,
      tilesetRefs: refs,
      layers: draft.layers.map((layer) => ({
        ...layer,
        sources: layer.sources.map((row) =>
          row.map((oldSource) =>
            oldSource === null ? null : indexByRef.get(draft.tilesetRefs[oldSource]!)!,
          ),
        ),
      })),
    },
  }
}

export function setStampDraftVisual(
  input: StampTemplate,
  layerId: string,
  point: GridPointRef,
  tileId: number,
  tilesetId: string,
  height: number,
): StampTemplate {
  if (!isLatticeInside(input, point)) throw new Error('组合绘制点超出局部地图边界。')
  if (!Number.isSafeInteger(tileId) || tileId < 0) throw new Error('tileId 必须是非负整数。')
  if (!Number.isSafeInteger(height) || height < 0) throw new Error('高度必须是非负整数。')
  const normalized = ensureTilesetSource(input, tilesetId)
  const layerIndex = normalized.draft.layers.findIndex(({ id }) => id === layerId)
  if (layerIndex < 0) throw new Error(`组合图层 “${layerId}” 不存在。`)
  const layers = [...normalized.draft.layers]
  const layer = layers[layerIndex]!
  const tiles = layer.tiles.map((row, index) => (index === point.row ? [...row] : row))
  const sources = layer.sources.map((row, index) => (index === point.row ? [...row] : row))
  tiles[point.row]![point.col] = tileId
  sources[point.row]![point.col] = normalized.source
  if (height !== 0 || layer.heights) {
    const heights = (
      layer.heights ?? matrix(normalized.draft.height * 2, normalized.draft.width, 0)
    ).map((row, index) => (index === point.row ? [...row] : row))
    heights[point.row]![point.col] = height
    layers[layerIndex] = { ...layer, tiles, sources, heights }
  } else {
    layers[layerIndex] = { ...layer, tiles, sources }
  }
  return { ...normalized.draft, layers }
}

export function eraseStampDraftVisual(
  draft: StampTemplate,
  layerId: string,
  point: GridPointRef,
): StampTemplate {
  const layerIndex = draft.layers.findIndex(({ id }) => id === layerId)
  const layer = draft.layers[layerIndex]
  if (!layer || layer.tiles[point.row]?.[point.col] === null) return draft
  const visualCount = draft.layers.reduce(
    (count, candidate) =>
      count +
      candidate.tiles.reduce((sum, row) => sum + row.filter((tile) => tile !== null).length, 0),
    0,
  )
  if (visualCount <= 1) throw new Error('组合必须至少保留一个视觉成员。')
  const tiles = layer.tiles.map((row, index) => (index === point.row ? [...row] : row))
  const sources = layer.sources.map((row, index) => (index === point.row ? [...row] : row))
  const heights = layer.heights?.map((row, index) => (index === point.row ? [...row] : row))
  tiles[point.row]![point.col] = null
  sources[point.row]![point.col] = null
  if (heights) heights[point.row]![point.col] = 0
  const { heights: _old, ...withoutHeights } = layer
  const keepHeights = heights?.some((row) => row.some((value) => value !== 0)) ?? false
  const layers = [...draft.layers]
  layers[layerIndex] = { ...withoutHeights, tiles, sources, ...(keepHeights ? { heights } : {}) }
  return { ...draft, layers }
}

export function setStampDraftCollision(
  draft: StampTemplate,
  point: GridPointRef,
  value: number,
): StampTemplate {
  if (!isLatticeInside(draft, point)) throw new Error('组合绘制点超出局部地图边界。')
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('碰撞值必须是非负整数。')
  const collision = draft.collision.map((row, index) => (index === point.row ? [...row] : row))
  collision[point.row]![point.col] = value
  return { ...draft, collision }
}

export function eraseStampDraftCollision(draft: StampTemplate, point: GridPointRef): StampTemplate {
  if (!isLatticeInside(draft, point) || draft.collision[point.row]?.[point.col] === null)
    return draft
  const collision = draft.collision.map((row, index) => (index === point.row ? [...row] : row))
  collision[point.row]![point.col] = null
  return { ...draft, collision }
}

export function reanchorStampDraft(draft: StampTemplate, nextAnchor: GridPointRef): StampTemplate {
  if (!isLatticeInside(draft, nextAnchor)) throw new Error('组合锚点必须位于局部地图边界内。')
  return { ...draft, anchor: { ...nextAnchor } }
}

/** 左上固定调整组合局部地图；缩小时拒绝静默裁掉锚点、视觉成员或碰撞。 */
export function resizeStampDraft(
  draft: StampTemplate,
  width: number,
  height: number,
): StampTemplate {
  if (!Number.isSafeInteger(width) || width < 1 || width > 256)
    throw new Error('组合画布宽度必须是 1–256 的整数。')
  if (!Number.isSafeInteger(height) || height < 1 || height > 256)
    throw new Error('组合画布高度必须是 1–256 的整数。')
  if (width === draft.width && height === draft.height) return draft
  const rows = height * 2
  if (draft.anchor.col >= width || draft.anchor.row >= rows)
    throw new Error('缩小后的画布不能裁掉组合锚点。请先重新设置锚点。')

  for (const layer of draft.layers)
    for (let row = 0; row < draft.height * 2; row++)
      for (let col = 0; col < draft.width; col++)
        if ((row >= rows || col >= width) && layer.tiles[row]?.[col] !== null)
          throw new Error('缩小后的画布会裁掉视觉瓦片。请先移动或清理边缘内容。')
  for (let row = 0; row < draft.height * 2; row++)
    for (let col = 0; col < draft.width; col++)
      if ((row >= rows || col >= width) && draft.collision[row]?.[col] !== null)
        throw new Error('缩小后的画布会裁掉碰撞。请先移动或清理边缘内容。')

  return {
    ...draft,
    width,
    height,
    layers: draft.layers.map((layer) => ({
      ...layer,
      tiles: resizeMatrix(layer.tiles, rows, width, null),
      sources: resizeMatrix(layer.sources, rows, width, null),
      ...(layer.heights
        ? { heights: resizeMatrix(layer.heights, rows, width, 0) }
        : { heights: undefined }),
    })),
    collision: resizeMatrix(draft.collision, rows, width, null),
  }
}
