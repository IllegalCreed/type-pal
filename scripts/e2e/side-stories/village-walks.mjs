import { NIGHT_CASES } from '../night-exit-route.mjs'
import { storyLeg } from '../story-input-plans.mjs'
import { SUZHOU_ROUTE } from '../suzhou-arrival-route.mjs'

const keys = { L: 'ArrowLeft', R: 'ArrowRight', U: 'ArrowUp', D: 'ArrowDown' }

export function sideLeg(id, scene, start, holds, to, position, mode = 'ready') {
  return {
    id,
    scene,
    start,
    holds: holds.map(([direction, steps]) => [keys[direction], steps]),
    completion: { scene: to, position, mode },
  }
}

export function local(id, scene, start, holds, position) {
  return sideLeg(id, scene, start, holds, scene, position)
}

const dingEntry = sideLeg(
  'enter-ding-house',
  's004',
  [95, 17],
  [
    ['D', 20],
    ['R', 16],
    ['D', 15],
    ['R', 24],
    ['D', 1],
    ['R', 9],
    ['D', 4],
    ['R', 6],
    ['U', 1],
  ],
  's008',
  [52, 11],
)
const reachXianglan = local(
  'reach-ding-xianglan',
  's008',
  [52, 11],
  [
    ['R', 1],
    ['U', 19],
    ['R', 4],
    ['U', 6],
    ['R', 3],
    ['U', 1],
  ],
  [60, -15],
)
const dingExitApproach = local(
  'reach-ding-house-exit',
  's008',
  [60, -15],
  [
    ['D', 1],
    ['L', 5],
    ['D', 24],
    ['L', 2],
    ['D', 1],
  ],
  [53, 11],
)
const leaveDing = sideLeg('leave-ding-house', 's008', [53, 11], [['D', 1]], 's004', [151, 58])

// Named legs are listed in travel order. Playback interleaves dialogue and
// facing with these walks. Comparison reads the order without running the scene.
export const morningErrand = {
  kitchen: storyLeg('005', 'kitchen-entry'),
  aunt: storyLeg('005', 'aunt'),
  kitchenExit: storyLeg('005', 'kitchen-exit'),
  innExit: storyLeg('005', 'inn-exit'),
}

const dock = storyLeg('005', 'dock-entry')
export const nightDeparture = NIGHT_CASES.story.route.slice(0, 6)
const village = SUZHOU_ROUTE.village
const approach = [136, 73]

export const boots = {
  ...morningErrand,
  firstMeeting: local(
    'first-meeting-with-xiulan',
    's004',
    [95, 17],
    [
      ['D', 18],
      ['R', 12],
      ['D', 1],
    ],
    [107, 36],
  ),
  road: local(
    'follow-village-road-to-xianglan',
    's004',
    [107, 36],
    [
      ['D', 16],
      ['R', 13],
      ['D', 1],
      ['R', 17],
      ['D', 3],
    ],
    [137, 56],
  ),
  waitingPoint: local(
    'wait-outside-xianglan-touch-range',
    's004',
    [137, 56],
    [
      ['D', 3],
      ['R', 2],
    ],
    [139, 59],
  ),
  invitation: sideLeg(
    'approach-xianglan-as-she-pauses',
    's004',
    [139, 59],
    [['R', 1]],
    's004',
    [140, 59],
    'dialogue',
  ),
  receiveBoots: local(
    'meet-xiulan-on-her-way-home',
    's004',
    [140, 59],
    [
      ['U', 15],
      ['L', 3],
    ],
    [137, 44],
  ),
}

export const reminder = {
  lane: local(
    'return-to-xianglan-village-lane',
    's004',
    [137, 44],
    [
      ['R', 7],
      ['D', 13],
      ['R', 4],
      ['D', 3],
      ['R', 1],
    ],
    [149, 60],
  ),
}

export const fence = {
  lane: local(
    'follow-the-village-fence',
    's004',
    [140, 31],
    [
      ['D', 48],
      ['L', 37],
    ],
    [103, 79],
  ),
  openStep: local('last-open-step-left', 's004', [103, 79], [['L', 1]], [102, 79]),
}

export const blacksmith = {
  ...morningErrand,
  dock,
  lane: local(
    'walk-the-market-lane-to-the-smith',
    's005',
    [111, 95],
    [
      ['U', 37],
      ['L', 13],
    ],
    [98, 58],
  ),
  enter: sideLeg('enter-zeng-smithy', 's005', [98, 58], [['U', 1]], 's012', [59, 16]),
  counter: local(
    'approach-zeng',
    's012',
    [59, 16],
    [
      ['U', 5],
      ['R', 4],
      ['U', 1],
    ],
    [63, 10],
  ),
}

