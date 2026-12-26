import assert from 'node:assert/strict'
import { BAIHE_END } from './baihe-arrival-route.mjs'
import { INGREDIENTS_END } from './baihe-ingredients-route.mjs'
import { readPrescriptionStart } from './baihe-prescription-route.mjs'
import { readRecoveryStart } from './baihe-recovery-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'

const keys = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' }
const leg = (id, scene, start, seq, target, position) => ({
  id,
  scene,
  start,
  holds: seq.split(' ').map((k) => [keys[k[0]], Number(k.slice(1))]),
  completion: { scene: target, position, mode: 'ready' },
})
const enter = leg(
  'enter-rice-shop',
  's049',
  BAIHE_END.position,
  'U9 L28 U46 L10 U4 L1 U1',
  's050',
  [83, 32],
)
const merchant = leg('find-luo', 's050', [83, 32], 'L6 U6 L1', 's050', [76, 26])
const manager = leg('find-manager', 's050', [76, 26], 'R2 U2 L2', 's050', [76, 24])
const walkAway = leg('leave-abao', 's052', INGREDIENTS_END.position, 'U2', 's052', [83, 27])
const arms = { scene: 's050', position: [76, 26], facing: 'left' }
const sale = { scene: 's050', position: [76, 24], facing: 'left' }
const specs = {
  herbs: {
    fragment: '040-herbs',
    readStart: readRecoveryStart,
    start: INGREDIENTS_END,
    ranges: [[52, 884, 902]],
    maps: { s052: 'map-047' },
    contacts: [['s052', 897]],
    shop: 8,
    target: '131',
    visits: [
      {
        id: 'remedy',
        at: INGREDIENTS_END,
        owner: 897,
        pages: 2,
        first: 10309,
        last: 10322,
        mode: 'buy',
        select: '131',
      },
      {
        id: 'remedy-again',
        at: INGREDIENTS_END,
        owner: 897,
        pages: 1,
        first: 10316,
        last: 10322,
        mode: 'buy',
      },
    ],
    walks: [walkAway],
    end: { scene: 's052', position: [83, 27], facing: 'up' },
    freshStep: leg('herb-return', 's052', [83, 27], 'D1', 's052', [83, 28]),
    freshFacing: 'down',
  },
  arms: {
    fragment: '038-arms',
    readStart: readPrescriptionStart,
    start: BAIHE_END,
    ranges: [
      [49, 800, 842],
      [50, 843, 869],
    ],
    maps: { s049: 'map-046', s050: 'map-058' },
    contacts: [
      ['s049', 829],
      ['s050', 844, 848],
    ],
    shop: 9,
    target: '63',
    visits: [
      {
        id: 'luo',
        at: arms,
        owner: 844,
        pages: 9,
        first: 10956,
        last: 11001,
        mode: 'buy',
        select: '63',
      },
      { id: 'luo-again', at: arms, owner: 844, pages: 2, first: 10991, last: 11001, mode: 'buy' },
      {
        id: 'manager',
        at: sale,
        owner: 848,
        pages: 1,
        first: 11006,
        last: 11011,
        mode: 'sell',
        select: '61',
      },
    ],
    walks: [enter, merchant, manager],
    end: sale,
    freshStep: leg('counter-return', 's050', [76, 24], 'R1', 's050', [77, 24]),
    freshFacing: 'right',
  },
}
export const serviceSources = [
  'data/extracted/data/stores.json',
  'data/extracted/data/items.json',
  'projects/pal/content/shops.json',
  'projects/pal/content/actors.json',
  'data/extracted/data/level-up-exp.json',
  'data/extracted/data/level-up-magic.json',
  'data/extracted/data/enemy-pos.json',
]
export function serviceSpec(service) {
  assert(Object.hasOwn(specs, service), 'choose herbs or arms')
  const spec = specs[service]
  return {
    ...spec,
    name: 'baihe-services',
    entry: 'baihe-services',
    startEvent: `${service}-start`,
    endEvent: `${service}-control`,
    traceConfig: 'scripts/e2e/baihe-services.config.mts',
    verifyStart: (engine, trace, bytes) => verifyTempleRestore(engine, trace, JSON.parse(bytes)),
  }
}
