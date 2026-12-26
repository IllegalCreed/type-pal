import { fieldLeg } from './baihe-bridges-route.mjs'
import { POOL_END } from './baihe-pool-route.mjs'
import { readRedKingStart } from './baihe-red-king-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'

// Share the same untouched predecessor as the boss route. The two detours
// lead the flying copies away from the switches before turning towards e1047.
export const SKULL_END = { scene: 's059', position: [58, -30], facing: 'up' }
export const SKULL_ROUTE = [
  fieldLeg(
    'lower-northern-bridges',
    POOL_END.position,
    'R10 D9 L1 U1 R1 U9 L3 D1 R3 D11 L8 D15 L5 U4 L4 D9 R9 D8 R7 D7 R6 U14 L9 U15 R13 U4 R13 D6 R6 U9 R2 U8 R6 D8 R3',
    [84, -8],
  ),
  fieldLeg(
    'lower-skull-bridges',
    [84, -8],
    'L3 U10 L4 U4 L4 U14 L10 D1 R2 U1 R1 D1 R1 U1 R1 D1 L6 U1 L3 U1 L8 D4',
    [51, -33],
  ),
  fieldLeg(
    'approach-skull',
    [51, -33],
    'U4 R1 U1 R7 D2 R8 D1 L2 U1 R8 D14 L7 D1 L8 U9',
    SKULL_END.position,
  ),
]
export const SKULL_STEP = fieldLeg('skull-readback', SKULL_END.position, 'D1', [58, -29])
export const skullOptions = {
  fragment: '050-skull',
  name: 'baihe-skull',
  start: POOL_END,
  startEvent: 'outside-red-king-control',
  endEvent: 'empty-skull-control',
  freshFacing: 'down',
  traceConfig: 'scripts/e2e/baihe-bridges.config.mts',
  readStart: readRedKingStart,
  verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
}