export const huangfu = {
  ...morningErrand,
  dock,
  enter: sideLeg(
    'enter-huangfu-house',
    's005',
    [111, 95],
    [
      ['R', 2],
      ['U', 2],
      ['R', 12],
      ['U', 7],
    ],
    's009',
    [94, 56],
  ),
  approach: local(
    'approach-huangfu',
    's009',
    [94, 56],
    [
      ['L', 12],
      ['U', 7],
    ],
    [82, 49],
  ),
}

export const medicine = {
  inn: storyLeg('006', 's004/e94'),
  stairs: storyLeg('006', 's003/e49'),
  aunt: storyLeg('006', 's002/e35'),
  exitRoom: sideLeg(
    'leave-aunt-for-the-pharmacy',
    's002',
    [88, 3],
    [
      ['D', 6],
      ['L', 1],
      ['D', 2],
    ],
    's003',
    [132, 51],
  ),
  miaoLeader: storyLeg('006', 'miao-leader-approach'),
  leaveInn: sideLeg(
    'leave-through-the-inn-front',
    's003',
    [134, 72],
    [
      ['R', 2],
      ['D', 2],
    ],
    's004',
    [95, 17],
  ),
  door: local(
    'reach-the-pharmacy-door',
    's004',
    [95, 17],
    [
      ['R', 15],
      ['D', 1],
      ['R', 9],
      ['D', 6],
      ['R', 13],
      ['D', 17],
      ['R', 6],
      ['D', 18],
      ['L', 1],
    ],
    [137, 59],
  ),
  enter: sideLeg('enter-pharmacy', 's004', [137, 59], [['L', 1]], 's010', [127, 65]),
  counter: local(
    'approach-doctor-hong',
    's010',
    [127, 65],
    [
      ['D', 1],
      ['L', 1],
      ['D', 1],
      ['L', 11],
      ['U', 1],
    ],
    [115, 66],
  ),
}

export const physician = {
  dingEntry,
  reachXianglan,
  dingExitApproach,
  leaveDing,
  pharmacy: local(
    'reach-the-closed-pharmacy',
    's004',
    [151, 58],
    [
      ['D', 2],
      ['L', 14],
    ],
    [137, 60],
  ),
  xiulan: local(
    'visit-xiulan-after-treatment',
    's008',
    [58, -16],
    [
      ['U', 1],
      ['L', 1],
    ],
    [57, -17],
  ),
}

export const nightMarket = {
  approach: local(
    'approach-the-market-at-night',
    's004',
    [95, 17],
    [
      ['R', 5],
      ['D', 21],
      ['R', 1],
      ['D', 3],
      ['R', 38],
      ['U', 11],
    ],
    [139, 30],
  ),
  enter: sideLeg(
    'step-into-the-market-closure',
    's004',
    [139, 30],
    [['U', 1]],
    's004',
    [139, 29],
    'dialogue',
  ),
}

export const carpenter = {
  market: sideLeg(
    'enter-the-daytime-market',
    's004',
    [95, 16],
    [
      ['D', 21],
      ['R', 5],
      ['D', 1],
      ['R', 1],
      ['D', 3],
      ['R', 10],
      ['U', 2],
      ['R', 6],
      ['D', 2],
      ['R', 22],
      ['U', 12],
    ],
    's005',
    [111, 95],
  ),
  door: local(
    'approach-the-carpenter-door',
    's005',
    [111, 95],
    [
      ['U', 20],
      ['L', 7],
      ['U', 2],
      ['L', 8],
      ['U', 1],
    ],
    [96, 72],
  ),
  enter: sideLeg('enter-the-woodshop', 's005', [96, 72], [['U', 1]], 's013', [76, 34]),
  counter: local('approach-lin-the-carpenter', 's013', [76, 34], [['U', 11]], [76, 23]),
}

export const farewell = {
  approachLinger: SUZHOU_ROUTE.approachLinger,
  leaveRoom: SUZHOU_ROUTE.leaveRoom,
  doorway: {
    ...village,
    id: 'approach-inn-door',
    holds: village.holds.slice(0, -2),
    completion: { scene: village.scene, position: approach, mode: 'ready' },
  },
  leaveInn: { ...village, start: approach, holds: village.holds.slice(-2) },
  xiaohu: local(
    'visit-wang-xiaohu',
    's004',
    [95, 19],
    [
      ['R', 7],
      ['U', 1],
    ],
    [102, 18],
  ),
  xiulan: local(
    'visit-ding-xiulan',
    's004',
    [102, 18],
    [
      ['R', 2],
      ['U', 3],
      ['L', 2],
    ],
    [102, 15],
  ),
  dingHouse: sideLeg(
    'visit-ding-house-before-sailing',
    's004',
    [102, 15],
    [
      ['R', 1],
      ['D', 1],
      ['R', 16],
      ['D', 8],
      ['R', 13],
      ['D', 17],
      ['R', 12],
      ['D', 16],
      ['R', 6],
      ['U', 1],
    ],
    's008',
    [52, 11],
  ),
  reachXianglan,
}
