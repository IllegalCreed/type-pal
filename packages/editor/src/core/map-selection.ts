/**
 * 地图内容选择、工作区状态和 Inspector 查询。
 *
 * 这里的 selection 是编辑器工作区临时态：不进入 EditorState、项目 JSON、URL 或 undo 栈。
 * 持久内容修改仍必须通过 Command。
 */
import type { StampPlacementGroupV1 } from '@type-pal/content'
import type { ProjectMap } from '@type-pal/reforge'
import { isLatticeInside, mapInstanceHeight, projectMapStampPlacements } from '@type-pal/reforge'

export { hitTestMapContent, type MapHitCandidate, type MapPointerHit } from './map-content-hit.js'

export interface VisualSlotRef {
  layerId: string
  row: number
  col: number
}

export interface GridPointRef {
  row: number
  col: number
}

export type MapHitScope = 'active-layer' | 'visible-unlocked-layers'

export type MapSelection =
  | { kind: 'none' }
  | {
      kind: 'cells'
      /** 引用视觉槽位；槽位本身可以是空瓦片，ref 永远不是 null。 */
      visualSlots: VisualSlotRef[]
      /** 独立碰撞作用域；跨视觉层选择同一坐标时只保留一份。 */
      gridPoints: GridPointRef[]
      hitScope: MapHitScope
    }
  | { kind: 'stamp-placements'; placementIds: string[] }

export type StampGroupCellSelection = Extract<MapSelection, { kind: 'none' } | { kind: 'cells' }>

export type SelectionChangeMode = 'replace' | 'add' | 'subtract' | 'toggle'

export interface SelectionModifierState {
  shiftKey: boolean
  ctrlKey: boolean
  metaKey: boolean
}

export interface MapCellSelectionInput {
  visualSlots: readonly VisualSlotRef[]
  gridPoints: readonly GridPointRef[]
  hitScope: MapHitScope
}

export interface MapWorkspaceDocumentState {
  selection: MapSelection
  /** 外层整组选区保持不变；组内 cells 只允许引用该 placement 的成员。 */
  stampGroupEditContext?: {
    placementId: string
    selection: StampGroupCellSelection
  }
  hitScope: MapHitScope
  hiddenLayerIds: string[]
  lockedLayerIds: string[]
}

export interface MapWorkspaceState {
  maps: Record<string, MapWorkspaceDocumentState>
}

export type MapWorkspaceAction =
  | { type: 'reset' }
  | {
      type: 'change-selection'
      mapId: string
      input: MapCellSelectionInput
      mode: SelectionChangeMode
    }
  | {
      type: 'change-stamp-selection'
      mapId: string
      placementIds: readonly string[]
      mode: SelectionChangeMode
    }
  | { type: 'set-selection'; mapId: string; selection: MapSelection }
  | { type: 'clear-selection'; mapId: string }
  | {
      type: 'enter-stamp-group-edit'
      mapId: string
      placementId: string
      selection: StampGroupCellSelection
    }
  | { type: 'set-stamp-group-selection'; mapId: string; selection: StampGroupCellSelection }
  | { type: 'exit-stamp-group-edit'; mapId: string }
  | { type: 'set-hit-scope'; mapId: string; hitScope: MapHitScope }
  | { type: 'toggle-hidden-layer'; mapId: string; layerId: string }
  | { type: 'toggle-locked-layer'; mapId: string; layerId: string }
  | { type: 'clip-map'; mapId: string; map: ProjectMap }
  | { type: 'remove-map'; mapId: string }

export interface MapSelectionBounds {
  minRow: number
  minCol: number
  maxRow: number
  maxCol: number
}

export interface MapSelectionSummary {
  visualSlotCount: number
  visualInstanceCount: number
  emptySlotCount: number
  gridPointCount: number
  layerIds: string[]
  bounds?: MapSelectionBounds
  tileId: MixedValue<number | null>
  height: MixedValue<number>
  collision: MixedValue<number>
}

export type MixedValue<T> = { kind: 'empty' } | { kind: 'single'; value: T } | { kind: 'mixed' }

const EMPTY_DOCUMENT: MapWorkspaceDocumentState = {
  selection: { kind: 'none' },
  hitScope: 'active-layer',
  hiddenLayerIds: [],
  lockedLayerIds: [],
}

