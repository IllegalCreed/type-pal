import type { Facing } from './game-state.js'

/** SDLPal indexes sprite directions from south through west, north and east. */
export const FACING_TO_DIRECTION: Readonly<Record<Facing, number>> = {
  down: 0,
  left: 1,
  up: 2,
  right: 3,
}

// PAL_UpdatePartyGestures gives all party members the leader's phase.
// Extra followers (0x98) use the opposite foot and always have three frames.
const THREE_FRAME_STEPS = [0, 1, 0, 2]

export function partyFrameIndex(
  direction: number,
  walkFrames: number,
  walking: boolean,
  stepFrame: number,
): number {
  if (!walking) return direction * walkFrames
  if (walkFrames === 4) return direction * 4 + stepFrame
  return direction * 3 + (THREE_FRAME_STEPS[stepFrame] ?? 0)
}
