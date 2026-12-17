export const TEMPLE_SCENES = ['s006', 's007', 's011']
export const TEMPLE_MAPS = [4, 5, 19]
export const TEMPLE_START = { scene: 's006', position: [175, 63], facing: 'left' }
export const TEMPLE_END = { scene: 's011', position: [46, 3], facing: 'up' }
// A continuous visit inherits the previous slice’s chase clock.
export const HILLSIDE_LEAD_BEATS = 4
// A fresh load can already have five chase updates by the time the fade and
// recorder are ready. Leave two more updates to arm the real direction key.
export const RESTORED_HILLSIDE_LEAD_BEATS = 7

const keys = { L: 'ArrowLeft', U: 'ArrowUp', D: 'ArrowDown', R: 'ArrowRight' }

function leg(id, scene, start, holds, to, position) {
  return {
    id,
    scene,
    start,
    holds: holds.split(' ').map((hold) => [keys[hold[0]], Number(hold.slice(1))]),
    completion: { scene: to, position, mode: 'ready' },
  }
}

export const TEMPLE_ROUTE = [
  leg(
    'hillside-to-temple-grounds',
    's006',
    TEMPLE_START.position,
    'L39 U10 L9 U18 L38 U6 L6 U3 L2 U1 L1 U11 L20 U2 L2 U3 L4 U9 L28 D9 L3 U2 L6',
    's007',
    [103, 14],
  ),
  leg('enter-temple', 's007', [103, 14], 'L26 U4', 's011', [46, 17]),
  leg('stop-before-jiu-jianxian', 's011', [46, 17], 'U4 R1 U3 L1 U7', 's011', TEMPLE_END.position),
]

export const TEMPLE_FRESH = leg(
  'step-back-in-the-temple',
  's011',
  TEMPLE_END.position,
  'D1',
  's011',
  [46, 4],
)