export function createMapWorkspaceState(): MapWorkspaceState {
  return { maps: {} }
}

export function mapWorkspaceDocument(
  state: MapWorkspaceState,
  mapId: string,
): MapWorkspaceDocumentState {
  return Object.hasOwn(state.maps, mapId) ? (state.maps[mapId] ?? EMPTY_DOCUMENT) : EMPTY_DOCUMENT
}

export function visualSlotKey(ref: VisualSlotRef): string {
  return `${ref.layerId}:${ref.row}:${ref.col}`
}

export function gridPointKey(ref: GridPointRef): string {
  return `${ref.row}:${ref.col}`
}

/** Selects the topmost, then leftmost slot or collision point as a stable anchor. */
export function earliestCellSelectionPoint(
  selection: Extract<MapSelection, { kind: 'cells' }>,
): GridPointRef | undefined {
  let anchor: GridPointRef | undefined
  const consider = (point: GridPointRef): void => {
    if (!anchor || point.row < anchor.row || (point.row === anchor.row && point.col < anchor.col))
      anchor = { row: point.row, col: point.col }
  }
  for (const slot of selection.visualSlots) consider(slot)
  for (const point of selection.gridPoints) consider(point)
  return anchor
}

function uniqueBy<T>(values: readonly T[], keyOf: (value: T) => string): T[] {
  const found = new Map<string, T>()
  for (const value of values) found.set(keyOf(value), value)
  return [...found.values()]
}

function normalizeCellSelection(input: MapCellSelectionInput): StampGroupCellSelection {
  const visualSlots = uniqueBy(input.visualSlots, visualSlotKey)
  const gridPoints = uniqueBy(input.gridPoints, gridPointKey)
  if (visualSlots.length === 0 && gridPoints.length === 0) return { kind: 'none' }
  return { kind: 'cells', visualSlots, gridPoints, hitScope: input.hitScope }
}

function normalizeStampPlacementSelection(placementIds: readonly string[]): MapSelection {
  const ids = [...new Set(placementIds.filter((id) => id.trim().length > 0))]
  return ids.length > 0 ? { kind: 'stamp-placements', placementIds: ids } : { kind: 'none' }
}

function normalizeStampGroupCellSelection(
  selection: StampGroupCellSelection,
): StampGroupCellSelection {
  return selection.kind === 'cells' ? normalizeCellSelection(selection) : selection
}

export function stampPlacementAllMemberSelection(
  placement: StampPlacementGroupV1 | undefined,
): StampGroupCellSelection {
  if (!placement) return { kind: 'none' }
  return normalizeCellSelection({
    visualSlots: placement.visualSlots.map((ref) => ({ ...ref })),
    gridPoints: placement.gridPoints.map((ref) => ({ ...ref })),
    hitScope: 'active-layer',
  })
}

/** 组内 click/drag 只产出当前活动层视觉成员及同坐标 collision membership。 */
export function selectionForStampPlacementGridPoints(
  map: ProjectMap,
  placement: StampPlacementGroupV1 | undefined,
  points: readonly GridPointRef[],
  activeLayerId: string,
): MapCellSelectionInput {
  if (!placement) return { visualSlots: [], gridPoints: [], hitScope: 'active-layer' }
  const pointKeys = new Set(
    uniqueBy(
      points.filter((point) => isLatticeInside(map, point)),
      gridPointKey,
    ).map(gridPointKey),
  )
  return {
    visualSlots: placement.visualSlots
      .filter((ref) => ref.layerId === activeLayerId && pointKeys.has(gridPointKey(ref)))
      .map((ref) => ({ ...ref })),
    gridPoints: placement.gridPoints
      .filter((ref) => pointKeys.has(gridPointKey(ref)))
      .map((ref) => ({ ...ref })),
    hitScope: 'active-layer',
  }
}

const EMPTY_CELL_INPUT: MapCellSelectionInput = {
  visualSlots: [],
  gridPoints: [],
  hitScope: 'active-layer',
}

