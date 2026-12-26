import { BAIHE_END } from './baihe-arrival-route.mjs'
import { readPrescriptionStart } from './baihe-prescription-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'

export const stop = { scene: 's049', position: [118, 66], facing: 'left' }
export const leg = {
  id: 'find-child',
  scene: 's049',
  start: BAIHE_END.position,
  holds: [
    ['ArrowUp', 18],
    ['ArrowLeft', 2],
  ],
  completion: { scene: 's049', position: stop.position, mode: 'ready' },
}
export const fresh = {
  id: 'step-on-original-tile',
  scene: 's049',
  start: stop.position,
  holds: [['ArrowLeft', 1]],
  completion: { scene: 's049', position: [117, 66], mode: 'ready' },
}
export const child = {
  name: 'baihe-child',
  entry: 'baihe-child',
  fragment: '038-child',
  start: BAIHE_END,
  end: stop,
  startEvent: 'village-bridge',
  endEvent: 'child-gone',
  freshStep: fresh,
  freshFacing: 'left',
  walks: [leg],
  maps: { s049: 'map-046' },
  traceConfig: 'scripts/e2e/baihe-side.config.mts',
  readStart: readPrescriptionStart,
  verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
}
