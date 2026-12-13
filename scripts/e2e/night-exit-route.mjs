export const NIGHT_SCENES = ['s001', 's003', 's004', 's006']
export const NIGHT_START = { scene: 's001', position: [58, -24] }
export const NIGHT_END = { scene: 's006', position: [175, 63] }

const leg = (id, scene, start, holds, to, position, mode = 'ready') => ({
  id,
  scene,
  start,
  holds,
  completion: { scene: to, position, mode },
})

const stairsRoute = [
  leg(
    'bedroom-door',
    's001',
    [58, -24],
    [
      ['ArrowDown', 9],
      ['ArrowRight', 2],
      ['ArrowDown', 2],
    ],
    's003',
    [143, 45],
  ),
  leg(
    'downstairs-to-aunt',
    's003',
    [143, 45],
    [
      ['ArrowLeft', 22],
      ['ArrowDown', 4],
      ['ArrowRight', 1],
    ],
    's003',
    [131, 52],
    'dialogue',
  ),
]

const mainRoute = [
  leg(
    'approach-secret-passage',
    's001',
    [58, -24],
    [
      ['ArrowDown', 1],
      ['ArrowRight', 2],
      ['ArrowUp', 1],
    ],
    's001',
    [60, -24],
  ),
  leg('descend-secret-passage', 's001', [60, -24], [['ArrowUp', 2]], 's001', [59, 18]),
  leg('lower-room-stair', 's001', [59, 18], [['ArrowRight', 1]], 's001', [66, 20]),
  leg('lower-room-door', 's001', [66, 20], [['ArrowDown', 13]], 's003', [141, 51]),
  leg(
    'meet-miao-leader',
    's003',
    [141, 51],
    [
      ['ArrowLeft', 1],
      ['ArrowDown', 18],
    ],
    's003',
    [140, 69],
    'dialogue',
  ),
  leg(
    'leave-inn',
    's003',
    [140, 69],
    [
      ['ArrowLeft', 4],
      ['ArrowDown', 5],
    ],
    's004',
    [95, 17],
  ),
  leg(
    'village-to-hillside',
    's004',
    [95, 17],
    [
      ['ArrowDown', 20],
      ['ArrowRight', 5],
      ['ArrowDown', 1],
      ['ArrowRight', 1],
      ['ArrowDown', 41],
      ['ArrowLeft', 11],
    ],
    's006',
    [175, 63],
  ),
]

const hillsideFreshWalk = leg(
  'hillside-control',
  's006',
  [175, 63],
  [['ArrowLeft', 1]],
  's006',
  [174, 63],
)

const upperFloor = { scene: 's003', position: [121, 49] }
export const NIGHT_CASES = {
  story: {
    route: mainRoute,
    stairApproach: 'lower-room-stair',
    end: NIGHT_END,
    fresh: hillsideFreshWalk,
    sceneVisits: NIGHT_SCENES,
    captureEnd: 'hillside-control',
  },
  stairs: {
    route: stairsRoute,
    stairApproach: 'downstairs-to-aunt',
    end: upperFloor,
    fresh: leg('upper-floor-control', 's003', [121, 49], [['ArrowUp', 1]], 's003', [121, 48]),
    sceneVisits: ['s001', 's003'],
    captureEnd: 'upstairs-control',
  },
}
