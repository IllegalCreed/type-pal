import type { ProjectMap, StampPlacementGroupV1 } from '@type-pal/content'
import {
  isLatticeInside,
  projectMapStampPlacements,
  removeProjectMapLayer,
  resizeProjectMap,
} from '@type-pal/reforge'
import {
  applyPreparedProjectMapPatch,
  type MapPatchPermissionSnapshot,
  type ProjectMapPatch,
  prepareProjectMapPatch,
} from './map-patch.js'
import { inheritStampPlacementIndex } from './stamp-ownership.js'
import { applyStampPlacementMutation } from './stamp-placement-mutation.js'

export type StampStructureOperation =
  | { kind: 'remove-layer'; layerId: string }
  | { kind: 'resize'; width: number; height: number }

type StampStructurePermission = Pick<
  MapPatchPermissionSnapshot,
  'hiddenLayerIds' | 'lockedLayerIds'
>

export type StampStructureResolutionOptions = {
  /** 地图 revision 之外，核对确认弹窗实际预览过的地图对象。 */
  expectedMap?: ProjectMap
} & (
  | {
      resolution?: 'reject'
      permission?: never
    }
  | {
      resolution: 'ungroup' | 'delete-groups'
      permission: StampStructurePermission
    }
)

interface StampStructureImpact {
  placementIds: string[]
}

export class StampStructureLifecycleError extends Error {
  readonly placementIds: readonly string[]

  constructor(message: string, placementIds: readonly string[] = []) {
    super(message)
    this.name = 'StampStructureLifecycleError'
    this.placementIds = [...placementIds]
  }
}

/** 只报告会破坏 placement 完整性的结构操作；扩图、改名、重排均不受影响。 */
export function inspectStampStructureImpact(
  map: ProjectMap,
  operation: StampStructureOperation,
): StampStructureImpact {
  if (
    (operation.kind === 'resize' &&
      operation.width === map.width &&
      operation.height === map.height) ||
    (operation.kind === 'remove-layer' &&
      (map.layers.length <= 1 || !map.layers.some((layer) => layer.id === operation.layerId)))
  )
    return { placementIds: [] }

  const placementIds = projectMapStampPlacements(map).flatMap((placement) => {
    const affected =
      operation.kind === 'remove-layer'
        ? placement.visualSlots.some((ref) => ref.layerId === operation.layerId)
        : !isLatticeInside(operation, placement.anchor) ||
          placement.visualSlots.some((ref) => !isLatticeInside(operation, ref)) ||
          placement.gridPoints.some((ref) => !isLatticeInside(operation, ref))
    return affected ? [placement.id] : []
  })
  return { placementIds }
}

function deletePlacementContentPatch(placements: readonly StampPlacementGroupV1[]) {
  const visual: ProjectMapPatch['visual'][number][] = []
  for (const placement of placements) {
    for (const ref of placement.visualSlots) {
      visual.push({ channel: 'tileId', ref: { ...ref }, value: null })
      visual.push({ channel: 'tilesetId', ref: { ...ref }, value: null })
      visual.push({ channel: 'height', ref: { ...ref }, value: 0 })
    }
  }
  return {
    visual,
    collision: placements.flatMap((placement) =>
      placement.gridPoints.map((ref) => ({ ref: { ...ref }, value: 0 })),
    ),
  } satisfies ProjectMapPatch
}

function applyStructureOperation(map: ProjectMap, operation: StampStructureOperation): ProjectMap {
  switch (operation.kind) {
    case 'remove-layer':
      return removeProjectMapLayer(map, operation.layerId)
    case 'resize':
      return resizeProjectMap(map, operation.width, operation.height)
  }
}

/** 先解决受影响的组合，再应用结构修改，避免提交悬空的组成员。 */
export function resolveStampStructureOperation(
  map: ProjectMap,
  operation: StampStructureOperation,
  options: StampStructureResolutionOptions = {},
): ProjectMap {
  if (options.expectedMap && options.expectedMap !== map)
    throw new StampStructureLifecycleError('结构操作确认已过期；请按当前地图重新确认。')

  const impact = inspectStampStructureImpact(map, operation)
  if (impact.placementIds.length === 0) {
    const next = applyStructureOperation(map, operation)
    inheritStampPlacementIndex(map, next)
    return next
  }

  const resolution = options.resolution ?? 'reject'
  if (resolution === 'reject')
    throw new StampStructureLifecycleError(
      `此结构操作会破坏 ${impact.placementIds.length} 个组合；请取消，或显式选择“先解组”/“删除整组后继续”。`,
      impact.placementIds,
    )

  if (!options.permission)
    throw new StampStructureLifecycleError('解组或删除整组前必须显式声明图层可写权限。')

  const removed = new Set(impact.placementIds)
  const affected = projectMapStampPlacements(map).filter((placement) => removed.has(placement.id))
  const requiredWritableLayerIds = [
    ...new Set(affected.flatMap((placement) => placement.visualSlots.map((ref) => ref.layerId))),
  ]
  const withoutAffected = applyStampPlacementMutation(map, map, {
    removedPlacementIds: impact.placementIds,
  })
  const permission: MapPatchPermissionSnapshot = {
    hiddenLayerIds: options.permission.hiddenLayerIds,
    lockedLayerIds: options.permission.lockedLayerIds,
    requiredWritableLayerIds,
  }
  const patch =
    resolution === 'delete-groups'
      ? deletePlacementContentPatch(affected)
      : ({ visual: [], collision: [] } satisfies ProjectMapPatch)
  const prepared = prepareProjectMapPatch(withoutAffected, patch, permission)
  const resolved = applyPreparedProjectMapPatch(withoutAffected, prepared)
  const next = applyStructureOperation(resolved, operation)
  inheritStampPlacementIndex(resolved, next)
  return next
}
