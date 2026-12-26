import { fieldLeg } from './baihe-bridges-route.mjs'
import { readBaiheParent } from './baihe-parent.mjs'
import { POOL_END, readPoolStart } from './baihe-pool-route.mjs'
export const readRedKingStart = (engine, from) =>
  readBaiheParent(engine, from, {
    id: '050',
    entry: 'baihe-pool',
    end: POOL_END,
    read: readPoolStart,
    accepted: {
      game: '7986a57c6f848de0ffb0536b93fe231e709e327485cb468a84039f6d4d2a7b62',
      reforge: '6dacf7ce76a845a450b4de89e3ddd4694f64c4c85c93f7be33307e09f2792fe2',
    },
  })
export const RED_KING_END = { scene: 's059', position: [34, -18], facing: 'right' }
export const WAKE_RED_KING = fieldLeg(
  'wake-red-king',
  POOL_END.position,
  'L1',
  RED_KING_END.position,
  'dialogue',
)
export const RED_KING_STEP = fieldLeg('red-king-readback', RED_KING_END.position, 'R1', [35, -18])
// The two original long lines at 12369 and 12428 each require two pages.
// L12410 is a self-closing notice, never an extra confirmation.
export const RED_KING_BEATS = [
  49, 90, 146, 170, 212, 233, 395, 423, 479, 526, 558, 580, 631, 680, 728, 750, 790,
]
