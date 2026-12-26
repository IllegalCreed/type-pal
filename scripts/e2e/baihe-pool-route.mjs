import { BRIDGES_END, fieldLeg, readBaiheParent, readBridgesStart } from './baihe-bridges-route.mjs'
export const readPoolStart = (engine, from) =>
  readBaiheParent(engine, from, '049', 'baihe-bridges', BRIDGES_END, readBridgesStart)
export const POOL_END = { scene: 's059', position: [35, -18], facing: 'left' }
export const POOL_ROUTE = [
  fieldLeg(
    'reach-red-king',
    BRIDGES_END.position,
    'U2 L11 D11 L9 U20 R4 U3 R6 D6 R7 U2 R2 U12 L11 D3 L18 D25 L10 U7 L11 U2 L1 U11 R3 U1 R6 U7 L1 U5 R5 U8 R6 D2 R10 U4 R3 U8 R7 U9 L8 D3 L12 D7 L13 U9 L17 D5 L9 D15 R9 D13 L9 U8 L5 U7 L8 U9 R5 D4 R4 U16 R8 U10 L10',
    POOL_END.position,
  ),
]
export const POOL_STEP = fieldLeg('pool-readback', POOL_END.position, 'R1', [36, -18])
export const POOL_BATTLES = {
  field: 53,
  gameParty: [0, 1, 2],
  roles: ['li-xiaoyao', 'zhao-linger', 'lin-yueru'],
  encounters: [
    [59, 1057, 41645, 90, [[439, 400]], 30, 20],
    // Two independent event objects on one tile, each with its own reward.
    [59, 1063, 41637, 86, [[427, 450]], 30, 16],
    [59, 1068, 41637, 86, [[427, 450]], 30, 16],
  ],
}