/** 切换按整个输入集合决定增减。跨选区域时以新选择替换。 */
export function changeMapSelection(
  current: MapSelection,
  input: MapCellSelectionInput,
  mode: SelectionChangeMode,
): MapSelection {
  if (mode === 'replace' || current.kind === 'stamp-placements')
    return normalizeCellSelection(input)
  const before = current.kind === 'cells' ? current : EMPTY_CELL_INPUT
  let resolvedMode: 'add' | 'subtract'
  if (mode === 'toggle') {
    const beforeVisualKeys = new Set(before.visualSlots.map(visualSlotKey))
    const beforePointKeys = new Set(before.gridPoints.map(gridPointKey))
    const fullySelected =
      input.visualSlots.every((ref) => beforeVisualKeys.has(visualSlotKey(ref))) &&
      input.gridPoints.every((ref) => beforePointKeys.has(gridPointKey(ref)))
    resolvedMode = fullySelected ? 'subtract' : 'add'
  } else {
    resolvedMode = mode
  }
  if (resolvedMode === 'add') {
    return normalizeCellSelection({
      visualSlots: [...before.visualSlots, ...input.visualSlots],
      gridPoints: [...before.gridPoints, ...input.gridPoints],
      hitScope: input.hitScope,
    })
  }
  const visualKeys = new Set(input.visualSlots.map(visualSlotKey))
  const pointKeys = new Set(input.gridPoints.map(gridPointKey))
  return normalizeCellSelection({
    visualSlots: before.visualSlots.filter((ref) => !visualKeys.has(visualSlotKey(ref))),
    gridPoints: before.gridPoints.filter((ref) => !pointKeys.has(gridPointKey(ref))),
    hitScope: before.hitScope,
  })
}

export function changeStampPlacementSelection(
  current: MapSelection,
  placementIds: readonly string[],
  mode: SelectionChangeMode,
): MapSelection {
  const incoming = [...new Set(placementIds)]
  if (mode === 'replace' || current.kind !== 'stamp-placements')
    return normalizeStampPlacementSelection(incoming)
  const resolvedMode =
    mode === 'toggle' && incoming.every((id) => current.placementIds.includes(id))
      ? 'subtract'
      : mode === 'toggle'
        ? 'add'
        : mode
  if (resolvedMode === 'add')
    return normalizeStampPlacementSelection([...current.placementIds, ...incoming])
  const removed = new Set(incoming)
  return normalizeStampPlacementSelection(
    current.placementIds.filter((placementId) => !removed.has(placementId)),
  )
}

/** Ctrl/Cmd 切换优先于 Shift 纯追加；同时按键时也按切换处理。 */
export function selectionModeFromModifiers(modifiers: SelectionModifierState): SelectionChangeMode {
  if (modifiers.ctrlKey || modifiers.metaKey) return 'toggle'
  if (modifiers.shiftKey) return 'add'
  return 'replace'
}

/** 以 CSS 屏幕像素判定 click/drag，缩放倍率不改变手感。 */
export function isMapSelectionDrag(
  start: { x: number; y: number },
  current: { x: number; y: number },
  threshold = 3,
): boolean {
  return Math.hypot(current.x - start.x, current.y - start.y) >= threshold
}

/** 删除图层/缩图/解组后裁去悬空 ref 或 placement id。 */
export function clipMapSelection(selection: MapSelection, map: ProjectMap): MapSelection {
  if (selection.kind === 'none') return selection
  if (selection.kind === 'stamp-placements') {
    const selected = new Set(selection.placementIds)
    const placementIds = projectMapStampPlacements(map)
      .map((placement) => placement.id)
      .filter((id) => selected.has(id))
    if (
      placementIds.length === selection.placementIds.length &&
      placementIds.every((id, index) => id === selection.placementIds[index])
    )
      return selection
    return normalizeStampPlacementSelection(placementIds)
  }
  const layerIds = new Set(map.layers.map((layer) => layer.id))
  const placementVisualKeys = new Set<string>()
  const placementGridKeys = new Set<string>()
  for (const placement of projectMapStampPlacements(map)) {
    for (const ref of placement.visualSlots) placementVisualKeys.add(visualSlotKey(ref))
    for (const ref of placement.gridPoints) placementGridKeys.add(gridPointKey(ref))
  }
  const next = normalizeCellSelection({
    visualSlots: selection.visualSlots.filter(
      (ref) =>
        layerIds.has(ref.layerId) &&
        isLatticeInside(map, ref) &&
        !placementVisualKeys.has(visualSlotKey(ref)),
    ),
    gridPoints: selection.gridPoints.filter(
      (ref) => isLatticeInside(map, ref) && !placementGridKeys.has(gridPointKey(ref)),
    ),
    hitScope: selection.hitScope,
  })
  if (
    next.kind === 'cells' &&
    next.visualSlots.length === selection.visualSlots.length &&
    next.gridPoints.length === selection.gridPoints.length
  )
    return selection
  return next
}

