import {
  type GridPointRef,
  gridPointKey,
  type MapHitCandidate,
  type MapPointerHit,
  visualSlotKey,
} from '../core/map-selection.js'
import type { StampPlacementIndex } from '../core/stamp-ownership.js'

export type MapCandidate =
  | { kind: 'cell'; candidate: MapHitCandidate }
  | {
      kind: 'stamp-placement'
      placementId: string
      ref: GridPointRef
      layerId: string
      layerName: string
      sourceName: string
      locked: boolean
    }

export function stampMemberPoint(
  hit: MapPointerHit,
  index: StampPlacementIndex,
  placementId: string,
  activeLayerId: string,
): GridPointRef {
  for (const candidate of [hit.primary, ...hit.candidates]) {
    if (!candidate?.selectable || candidate.ref.layerId !== activeLayerId) continue
    if (candidate !== hit.primary && !candidate.pixelHit) continue
    if (index.visualOwnerByKey.get(visualSlotKey(candidate.ref)) === placementId) {
      const { row, col } = candidate.ref
      return { row, col }
    }
  }
  return hit.logicalPoint
}

/** Only a pixel hit on another layer can beat an empty active-layer slot. */
export function pickStampPlacement(
  hit: MapPointerHit,
  index: StampPlacementIndex,
  collisionLayerId: string | undefined,
): { placementId: string; layerId: string } | undefined {
  const { primary, candidates, logicalPoint } = hit
  let primaryKey: string | undefined
  if (primary?.selectable) {
    primaryKey = visualSlotKey(primary.ref)
    const placementId = index.visualOwnerByKey.get(primaryKey)
    if (placementId) return { placementId, layerId: primary.ref.layerId }
    if (primary.tileId !== null) return undefined
  }
  for (const candidate of candidates) {
    if (!candidate.selectable || !candidate.pixelHit) continue
    const key = visualSlotKey(candidate.ref)
    if (key === primaryKey) continue
    const placementId = index.visualOwnerByKey.get(key)
    if (placementId) return { placementId, layerId: candidate.ref.layerId }
  }
  if (!collisionLayerId) return undefined
  const placementId = index.collisionOwnerByKey.get(gridPointKey(logicalPoint))
  return placementId ? { placementId, layerId: collisionLayerId } : undefined
}

/** Candidate rows retain panel order and expose each placement only once. */
export function mapCandidateRows(
  hit: MapPointerHit,
  index: StampPlacementIndex,
  collision: { layerId: string; locked: boolean } | undefined,
): MapCandidate[] {
  const rows: MapCandidate[] = []
  const seenPlacements = new Set<string>()
  const appendPlacement = (
    placementId: string,
    ref: GridPointRef,
    layerId: string,
    layerName: string,
    locked: boolean,
  ): void => {
    if (seenPlacements.has(placementId)) return
    seenPlacements.add(placementId)
    rows.push({
      kind: 'stamp-placement',
      placementId,
      ref: { row: ref.row, col: ref.col },
      layerId,
      layerName,
      sourceName: index.byId.get(placementId)?.sourceStampName ?? placementId,
      locked,
    })
  }
  for (const candidate of hit.candidates) {
    const placementId = index.visualOwnerByKey.get(visualSlotKey(candidate.ref))
    if (placementId)
      appendPlacement(
        placementId,
        candidate.ref,
        candidate.ref.layerId,
        candidate.layerName,
        candidate.locked,
      )
    else rows.push({ kind: 'cell', candidate })
  }
  if (collision) {
    const placementId = index.collisionOwnerByKey.get(gridPointKey(hit.logicalPoint))
    if (placementId)
      appendPlacement(
        placementId,
        hit.logicalPoint,
        collision.layerId,
        '碰撞通道',
        collision.locked,
      )
  }
  return rows
}
