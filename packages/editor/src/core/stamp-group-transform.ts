import type { ProjectMap, StampPlacementGroupV1 } from '@type-pal/content'
import { isLatticeInside } from '@type-pal/reforge'
import { resolveRelativeLatticeOffset } from './map-lattice-transform.js'
import {
  type MapPatchPermissionSnapshot,
  type PreparedProjectMapPatch,
  type ProjectMapPatch,
  ProjectMapPatchError,
  prepareProjectMapPatch,
  prepareStampGroupTransformPatch,
} from './map-patch.js'
import type { GridPointRef, MapSelection, VisualSlotRef } from './map-selection.js'
import { gridPointKey, visualSlotKey } from './map-selection.js'
import type {
  MapTransformConflict,
  MapTransformConflictPolicy,
  MapTransformIssue,
  MapTransformPlan,
} from './map-transform.js'
import { captureStampGroupClipboard, type StampGroupClipboard } from './stamp-group-clipboard.js'
import { buildStampPlacementIndex } from './stamp-ownership.js'

export { captureStampGroupClipboard, type StampGroupClipboard } from './stamp-group-clipboard.js'

export type StampGroupTransformKind = 'move' | 'paste' | 'delete'

export interface StampGroupTransformPlan extends MapTransformPlan {
  kind: StampGroupTransformKind
  mapId: string
  mapRevision: number
  baseMap: ProjectMap
  preparedPatch?: PreparedProjectMapPatch
  removePlacementIds: string[]
  upsertPlacements: StampPlacementGroupV1[]
  changed: boolean
  placementSelection: Extract<MapSelection, { kind: 'stamp-placements' }> | { kind: 'none' }
}

export interface StampGroupTransformPermission {
  hiddenLayerIds: readonly string[]
  lockedLayerIds: readonly string[]
}

function isLegalDestination(map: ProjectMap, ref: GridPointRef): boolean {
  return Number.isInteger(ref.row) && Number.isInteger(ref.col) && isLatticeInside(map, ref)
}

function nextCopyId(
  sourceId: string,
  existingIds: Pick<ReadonlyMap<string, unknown>, 'has'>,
  reservedIds: Set<string>,
): string {
  const isTaken = (id: string) => existingIds.has(id) || reservedIds.has(id)
  const base = `${sourceId}-copy`
  if (!isTaken(base)) {
    reservedIds.add(base)
    return base
  }
  let suffix = 2
  while (isTaken(`${base}-${suffix}`)) suffix += 1
  const id = `${base}-${suffix}`
  reservedIds.add(id)
  return id
}

function selectionForPreview(
  placements: readonly StampPlacementGroupV1[],
): Extract<MapSelection, { kind: 'cells' }> {
  return {
    kind: 'cells',
    hitScope: 'visible-unlocked-layers',
    visualSlots: placements.flatMap(({ visualSlots }) => visualSlots.map((ref) => ({ ...ref }))),
    gridPoints: placements.flatMap(({ gridPoints }) => gridPoints.map((ref) => ({ ...ref }))),
  }
}

