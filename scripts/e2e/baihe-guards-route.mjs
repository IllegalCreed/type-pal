import { PASSAGE, readPassageStart } from './baihe-passage-route.mjs'
import { ABBOT_END } from './jade-abbot-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'

const keys = { L: 'ArrowLeft', U: 'ArrowUp', R: 'ArrowRight', D: 'ArrowDown' }
function leg(id, scene, start, route, dest, position, mode = 'ready') {
  return {
    id,
    scene,
    start,
    holds: route.split(' ').map((s) => [keys[s[0]], Number(s.slice(1))]),
    completion: { scene: dest, position, mode },
  }
}
const path = [
  PASSAGE[0],
  leg(
    'southwest-fork',
    's054',
    [47, 21],
    'R21 D15 R7 U7 R24 D11 R19 D6 L5 D17 L6 D19 R1 D1 R17 D7 L18 U5 L3 U14 L3 U6 L13 D9',
    's055',
    [147, 39],
  ),
  leg(
    'approach-e935',
    's055',
    [147, 39],
    'D14 L8 U4 L2 U18 L34 U1 L15 D15 R3 D25 R22 D15 L8',
    's055',
    [105, 85],
    'dialogue',
  ),
  leg('face-e935', 's055', [105, 85], 'D1 L1', 's055', [104, 86]),
  leg('face-e934', 's055', [104, 86], 'D1', 's055', [104, 87]),
]
const fresh = leg('leave-guards', 's055', [104, 87], 'U1', 's055', [104, 86])
export const guards = {
  name: 'baihe-guards',
  entry: 'baihe-guards',
  fragment: '044-guards',
  start: ABBOT_END,
  end: { scene: 's055', position: [104, 87], facing: 'down' },
  freshFacing: 'up',
  freshStep: fresh,
  walks: path,
  startEvent: 'vanished-temple-control',
  endEvent: 'after-second-guard',
  maps: { s057: 'map-125', s054: 'map-059', s055: 'map-060' },
  traceConfig: 'scripts/e2e/baihe-side.config.mts',
  readStart: readPassageStart,
  verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
}
