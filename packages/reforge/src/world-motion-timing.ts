import type { AutomaticWaitKind } from './scene-runtime-state.js'

/** Exploration advances at most one world step per rendered frame. */
export const WORLD_STEP_MS = 100

/** Durations used both when scheduling a chase delay and when restoring that exact wait. */
export function chaseWaitMs(
  kind: Exclude<AutomaticWaitKind, 'command'>,
  speed = 4,
  worldStep?: true,
): number {
  switch (kind) {
    case 'chase-pacing':
      return worldStep ? WORLD_STEP_MS : Math.max(80, 480 / Math.max(1, speed))
    case 'chase-range':
      return worldStep ? WORLD_STEP_MS : 240
    case 'chase-terminal':
      return 320
    case 'chase-hidden':
      return 200
  }
}