function planStampGroupTransform(input: {
  kind: StampGroupTransformKind
  mapId: string
  map: ProjectMap
  mapRevision: number
  clipboard: StampGroupClipboard
  anchor?: GridPointRef
  sourcePlacementIds: readonly string[]
  permission: StampGroupTransformPermission
  conflictPolicy: MapTransformConflictPolicy
  expectedMap?: ProjectMap
}): StampGroupTransformPlan {
  const issues: MapTransformIssue[] = []
  const conflicts: MapTransformConflict[] = []
  const selectedIds = new Set(input.sourcePlacementIds)
  const targetAnchor = input.anchor ?? input.clipboard.sourceAnchor
  if (input.expectedMap && input.expectedMap !== input.map)
    issues.push({
      code: 'stamp-selection-unsupported',
      message: '组合移动预览已过期；地图内容变化后必须重新开始移动。',
    })
  if (input.clipboard.sourceMapId !== input.mapId)
    issues.push({
      code: 'stamp-selection-unsupported',
      message: '组合首版不支持跨地图粘贴；请在来源地图内完成变换。',
    })
  const index = buildStampPlacementIndex(input.map)
  if (input.kind !== 'paste') {
    const missing = input.sourcePlacementIds.find((id) => !index.byId.has(id))
    if (missing)
      issues.push({
        code: 'stamp-selection-unsupported',
        message: `放置组“${missing}”不存在或已被移除。`,
      })
    const clipboardIds = new Set(input.clipboard.placements.map((placement) => placement.sourceId))
    if (
      clipboardIds.size !== selectedIds.size ||
      [...selectedIds].some((id) => !clipboardIds.has(id))
    )
      issues.push({
        code: 'stamp-selection-unsupported',
        message: '组合移动快照与当前组选区不一致；请重新开始移动。',
      })
  }
  if (
    input.kind === 'paste' &&
    input.clipboard.identity === 'preserve' &&
    input.clipboard.placements.some((placement) => index.byId.has(placement.sourceId))
  )
    issues.push({
      code: 'stamp-selection-unsupported',
      message: '剪切粘贴的原放置组 ID 已存在；请先删除原组，或重新执行复制。',
    })

  const requiredLayers = new Set(
    input.clipboard.placements.flatMap((placement) =>
      placement.visual.map((member) => member.sourceRef.layerId),
    ),
  )
  const moving = input.kind === 'move'
  const sourceVisualKeys = new Set(
    moving
      ? input.clipboard.placements.flatMap(({ visual }) =>
          visual.map(({ sourceRef }) => visualSlotKey(sourceRef)),
        )
      : [],
  )
  const sourceCollisionKeys = new Set(
    moving
      ? input.clipboard.placements.flatMap(({ collision }) =>
          collision.map(({ sourceRef }) => gridPointKey(sourceRef)),
        )
      : [],
  )
  const tileWrites = new Map<string, ProjectMapPatch['visual'][number]>()
  const tilesetWrites = new Map<string, ProjectMapPatch['visual'][number]>()
  const heightWrites = new Map<string, ProjectMapPatch['visual'][number]>()
  const collisionWrites = new Map<string, ProjectMapPatch['collision'][number]>()

  if (input.kind !== 'paste') {
    for (const placement of input.clipboard.placements) {
      for (const member of placement.visual) {
        const key = visualSlotKey(member.sourceRef)
        tileWrites.set(key, { channel: 'tileId', ref: member.sourceRef, value: null })
        tilesetWrites.set(key, { channel: 'tilesetId', ref: member.sourceRef, value: null })
        heightWrites.set(key, { channel: 'height', ref: member.sourceRef, value: 0 })
      }
      for (const member of placement.collision)
        collisionWrites.set(gridPointKey(member.sourceRef), { ref: member.sourceRef, value: 0 })
    }
  }

  const resolvedPlacements: StampPlacementGroupV1[] = []
  if (input.kind !== 'delete') {
    // placement 反向索引按 immutable map 缓存；copy 只查询 id，不在 pointer preview 中遍历全表。
    const reservedCopyIds = new Set<string>()
    for (const placement of input.clipboard.placements) {
      const visualSlots: VisualSlotRef[] = []
      const gridPoints: GridPointRef[] = []
      const resolvedAnchor = resolveRelativeLatticeOffset(targetAnchor, placement.anchorOffset)
      if (!isLegalDestination(input.map, resolvedAnchor))
        issues.push({
          code: 'out-of-bounds',
          message: `组合“${placement.sourceId}”的目标锚点越出地图边界。`,
          ref: resolvedAnchor,
        })
      for (const member of placement.visual) {
        const point = resolveRelativeLatticeOffset(targetAnchor, member.offset)
        const ref = { ...point, layerId: member.sourceRef.layerId }
        visualSlots.push(ref)
        if (!isLegalDestination(input.map, ref)) {
          issues.push({ code: 'out-of-bounds', message: '组合目标视觉槽越出地图边界。', ref })
          continue
        }
        const layer = input.map.layers.find((candidate) => candidate.id === ref.layerId)
        if (!layer) {
          issues.push({ code: 'layer-missing', message: `目标图层“${ref.layerId}”不存在。`, ref })
          continue
        }
        const key = visualSlotKey(ref)
        const isMoveSource = sourceVisualKeys.has(key)
        const current = layer.tiles[ref.row]?.[ref.col]
        if (!isMoveSource && current !== null && current !== undefined)
          conflicts.push({
            channel: 'visual',
            ref,
            currentValue: current,
            incomingValue: member.tileId,
          })
        tileWrites.set(key, { channel: 'tileId', ref, value: member.tileId })
        tilesetWrites.set(key, { channel: 'tilesetId', ref, value: member.tilesetId })
        heightWrites.set(key, { channel: 'height', ref, value: member.height })
      }
      for (const member of placement.collision) {
        const ref = resolveRelativeLatticeOffset(targetAnchor, member.offset)
        gridPoints.push(ref)
        if (!isLegalDestination(input.map, ref)) {
          issues.push({ code: 'out-of-bounds', message: '组合目标碰撞格点越出地图边界。', ref })
          continue
        }
        const key = gridPointKey(ref)
        const isMoveSource = sourceCollisionKeys.has(key)
        const current = input.map.collision[ref.row]?.[ref.col] ?? 0
        if (!isMoveSource && current !== 0)
          conflicts.push({
            channel: 'collision',
            ref,
            currentValue: current,
            incomingValue: member.value,
          })
        collisionWrites.set(key, { ref, value: member.value })
      }
      const id =
        input.kind === 'move' || input.clipboard.identity === 'preserve'
          ? placement.sourceId
          : nextCopyId(placement.sourceId, index.byId, reservedCopyIds)
      resolvedPlacements.push({
        id,
        ...(placement.sourceStampId ? { sourceStampId: placement.sourceStampId } : {}),
        ...(placement.sourceStampName ? { sourceStampName: placement.sourceStampName } : {}),
        anchor: resolvedAnchor,
        visualSlots,
        gridPoints,
      })
    }
  }

  const patch: ProjectMapPatch = {
    visual: [...tileWrites.values(), ...tilesetWrites.values(), ...heightWrites.values()],
    collision: [...collisionWrites.values()],
  }
  const permission: MapPatchPermissionSnapshot = {
    hiddenLayerIds: [...input.permission.hiddenLayerIds],
    lockedLayerIds: [...input.permission.lockedLayerIds],
    requiredWritableLayerIds: [...requiredLayers],
  }
  let preparedPatch: PreparedProjectMapPatch | undefined
  if (issues.length === 0) {
    try {
      preparedPatch =
        input.kind === 'paste'
          ? prepareProjectMapPatch(input.map, patch, permission)
          : prepareStampGroupTransformPatch(input.map, patch, permission, selectedIds)
    } catch (cause) {
      if (cause instanceof ProjectMapPatchError)
        issues.push(
          ...cause.issues.map((issue) => ({
            code:
              issue.code === 'visual-owned' || issue.code === 'collision-owned'
                ? issue.code
                : ('stamp-selection-unsupported' as const),
            message: issue.message,
            ...(issue.ref ? { ref: issue.ref } : {}),
            ...(issue.ownerPlacementId ? { ownerPlacementId: issue.ownerPlacementId } : {}),
          })),
        )
      else
        issues.push({
          code: 'stamp-selection-unsupported',
          message: cause instanceof Error ? cause.message : String(cause),
        })
    }
  }
  const noOp =
    input.kind === 'move' &&
    targetAnchor.row === input.clipboard.sourceAnchor.row &&
    targetAnchor.col === input.clipboard.sourceAnchor.col
  if (noOp && issues.length === 0)
    issues.push({ code: 'empty-selection', message: '组合目标与当前位置相同，没有可提交的变化。' })
  const canApply =
    issues.length === 0 &&
    preparedPatch !== undefined &&
    !noOp &&
    (input.conflictPolicy === 'overwrite' || conflicts.length === 0)
  return {
    kind: input.kind,
    mapId: input.mapId,
    mapRevision: input.mapRevision,
    baseMap: input.map,
    ...(preparedPatch ? { preparedPatch } : {}),
    removePlacementIds: input.kind === 'paste' ? [] : [...selectedIds],
    upsertPlacements: resolvedPlacements,
    changed: canApply,
    patch: canApply ? patch : { visual: [], collision: [] },
    requiredWritableLayerIds: [...requiredLayers],
    nextSelection:
      input.kind === 'delete' ? { kind: 'none' } : selectionForPreview(resolvedPlacements),
    placementSelection:
      input.kind === 'delete'
        ? { kind: 'none' }
        : { kind: 'stamp-placements', placementIds: resolvedPlacements.map(({ id }) => id) },
    conflicts,
    issues,
    canApply,
  }
}

