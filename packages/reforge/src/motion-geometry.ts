import type { GridPos } from '@type-pal/content'

export const COLLISION_EPSILON = 1e-6
const TERRAIN_SAMPLE_STEP = 0.25
const FOOTPRINT_DISTANCE = 1 - COLLISION_EPSILON

export interface FootprintOffset {
  dcol: number
  drow: number
}

function chebyshevDistance(a: GridPos, b: GridPos): number {
  return Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row))
}

/** Continuous footpoint overlap. Height is intentionally not part of logical collision. */
export function motionFootprintsOverlap(a: GridPos, b: GridPos): boolean {
  return chebyshevDistance(a, b) < FOOTPRINT_DISTANCE
}

function addOffset(pos: GridPos, offset: FootprintOffset): GridPos {
  return {
    col: pos.col + offset.dcol,
    row: pos.row + offset.drow,
    height: pos.height,
  }
}

function lerpPos(from: GridPos, to: GridPos, t: number): GridPos {
  return {
    col: from.col + (to.col - from.col) * t,
    row: from.row + (to.row - from.row) * t,
    height: from.height + (to.height - from.height) * t,
  }
}

/** Sample terrain at no more than 0.25 grid units, including the endpoint. */
export function motionTerrainSweepBlocked(
  from: GridPos,
  to: GridPos,
  footprints: readonly FootprintOffset[],
  terrainBlocked: (pos: GridPos) => boolean,
): boolean {
  const distance = chebyshevDistance(from, to)
  const samples = Math.max(1, Math.ceil(distance / TERRAIN_SAMPLE_STEP))
  for (let i = 1; i <= samples; i++) {
    const base = lerpPos(from, to, i / samples)
    for (const footprint of footprints) {
      if (terrainBlocked(addOffset(base, footprint))) return true
    }
  }
  return false
}

function addCandidateTime(times: number[], value: number): void {
  if (Number.isFinite(value) && value > 0 && value < 1) times.push(value)
}

/** Exact minimum L-infinity distance of two linearly moving points over one logical subphase. */
function minimumRelativeDistance(
  aFrom: GridPos,
  aTo: GridPos,
  bFrom: GridPos,
  bTo: GridPos,
): number {
  const x0 = aFrom.col - bFrom.col
  const y0 = aFrom.row - bFrom.row
  const vx = aTo.col - aFrom.col - (bTo.col - bFrom.col)
  const vy = aTo.row - aFrom.row - (bTo.row - bFrom.row)
  const times = [0, 1]
  if (vx !== 0) addCandidateTime(times, -x0 / vx)
  if (vy !== 0) addCandidateTime(times, -y0 / vy)
  if (vx !== vy) addCandidateTime(times, (y0 - x0) / (vx - vy))
  if (vx !== -vy) addCandidateTime(times, (-y0 - x0) / (vx + vy))
  let minimum = Number.POSITIVE_INFINITY
  for (const t of times) {
    minimum = Math.min(minimum, Math.max(Math.abs(x0 + vx * t), Math.abs(y0 + vy * t)))
  }
  return minimum
}

interface MotionSweepAssessment {
  /** A new overlap or a deeper point than the starting penetration is always unsafe. */
  unsafe: boolean
  /** At least one compound-footprint pair was already overlapping at the phase start. */
  hadExistingOverlap: boolean
  /** At least one existing pair ends strictly farther apart. */
  improvedExistingOverlap: boolean
}

/**
 * Exact actor sweep for two compound footprints. Internal compound pairs are never compared;
 * the planner aggregates improvements across all other actors before deciding whether escape is legal.
 */
export function assessMotionSweeps(
  aFrom: GridPos,
  aTo: GridPos,
  aFootprints: readonly FootprintOffset[],
  bFrom: GridPos,
  bTo: GridPos,
  bFootprints: readonly FootprintOffset[],
): MotionSweepAssessment {
  let unsafe = false
  let hadExistingOverlap = false
  let improvedExistingOverlap = false
  for (const aOffset of aFootprints) {
    const af = addOffset(aFrom, aOffset)
    const at = addOffset(aTo, aOffset)
    for (const bOffset of bFootprints) {
      const bf = addOffset(bFrom, bOffset)
      const bt = addOffset(bTo, bOffset)
      const startDistance = chebyshevDistance(af, bf)
      const endDistance = chebyshevDistance(at, bt)
      const minimum = minimumRelativeDistance(af, at, bf, bt)
      if (startDistance < FOOTPRINT_DISTANCE) {
        hadExistingOverlap = true
        if (minimum + COLLISION_EPSILON < startDistance) unsafe = true
        if (endDistance > startDistance + COLLISION_EPSILON) improvedExistingOverlap = true
      } else if (minimum < FOOTPRINT_DISTANCE) {
        unsafe = true
      }
    }
  }
  return { unsafe, hadExistingOverlap, improvedExistingOverlap }
}

export function motionSweepsConflict(
  aFrom: GridPos,
  aTo: GridPos,
  aFootprints: readonly FootprintOffset[],
  bFrom: GridPos,
  bTo: GridPos,
  bFootprints: readonly FootprintOffset[],
): boolean {
  const assessment = assessMotionSweeps(aFrom, aTo, aFootprints, bFrom, bTo, bFootprints)
  return assessment.unsafe || (assessment.hadExistingOverlap && !assessment.improvedExistingOverlap)
}
