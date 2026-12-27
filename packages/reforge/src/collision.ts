/** ProjectMap 独立 collision lattice 的统一判定。 */
import {
  type GridPos,
  gridToPixel,
  type IsometricMapContent,
  type ProjectMap,
} from '@type-pal/content'
import { isLatticeInside, pixelToLattice } from './map-lattice.js'

/** 世界像素坐标落到 lattice 后查独立碰撞值；界外恒阻挡。 */
export function buildIsBlocked(
  map: IsometricMapContent<number | null>,
): (x: number, y: number) => boolean {
  return (x, y) => {
    const pos = pixelToLattice(x, y)
    if (!isLatticeInside(map, pos)) return true
    return (map.collision[pos.row]?.[pos.col] ?? 1) !== 0
  }
}

/** 两个世界像素点是否落在同一个错排菱形实例。 */
export function sameLatticeCell(ax: number, ay: number, bx: number, by: number): boolean {
  const a = pixelToLattice(ax, ay)
  const b = pixelToLattice(bx, by)
  return a.col === b.col && a.row === b.row
}

/** 剧情可把队伍放在阻挡格。离开时允许经过脚下同一个子格，界外仍阻挡。 */
export function isBlockedAt(map: ProjectMap, pos: GridPos, departing?: GridPos): boolean {
  const { x, y } = gridToPixel(pos)
  if (!buildIsBlocked(map)(x, y)) return false
  if (!departing || !isLatticeInside(map, pixelToLattice(x, y))) return true
  const origin = gridToPixel(departing)
  return !sameLatticeCell(x, y, origin.x, origin.y)
}

/** 两个 GridPos 是否在同一站立格。height 不参与逻辑碰撞。 */
export function sameGrid(a: GridPos, b: GridPos): boolean {
  return a.col === b.col && a.row === b.row
}