export function planStampGroupMove(input: {
  mapId: string
  map: ProjectMap
  mapRevision: number
  placementIds: readonly string[]
  targetAnchor: GridPointRef
  permission: StampGroupTransformPermission
  conflictPolicy?: MapTransformConflictPolicy
  /** UI pointer preview 复用 beginMove 时的一次快照，避免每次 hover 重抓整组矩阵。 */
  clipboard?: StampGroupClipboard
  /** move 不是 copy；源地图变更后旧快照必须 fail-loud。 */
  expectedMap?: ProjectMap
}): StampGroupTransformPlan {
  const clipboard =
    input.clipboard ??
    captureStampGroupClipboard(input.mapId, input.map, input.placementIds, 'preserve')
  if (!clipboard)
    return planStampGroupTransform({
      kind: 'move',
      ...input,
      clipboard: {
        kind: 'stamp-placements',
        sourceMapId: input.mapId,
        sourceTilesetIds: [...input.map.tilesetRefs],
        sourceAnchor: input.targetAnchor,
        identity: 'preserve',
        placements: [],
      },
      anchor: input.targetAnchor,
      sourcePlacementIds: input.placementIds,
      conflictPolicy: input.conflictPolicy ?? 'reject',
      expectedMap: input.expectedMap,
    })
  return planStampGroupTransform({
    kind: 'move',
    mapId: input.mapId,
    map: input.map,
    mapRevision: input.mapRevision,
    clipboard,
    anchor: input.targetAnchor,
    sourcePlacementIds: input.placementIds,
    permission: input.permission,
    conflictPolicy: input.conflictPolicy ?? 'reject',
    expectedMap: input.expectedMap,
  })
}

