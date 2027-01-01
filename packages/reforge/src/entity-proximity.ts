import type { Facing, GridPos } from '@type-pal/content'
import { interactionFacingToward } from './entity-walk.js'

/** Read live entity positions using the strict diamond-grid radius, independent of height. */
export function areEntityPositionsNear(
  from: GridPos | undefined,
  to: GridPos | undefined,
  range: number,
): boolean {
  return (
    !!from && !!to && Math.max(Math.abs(from.col - to.col), Math.abs(from.row - to.row)) < range
  )
}

// A moving sprite may sit between grid points. Search uses its containing
// 32×16 tile and half-tile flag, not a rounded diamond-grid position.
function searchCell({ col, row }: GridPos) {
  if (Number.isInteger(col) && Number.isInteger(row)) return { col, row }
  const x = (col - row) / 2
  const y = Math.floor((col + row) / 2)
  return { col: Math.ceil(x) + y, row: y - Math.floor(x) }
}

/** Lower rank wins. Each row probes straight ahead, then the two flanks
 * (vertical screen neighbour first). The three authored reaches cover
 * indices 0–2, 0–8 and 0–12. Equal ranks retain scene order. */
export function interactionRank(origin: GridPos, facing: Facing, target: GridPos, range: number) {
  const from = searchCell(origin)
  const to = searchCell(target)
  const dc = to.col - from.col
  const dr = to.row - from.row
  if (!dc && !dr) return 0
  const horizontal = facing === 'left' || facing === 'right'
  const sign = facing === 'up' || facing === 'left' ? -1 : 1
  const forward = (horizontal ? dc : dr) * sign
  const lateral = (horizontal ? dr : dc) * sign
  if (forward <= 0 || Math.abs(lateral) > 1) return Number.POSITIVE_INFINITY
  const rank = 3 * (forward - 1) + (lateral === 0 ? 1 : lateral === 1 ? 2 : 3)
  const last = range <= 1 ? 2 : range === 2 ? 8 : 3 * Math.max(4, range)
  return rank <= last ? rank : Number.POSITIVE_INFINITY
}

const opposite: Record<Facing, Facing> = { up: 'down', down: 'up', left: 'right', right: 'left' }

// At either side cell of a manual search two headings share a screen
// axis. Only break that tie while the speaker is still in the search cone.
export function scriptFacingToward(
  from: GridPos,
  to: GridPos,
  search?: { facing: Facing; range?: number },
): Facing {
  if (search && Math.abs(from.col - to.col) === Math.abs(from.row - to.row)) {
    const rank = interactionRank(to, search.facing, from, search.range ?? 1)
    if (rank > 0 && Number.isFinite(rank)) return opposite[search.facing]
  }
  return interactionFacingToward(from, to)
}
