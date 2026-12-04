import { INN_RESCUE_END } from './inn-rescue-route.mjs'

export const ISLAND_RETURN_SCENES = [
  's001',
  's003',
  's004',
  's005',
  's014',
  's015',
  's018',
  's016',
  's019',
]
export const ISLAND_RETURN_START = INN_RESCUE_END
export const ISLAND_RETURN_END = { scene: 's019', position: [71, 7], facing: 'up' }

const arrows = { L: 'ArrowLeft', U: 'ArrowUp', D: 'ArrowDown', R: 'ArrowRight' }

function leg(id, scene, start, holds, to, position, mode = 'ready') {
  return {
    id,
    scene,
    start,
    holds: holds.split(' ').map((hold) => [arrows[hold[0]], Number(hold.slice(1))]),
    completion: { scene: to, position, mode },
  }
}

export const ISLAND_RETURN_LEGS = [
  leg('leave-bedroom', 's001', [57, -24], 'R1 D9 R2 D2', 's003', [143, 45]),
  leg('descend-public-stairs', 's003', [143, 45], 'L22 D4 R1', 's003', [131, 52]),
  leg('aunt-after-rescue', 's003', [131, 52], 'D15 R4', 's003', [135, 67], 'dialogue'),
  leg('leave-inn', 's003', [135, 67], 'D4 R2 D3', 's004', [95, 17]),
  leg('meet-wang-xiaohu', 's004', [95, 17], 'R5 D21 R1 D3 R11', 's004', [112, 41], 'dialogue'),
  leg('walk-to-pier', 's004', [112, 41], 'R27 U12', 's005', [111, 95]),
  leg('approach-zhang', 's005', [111, 95], 'R2 U2 R3 U43 R5', 's005', [121, 50]),
  leg('board-for-second-voyage', 's005', [121, 50], 'R3', 's014', [74, 27]),
  leg('leave-island-dock', 's014', [74, 27], 'U44', 's015', [117, 91]),
  leg('cross-island-entrance', 's015', [117, 91], 'U88', 's018', [90, 54]),
  leg('walk-open-maze', 's018', [90, 54], 'U14 L1 U5 R1 U7 L1 U55', 's016', [61, 42]),
  leg(
    'cross-peach-grove',
    's016',
    [61, 42],
    'U8 R12 U14 R13 D5 R18 U1 R1 U2 R2 U1 R16 U13',
    's019',
    [77, 59],
  ),
  leg('stop-at-palace-gate', 's019', [77, 59], 'L1 U34 L5 U18', 's019', ISLAND_RETURN_END.position),
]

export const ISLAND_RETURN_FRESH = leg(
  'palace-gate-control',
  's019',
  ISLAND_RETURN_END.position,
  'D1',
  's019',
  [71, 8],
)
