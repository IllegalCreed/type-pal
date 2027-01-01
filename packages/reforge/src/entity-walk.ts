import {
  type Facing,
  type GridPos,
  gridToPixel,
  type HostileBehavior,
  type WalkSpeed,
} from '@type-pal/content'

/** The hostile gait already counts committed beats, even when blocked or out of range.
 * Keep that counter intact across a save. Zero suppresses pursuit on a rest beat. */
export function hostileStride(chase: HostileBehavior['chase'], beat: number): number {
  if (!chase?.cadence || !beat) return beat
  const { moveTicks, restTicks } = chase.cadence
  const step = ((beat - 1) % (moveTicks + restTicks)) + 1
  return step <= moveTicks ? step : 0
}

/** Held pauses consume world beats without advancing or resetting the sprite cycle. */
export function hostilePoseStride(chase: HostileBehavior['chase'], beat: number): number {
  const cadence = chase?.cadence
  if (!cadence?.holdOnRest) return hostileStride(chase, beat)
  const period = cadence.moveTicks + cadence.restTicks
  return Math.floor(beat / period) * cadence.moveTicks + Math.min(beat % period, cadence.moveTicks)
}

/** Direction to one logical diamond-grid step. */
export const WALK_STEP: Readonly<Record<Facing, { dcol: number; drow: number }>> = {
  down: { dcol: 0, drow: 1 },
  up: { dcol: 0, drow: -1 },
  left: { dcol: -1, drow: 0 },
  right: { dcol: 1, drow: 0 },
}

/** Original speed code converted to logical grid distance per 100ms world tick. */
export const SPEED_GRID: Readonly<Record<WalkSpeed, number>> = {
  slow: 2 / 8,
  normal: 3 / 8,
  fast: 4 / 8,
  run: 1,
}

/**
 * NPC move-to speeds 2 and 4 alternate movement with a rest (0x11 and 0x7c).
 *
 * The first eligible tick always attempts. Only an actual planner attempt arms one following rest
 * tick; menu/battle/authority/lifecycle pauses never call either transition and therefore cannot
 * age or rephase the command.
 */
export function consumeScheduledMoveRest(
  speed: WalkSpeed,
  restPending: boolean,
): { attempt: boolean; restPending: boolean } {
  if (restPending && restAfterMoveAttempt(speed)) return { attempt: false, restPending: false }
  return { attempt: true, restPending }
}

export function restAfterMoveAttempt(speed: WalkSpeed): boolean {
  return speed === 'slow' || speed === 'fast'
}

/** Original one-step NPC opcode: one quarter of a logical diamond-grid step. */
export function stepEntityPos(pos: GridPos, facing: Facing): GridPos {
  const delta = WALK_STEP[facing]
  return {
    ...pos,
    col: pos.col + delta.dcol * 0.25,
    row: pos.row + delta.drow * 0.25,
  }
}

/** PAL direction quadrants are projected-pixel quadrants, not raw diamond-grid axes. */
export function facingToward(from: GridPos, to: GridPos): Facing {
  const current = gridToPixel(from)
  const target = gridToPixel(to)
  const dx = target.x - current.x
  const dy = target.y - current.y
  return dy < 0 ? (dx < 0 ? 'left' : 'up') : dx < 0 ? 'down' : 'right'
}

/** PAL interaction-facing (play.c), whose zero-axis ties differ from npcWalkTo. */
export function interactionFacingToward(from: GridPos, to: GridPos): Facing {
  const current = gridToPixel(from)
  const target = gridToPixel(to)
  const dx = target.x - current.x
  const dy = target.y - current.y
  return dx > 0 ? (dy > 0 ? 'right' : 'up') : dy > 0 ? 'down' : 'left'
}

/**
 * One authored target-movement tick, along the projected ground-plane line.
 * Keep the speed of a diamond-axis step, but never snap an unrelated, distant axis:
 * an endpoint is reached only when its full remaining distance fits in this tick.
 * Height remains a display-only endpoint property, not part of ground-plane speed.
 */
export function walkTick(
  pos: GridPos,
  to: GridPos,
  speed: WalkSpeed,
): { pos: GridPos; facing: Facing; done: boolean } {
  const cur = gridToPixel(pos)
  const tgt = gridToPixel(to)
  const dx = tgt.x - cur.x
  const dy = tgt.y - cur.y
  const facing = facingToward(pos, to)
  const distance = Math.hypot(dx, dy)
  const distancePerTick = Math.hypot(16, 8) * SPEED_GRID[speed]
  if (distance <= distancePerTick) return { pos: { ...to }, facing, done: true }
  const fraction = distancePerTick / distance
  return {
    pos: {
      ...pos,
      col: pos.col + (to.col - pos.col) * fraction,
      row: pos.row + (to.row - pos.row) * fraction,
    },
    facing,
    done: false,
  }
}

// The party advances its two projected axes independently. On a skew
// approach one component can finish several beats before the other.
// Work in units of 16x8 pixels and leave NPC line interpolation unchanged.
export function partyWalkTick(
  pos: GridPos,
  to: GridPos,
  speed: WalkSpeed,
): ReturnType<typeof walkTick> {
  const dc = to.col - pos.col,
    dr = to.row - pos.row
  const dx = dc - dr,
    dy = dc + dr
  const limit = SPEED_GRID[speed]
  const facing = facingToward(pos, to)
  if (Math.max(Math.abs(dx), Math.abs(dy)) <= limit) return { pos: { ...to }, facing, done: true }
  const x = Math.max(-limit, Math.min(dx, limit))
  const y = Math.max(-limit, Math.min(dy, limit))
  return {
    pos: { ...pos, col: pos.col + (x + y) / 2, row: pos.row + (y - x) / 2 },
    facing,
    done: false,
  }
}

/** A patrol on a single diamond axis finishes on the last whole stride.
 * PAL's two-axis shortcut can teleport on skew lines, so non-axis
 * entity walks retain their constant projected speed. */
export function patrolTick(
  pos: GridPos,
  to: GridPos,
  speed: WalkSpeed,
): ReturnType<typeof walkTick> {
  const dc = Math.abs(to.col - pos.col)
  const dr = Math.abs(to.row - pos.row)
  if (speed === 'normal' && (dc === 0 || dr === 0) && dc + dr < 2 * SPEED_GRID.normal)
    return { pos: { ...to }, facing: facingToward(pos, to), done: true }
  return walkTick(pos, to, speed)
}