function toggle(values: readonly string[], value: string): string[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value]
}

export function mapWorkspaceReducer(
  state: MapWorkspaceState,
  action: MapWorkspaceAction,
): MapWorkspaceState {
  if (action.type === 'reset')
    return Object.keys(state.maps).length === 0 ? state : createMapWorkspaceState()
  if (action.type === 'remove-map') {
    if (!Object.hasOwn(state.maps, action.mapId)) return state
    const maps = { ...state.maps }
    delete maps[action.mapId]
    return { maps }
  }
  const current = mapWorkspaceDocument(state, action.mapId)
  let next: MapWorkspaceDocumentState
  switch (action.type) {
    case 'change-selection':
      next = {
        ...current,
        selection: changeMapSelection(current.selection, action.input, action.mode),
        stampGroupEditContext: undefined,
      }
      break
    case 'change-stamp-selection': {
      const selection = changeStampPlacementSelection(
        current.selection,
        action.placementIds,
        action.mode,
      )
      next = {
        ...current,
        selection,
        stampGroupEditContext:
          selection.kind === 'stamp-placements' &&
          selection.placementIds.length === 1 &&
          selection.placementIds[0] === current.stampGroupEditContext?.placementId
            ? current.stampGroupEditContext
            : undefined,
      }
      break
    }
    case 'set-selection':
      next = {
        ...current,
        selection:
          action.selection.kind === 'cells'
            ? normalizeCellSelection(action.selection)
            : action.selection.kind === 'stamp-placements'
              ? normalizeStampPlacementSelection(action.selection.placementIds)
              : action.selection,
        stampGroupEditContext:
          action.selection.kind === 'stamp-placements' &&
          action.selection.placementIds.length === 1 &&
          action.selection.placementIds[0] === current.stampGroupEditContext?.placementId
            ? current.stampGroupEditContext
            : undefined,
      }
      break
    case 'clear-selection':
      next = { ...current, selection: { kind: 'none' }, stampGroupEditContext: undefined }
      break
    case 'enter-stamp-group-edit':
      next =
        current.selection.kind === 'stamp-placements' &&
        current.selection.placementIds.length === 1 &&
        current.selection.placementIds[0] === action.placementId
          ? {
              ...current,
              stampGroupEditContext: {
                placementId: action.placementId,
                selection: normalizeStampGroupCellSelection(action.selection),
              },
            }
          : current
      break
    case 'set-stamp-group-selection':
      next = current.stampGroupEditContext
        ? {
            ...current,
            stampGroupEditContext: {
              ...current.stampGroupEditContext,
              selection: normalizeStampGroupCellSelection(action.selection),
            },
          }
        : current
      break
    case 'exit-stamp-group-edit':
      next = current.stampGroupEditContext
        ? { ...current, stampGroupEditContext: undefined }
        : current
      break
    case 'set-hit-scope':
      // R2：切 scope 保留既有选区，只影响下一次命中；UI 会明确提示。
      next = { ...current, hitScope: action.hitScope }
      break
    case 'toggle-hidden-layer':
      next = { ...current, hiddenLayerIds: toggle(current.hiddenLayerIds, action.layerId) }
      break
    case 'toggle-locked-layer':
      next = { ...current, lockedLayerIds: toggle(current.lockedLayerIds, action.layerId) }
      break
    case 'clip-map': {
      const validLayers = new Set(action.map.layers.map((layer) => layer.id))
      const selection = clipMapSelection(current.selection, action.map)
      const editPlacement = current.stampGroupEditContext
        ? projectMapStampPlacements(action.map).find(
            (placement) => placement.id === current.stampGroupEditContext?.placementId,
          )
        : undefined
      const editVisualKeys = new Set(editPlacement?.visualSlots.map(visualSlotKey) ?? [])
      const editGridKeys = new Set(editPlacement?.gridPoints.map(gridPointKey) ?? [])
      const editSelection = current.stampGroupEditContext?.selection
      const clippedEditSelection = editSelection
        ? normalizeStampGroupCellSelection(
            editSelection.kind === 'cells'
              ? {
                  ...editSelection,
                  visualSlots: editSelection.visualSlots.filter((ref) =>
                    editVisualKeys.has(visualSlotKey(ref)),
                  ),
                  gridPoints: editSelection.gridPoints.filter((ref) =>
                    editGridKeys.has(gridPointKey(ref)),
                  ),
                }
              : editSelection,
          )
        : undefined
      next = {
        ...current,
        selection,
        stampGroupEditContext:
          selection.kind === 'stamp-placements' &&
          selection.placementIds.length === 1 &&
          editPlacement !== undefined &&
          selection.placementIds[0] === editPlacement.id &&
          clippedEditSelection
            ? { placementId: editPlacement.id, selection: clippedEditSelection }
            : undefined,
        hiddenLayerIds: current.hiddenLayerIds.filter((id) => validLayers.has(id)),
        lockedLayerIds: current.lockedLayerIds.filter((id) => validLayers.has(id)),
      }
      break
    }
    default: {
      const unreachable: never = action
      return unreachable
    }
  }
  if (next === current) return state
  return { maps: { ...state.maps, [action.mapId]: next } }
}