export function planStampGroupPaste(input: {
  mapId: string
  map: ProjectMap
  mapRevision: number
  clipboard: StampGroupClipboard
  targetAnchor: GridPointRef
  permission: StampGroupTransformPermission
  conflictPolicy?: MapTransformConflictPolicy
}): StampGroupTransformPlan {
  return planStampGroupTransform({
    kind: 'paste',
    mapId: input.mapId,
    map: input.map,
    mapRevision: input.mapRevision,
    clipboard: input.clipboard,
    anchor: input.targetAnchor,
    sourcePlacementIds: [],
    permission: input.permission,
    conflictPolicy: input.conflictPolicy ?? 'reject',
  })
}

export function planStampGroupDelete(input: {
  mapId: string
  map: ProjectMap
  mapRevision: number
  placementIds: readonly string[]
  permission: StampGroupTransformPermission
}): StampGroupTransformPlan {
  const clipboard = captureStampGroupClipboard(
    input.mapId,
    input.map,
    input.placementIds,
    'preserve',
  )
  if (!clipboard) throw new Error('请先选择至少一个完整放置组。')
  return planStampGroupTransform({
    kind: 'delete',
    mapId: input.mapId,
    map: input.map,
    mapRevision: input.mapRevision,
    clipboard,
    sourcePlacementIds: input.placementIds,
    permission: input.permission,
    conflictPolicy: 'overwrite',
  })
}
