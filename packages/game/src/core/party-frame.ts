export const FACING_TO_DIRECTION: Record<'down' | 'left' | 'up' | 'right', number> = {
  down: 0,
  left: 1,
  up: 2,
  right: 3,
}

export function partyFrameIndex(
  direction: number,
  walkFrames: number,
  walking: boolean,
  stepFrame: number,
): number {
  if (!walking) return direction * walkFrames
  if (walkFrames === 4) return direction * 4 + stepFrame
  const iStepFrameLeader = [0, 1, 0, 2][stepFrame] ?? 0
  return direction * 3 + iStepFrameLeader
}