function layersInScope(
  map: ProjectMap,
  activeLayerId: string,
  hitScope: MapHitScope,
  hiddenLayerIds: ReadonlySet<string>,
  lockedLayerIds: ReadonlySet<string>,
) {
  if (hitScope === 'active-layer') {
    const active = map.layers.find((layer) => layer.id === activeLayerId)
    return active && !hiddenLayerIds.has(active.id) && !lockedLayerIds.has(active.id)
      ? [active]
      : []
  }
  return map.layers.filter(
    (layer) => !hiddenLayerIds.has(layer.id) && !lockedLayerIds.has(layer.id),
  )
}

/** 单击/框选把逻辑格扩成当前显式作用域；空视觉槽仍保留，便于粘贴目标和碰撞编辑。 */
export function selectionForGridPoints(
  map: ProjectMap,
  points: readonly GridPointRef[],
  options: {
    activeLayerId: string
    hitScope: MapHitScope
    hiddenLayerIds?: ReadonlySet<string>
    lockedLayerIds?: ReadonlySet<string>
    excludedVisualSlotKeys?: Pick<ReadonlySet<string>, 'has'>
    excludedGridPointKeys?: Pick<ReadonlySet<string>, 'has'>
  },
): MapCellSelectionInput {
  const hidden = options.hiddenLayerIds ?? new Set<string>()
  const locked = options.lockedLayerIds ?? new Set<string>()
  const validPoints = uniqueBy(
    points.filter((point) => isLatticeInside(map, point)),
    gridPointKey,
  )
  const layers = layersInScope(map, options.activeLayerId, options.hitScope, hidden, locked)
  if (layers.length === 0) return { visualSlots: [], gridPoints: [], hitScope: options.hitScope }
  return {
    visualSlots: layers.flatMap((layer) =>
      validPoints
        .map((point) => ({ ...point, layerId: layer.id }))
        .filter((ref) => !options.excludedVisualSlotKeys?.has(visualSlotKey(ref))),
    ),
    gridPoints: validPoints.filter(
      (point) => !options.excludedGridPointKeys?.has(gridPointKey(point)),
    ),
    hitScope: options.hitScope,
  }
}

