import { fieldLeg } from './baihe-bridges-route.mjs'
import { readBaiheParent } from './baihe-parent.mjs'
import { RED_KING_END, readRedKingStart } from './baihe-red-king-route.mjs'

export const readReturnStart = (engine, from) =>
  readBaiheParent(engine, from, {
    id: '051',
    entry: 'baihe-red-king',
    end: RED_KING_END,
    read: readRedKingStart,
    accepted: {
      game: '3a0185d65265fd5c9241e4e7f5479fb75f21c569fa3b8884cefd36c5a0ef8ff6',
      reforge: '9f759019c158481035ea8473c11afce9ca916e25baaf664b6c5c52cc1c8d8fb9',
    },
  })
export const RETURN_SCENES = ['s059', 's064', 's061', 's054', 's049']
export const RETURN_END = { scene: 's049', position: [69, 9], facing: 'right' }
// s061 has no onTeleport. The village exit is e1174. Its trigger radius reaches
// [126,46] one tile before the object itself, and L11843 loads the crossroads.
export const RETURN_PATH = fieldLeg(
  'leave-blackwater',
  [35, 23],
  'R19 D3 R72 D20',
  [63, -23],
  'ready',
  's061',
  's054',
)
export const RETURN_STEP = fieldLeg(
  'village-readback',
  RETURN_END.position,
  'R1',
  [70, 9],
  'ready',
  's049',
)
export const ORB_USES = [
  {
    id: 'leave-the-pool',
    origin: RED_KING_END,
    destination: { scene: 's064', position: [34, -4], facing: 'right' },
  },
  {
    id: 'leave-the-cemetery',
    origin: { scene: 's064', position: [34, -4], facing: 'right' },
    destination: { scene: 's061', position: [35, 23], facing: 'right' },
  },
  {
    id: 'return-to-baihe',
    origin: { scene: 's054', position: [63, -23], facing: 'down' },
    destination: RETURN_END,
  },
]
export const EARTH_ORB = '267'
