import { TEMPLE_RETURN_CHECKPOINT, TEMPLE_RETURN_FRESH } from './temple-return-route.mjs'

export const INN_RESCUE_SCENES = ['s004', 's003', 's001']
export const INN_RESCUE_START = TEMPLE_RETURN_CHECKPOINT
export const INN_RESCUE_END = { scene: 's001', position: [57, -24], facing: 'right' }
export const INN_RESCUE_GUARD = { scene: 's003', position: [141, 45], facing: 'right' }

const keys = { L: 'ArrowLeft', U: 'ArrowUp', D: 'ArrowDown', R: 'ArrowRight' }

function leg(id, scene, start, holds, to, position, mode = 'ready') {
  return {
    id,
    scene,
    start,
    holds: holds.split(' ').map((hold) => [keys[hold[0]], Number(hold.slice(1))]),
    completion: { scene: to, position, mode },
  }
}

export const INN_RESCUE_ROUTES = {
  stairs: [
    TEMPLE_RETURN_FRESH,
    leg('take-public-stairs', 's003', [137, 71], 'U1 L1 U7 L4 U11 L2', 's003', [121, 49]),
    leg('approach-guard', 's003', [121, 49], 'U4 R19', 's003', [140, 45], 'dialogue'),
    leg('test-bedroom-access', 's003', [140, 45], 'R1', 's003', INN_RESCUE_GUARD.position),
  ],
  story: [
    TEMPLE_RETURN_FRESH,
    leg('enter-woodshed', 's003', [137, 71], 'U1 R1 U19 R3 U1', 's001', [66, 32]),
    leg('reach-secret-ladder', 's001', [66, 32], 'U12 L1', 's001', [59, 18]),
    leg('approach-sack', 's001', [60, -24], 'L3', 's001', [57, -24]),
  ],
}

export const INN_RESCUE_FRESH = leg(
  'bedroom-control',
  's001',
  INN_RESCUE_END.position,
  'R1',
  's001',
  [58, -24],
)
