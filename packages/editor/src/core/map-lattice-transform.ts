import type { GridPointRef } from './map-selection.js'

export interface RelativeLatticeOffset {
  dRow: number
  /** u = 2*col + rowParity；不能用 raw dCol，否则跨奇偶行会横移 16px。 */
  du: number
}

export function latticeU(point: GridPointRef): number {
  return point.col * 2 + (point.row & 1)
}

export function relativeLatticeOffset(
  point: GridPointRef,
  anchor: GridPointRef,
): RelativeLatticeOffset {
  return { dRow: point.row - anchor.row, du: latticeU(point) - latticeU(anchor) }
}

export function resolveRelativeLatticeOffset(
  anchor: GridPointRef,
  offset: RelativeLatticeOffset,
): GridPointRef {
  const row = anchor.row + offset.dRow
  const u = latticeU(anchor) + offset.du
  return { row, col: (u - (row & 1)) / 2 }
}

export type IsometricNudgeDirection = 'up' | 'down' | 'left' | 'right'

const ISOMETRIC_NUDGE_OFFSETS: Readonly<Record<IsometricNudgeDirection, RelativeLatticeOffset>> = {
  // PAL 的四向沿菱形边移动：上/下分别是屏幕右上/左下，左/右分别是左上/右下。
  up: { dRow: -1, du: 1 },
  down: { dRow: 1, du: -1 },
  left: { dRow: -1, du: -1 },
  right: { dRow: 1, du: 1 },
}

/** 沿错排菱形 lattice 的一个相邻格微调，不能用朴素 dRow/dCol 造成跨格或奇偶行漂移。 */
export function nudgeIsometricLattice(
  anchor: GridPointRef,
  direction: IsometricNudgeDirection,
): GridPointRef {
  return resolveRelativeLatticeOffset(anchor, ISOMETRIC_NUDGE_OFFSETS[direction])
}