/** R3：全选固定取活动层非空视觉实例 + 非默认碰撞格，不受跨层框选开关影响。 */
export function selectAllMapContent(
  map: ProjectMap,
  options: {
    activeLayerId: string
    hitScope: MapHitScope
    hiddenLayerIds?: ReadonlySet<string>
    lockedLayerIds?: ReadonlySet<string>
    excludedVisualSlotKeys?: Pick<ReadonlySet<string>, 'has'>
    excludedGridPointKeys?: Pick<ReadonlySet<string>, 'has'>
  },
): MapSelection {
  const hidden = options.hiddenLayerIds ?? new Set<string>()
  const locked = options.lockedLayerIds ?? new Set<string>()
  const layers = layersInScope(map, options.activeLayerId, 'active-layer', hidden, locked)
  if (layers.length === 0) return { kind: 'none' }
  const visualSlots: VisualSlotRef[] = []
  for (const layer of layers) {
    for (let row = 0; row < map.height * 2; row++) {
      for (let col = 0; col < map.width; col++) {
        if (layer.tiles[row]?.[col] !== null && layer.tiles[row]?.[col] !== undefined)
          if (!options.excludedVisualSlotKeys?.has(visualSlotKey({ layerId: layer.id, row, col })))
            visualSlots.push({ layerId: layer.id, row, col })
      }
    }
  }
  const gridPoints: GridPointRef[] = []
  for (let row = 0; row < map.height * 2; row++) {
    for (let col = 0; col < map.width; col++) {
      if (
        (map.collision[row]?.[col] ?? 0) !== 0 &&
        !options.excludedGridPointKeys?.has(gridPointKey({ row, col }))
      )
        gridPoints.push({ row, col })
    }
  }
  return normalizeCellSelection({ visualSlots, gridPoints, hitScope: options.hitScope })
}

function mixed<T extends number | null>(values: readonly T[]): MixedValue<T> {
  const first = values[0]
  if (first === undefined) return { kind: 'empty' }
  return values.every((value) => Object.is(value, first))
    ? { kind: 'single', value: first }
    : { kind: 'mixed' }
}

export function mapSelectionBounds(selection: MapSelection): MapSelectionBounds | undefined {
  if (selection.kind !== 'cells') return undefined
  if (selection.gridPoints.length === 0 && selection.visualSlots.length === 0) return undefined
  let minRow = Number.POSITIVE_INFINITY
  let minCol = Number.POSITIVE_INFINITY
  let maxRow = Number.NEGATIVE_INFINITY
  let maxCol = Number.NEGATIVE_INFINITY
  const include = (point: GridPointRef): void => {
    minRow = Math.min(minRow, point.row)
    minCol = Math.min(minCol, point.col)
    maxRow = Math.max(maxRow, point.row)
    maxCol = Math.max(maxCol, point.col)
  }
  for (const point of selection.gridPoints) include(point)
  for (const slot of selection.visualSlots) include(slot)
  return {
    minRow,
    minCol,
    maxRow,
    maxCol,
  }
}

/** Inspector 的单值/混合值模型；视觉槽和格点通道分别统计。 */
export function summarizeMapSelection(
  selection: MapSelection,
  map: ProjectMap,
): MapSelectionSummary {
  if (selection.kind !== 'cells') {
    return {
      visualSlotCount: 0,
      visualInstanceCount: 0,
      emptySlotCount: 0,
      gridPointCount: 0,
      layerIds: [],
      tileId: { kind: 'empty' },
      height: { kind: 'empty' },
      collision: { kind: 'empty' },
    }
  }
  const tiles: (number | null)[] = []
  const heights: number[] = []
  let emptySlotCount = 0
  const layerIds = new Set<string>()
  for (const ref of selection.visualSlots) {
    const layer = map.layers.find((candidate) => candidate.id === ref.layerId)
    if (!layer) continue
    layerIds.add(layer.id)
    const tileId = layer.tiles[ref.row]?.[ref.col]
    if (tileId === undefined) continue
    tiles.push(tileId)
    if (tileId === null) {
      emptySlotCount++
      continue
    }
    heights.push(mapInstanceHeight(layer, ref.row, ref.col))
  }
  const collision = selection.gridPoints.flatMap((point) => {
    const value = map.collision[point.row]?.[point.col]
    return value === undefined ? [] : [value]
  })
  return {
    visualSlotCount: tiles.length,
    visualInstanceCount: tiles.length - emptySlotCount,
    emptySlotCount,
    gridPointCount: collision.length,
    layerIds: [...layerIds],
    bounds: mapSelectionBounds(selection),
    tileId: mixed(tiles),
    height: mixed(heights),
    collision: mixed(collision),
  }
}
