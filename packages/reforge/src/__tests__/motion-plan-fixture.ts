import type { GridPos } from '@type-pal/content'
import type {
  MotionActor,
  MotionIntent,
  MotionPlan,
  MotionSnapshotActor,
} from '../entity-motion.js'
import { motionActorKey } from '../entity-motion.js'

export const foot = [{ dcol: 0, drow: 0 }] as const
export const open = () => false

export function pos(col: number, row = 0, height = 0): GridPos {
  return { col, row, height }
}

export function entity(id: string): MotionActor {
  return { kind: 'entity', id }
}

export function party(
  at: GridPos,
  facing: MotionSnapshotActor['facing'] = 'down',
): MotionSnapshotActor {
  return {
    actor: { kind: 'party' },
    pos: at,
    facing,
    footprints: foot,
    hasBody: true,
    yieldable: false,
  }
}

export function partyIntent(
  from: GridPos,
  desired: GridPos,
  options: Partial<MotionIntent> = {},
): MotionIntent {
  return {
    actor: { kind: 'party' },
    source: 'player',
    collision: 'dynamic',
    from,
    desired,
    desiredFacing: 'right',
    floating: false,
    epoch: 1,
    quantum: 1,
    allowSidestep: true,
    ...options,
  }
}

export function body(
  id: string,
  at: GridPos,
  options: Partial<Pick<MotionSnapshotActor, 'hasBody' | 'yieldable' | 'footprints'>> = {},
): MotionSnapshotActor {
  return {
    actor: entity(id),
    pos: at,
    facing: 'down',
    footprints: options.footprints ?? foot,
    hasBody: options.hasBody ?? true,
    yieldable: options.yieldable ?? true,
  }
}

export function intent(
  id: string,
  from: GridPos,
  desired: GridPos,
  options: Partial<MotionIntent> = {},
): MotionIntent {
  return {
    actor: entity(id),
    source: 'auto',
    collision: 'dynamic',
    from,
    desired,
    desiredFacing:
      desired.col > from.col
        ? 'right'
        : desired.col < from.col
          ? 'left'
          : desired.row > from.row
            ? 'down'
            : 'up',
    floating: false,
    epoch: 1,
    quantum: Math.max(Math.abs(desired.col - from.col), Math.abs(desired.row - from.row)),
    allowSidestep: false,
    ...options,
  }
}

export function outcomeKinds(plan: MotionPlan): Record<string, string> {
  return Object.fromEntries(
    plan.outcomes.map((outcome) => [motionActorKey(outcome.actor), outcome.kind]),
  )
}
