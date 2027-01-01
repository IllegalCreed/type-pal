import assert from 'node:assert/strict'
import { playCapital } from './capital-quay.mjs'
import { hillside } from './miao-cavern.mjs'
import { forestFights } from './miao-fights.mjs'
import { lockboxes, runLockboxes } from './miao-lockboxes.mjs'
import { march, runMarch } from './miao-march.mjs'
import { jewel, useJewel } from './miao-peach-jewel.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

export const footRange = [186, 3130, 3149, 150]
const mist = [178, 2947, 2948, 16]
export const woods = [180, 2959, 2976, 157]
export const thicket = [189, 3160, 3194, 200]
export const village = [175, 2887, 2914, 158]
export const farm = [190, 3195, 3216, 159]
export const cliffs = [181, 2977, 2982, 160]
const entry = 'miao-peach-road'
export function road(parent, entry, fragment, name, track, ranges, legs, end, step, visits = []) {
  return {
    ...branch(parent, {
      fragment,
      name: `miao-${name}`,
      endEvent: `after-${name}`,
      track,
      ranges,
      legs,
      end,
      step,
      visits,
    }),
    entry,
    pages: visits.reduce((n, v) => n + v.pages, 0),
  }
}
export function trail(parent, entry, fragment, name, range, track, moves, at, facing, step) {
  return march(
    parent,
    entry,
    fragment,
    name,
    range,
    track,
    forestFights(range[0], [0, 4]),
    [[null, moves, at]],
    facing,
    step,
  )
}
export function treasure(parent, entry, fragment, range, track, boxes, read) {
  return lockboxes(parent, entry, fragment, range, boxes, read, { track, roles: [0, 4] })
}
const underMist = point('s178', 158, 54, 'left')
export const fog = road(
  hillside,
  entry,
  '194',
  'mist',
  70,
  [footRange, mist],
  [['peach-woods', 'R5 U13 R7 U4 R10 U4 R12 U11 L17 U17 L7', [158, 54], 3133, 's178']],
  underMist,
  ['L1', [157, 54], 'left'],
)
const forced = point('s178', 155, 54, 'left')
const warning = road(
  fog,
  entry,
  '194-warning',
  'fog-warning',
  70,
  [mist, footRange],
  [
    ['wall-of-mist', 'L4', [154, 54], 2948, 's178', 'dialogue', forced],
    ['back-to-the-hill', 'R6', [108, 32], 2947, 's186'],
    ['reenter-mist', 'L3', [158, 54], 3133, 's178'],
  ],
  underMist,
  ['L1', [157, 54], 'left'],
  [
    {
      leg: 0,
      scene: 's178',
      owner: 2948,
      touch: true,
      id: 'mist-warning',
      pages: 1,
      after: forced,
    },
  ],
)
const visible = point('s180', 158, 54, 'left')
export const wind = jewel(
  fog,
  entry,
  '195',
  'wind-jewel',
  70,
  [mist, woods],
  visible,
  ['U1', [158, 53], 'up'],
  '263',
  1,
)
const reentry = road(
  wind,
  entry,
  '195-return',
  'clear-path',
  35,
  [woods, footRange],
  [
    ['exit-woods', 'R3', [108, 32], 2959, 's186'],
    ['return-after-wind', 'L3', [158, 54], 3133, 's180'],
  ],
  visible,
  ['U1', [158, 53], 'up'],
)
export const lowerWoods = trail(
  wind,
  entry,
  '196',
  'peach-ridge',
  woods,
  35,
  'U2 L16 U7 L8 D7 L16 U4 L5 U2 L17',
  [96, 46],
  'left',
  ['R1', [97, 46], 'right'],
)
const upperWoods = trail(
  lowerWoods,
  entry,
  '197',
  'peach-stream',
  woods,
  35,
  'U14 R5 U24 R6 U12 L12 U12 L1 U2',
  [94, -18],
  'up',
  ['D1', [94, -17], 'down'],
)
const thicketGate = road(
  upperWoods,
  entry,
  '198',
  'thicket',
  35,
  [woods, thicket],
  [['into-thicket', 'U1', [139, 101], 2970, 's189']],
  point('s189', 139, 101, 'up'),
  ['L1', [138, 101], 'left'],
)
const southeast = trail(
  thicketGate,
  entry,
  '199',
  'thicket-east',
  thicket,
  35,
  'L8 U13 R3 U6 L9 U7 L3 U11 R12 U2 R10 U12 L13 D6 L6 U16',
  [125, 40],
  'up',
  ['D1', [125, 41], 'down'],
)
const center = trail(
  southeast,
  entry,
  '200',
  'thicket-middle',
  thicket,
  35,
  // Enter the upper passing space before the bottleneck. Both outcomes
  // of any tied direction now agree on the first contact for that clock.
  'R3 U6 R4 U10 L17 U1 L1 D1 L5 D14 L4',
  [105, 38],
  'left',
  ['R1', [106, 38], 'right'],
)
const northwest = trail(
  center,
  entry,
  '201',
  'thicket-west',
  thicket,
  35,
  'D17 L4 D15 L8 U8 L2 U1 L2 U12 L10 U9 L4 U15 R1 U7 L1 U9 R2 U9 L10 U19',
  [67, -19],
  'up',
  ['D1', [67, -18], 'down'],
)
const grub = treasure(
  northwest,
  entry,
  '202',
  thicket,
  35,
  [[3193, 37671, 152, 'L1 U9 R6 D7 R11 D10 R9 U4 L1 D3 L2 U3', 89, -15]],
  'D',
)
const thicketExit = trail(
  grub,
  entry,
  '203',
  'thicket-exit',
  thicket,
  35,
  'R5 D14 L2 D6 R9 U17',
  [101, -12],
  'up',
  ['D1', [101, -11], 'down'],
)
const orchard = road(
  thicketExit,
  entry,
  '204',
  'orchard',
  35,
  [thicket, woods],
  [['back-to-the-woods', 'U1', [87, 73], 3161, 's180']],
  point('s180', 87, 73, 'up'),
  ['U1', [87, 72], 'up'],
)
const edge = trail(
  orchard,
  entry,
  '205',
  'peach-gate',
  woods,
  35,
  'L2 U16 L2 U8 L1 U21 R5 U17 L11 U4 L13 U2 L3 U1',
  [60, 4],
  'up',
  ['D1', [60, 5], 'down'],
)
export const arrive = road(
  edge,
  entry,
  '206',
  'living-village',
  35,
  [woods, village],
  [['enter-village', 'U1', [148, 59], 2960, 's175']],
  point('s175', 148, 59, 'up'),
  ['L1', [147, 59], 'left'],
)
const revisit = road(
  arrive,
  entry,
  '206-return',
  'village-return',
  56,
  [village, woods],
  [
    ['exit-village', 'R3', [62, 3], 2892, 's180'],
    ['reenter-village', 'L2', [148, 59], 2960, 's175'],
  ],
  point('s175', 148, 59, 'left'),
  ['L1', [147, 59], 'left'],
)
const sideBoxes = [
  treasure(
    lowerWoods,
    entry,
    '196-orchard',
    woods,
    35,
    [
      // Approach on column 97. All six phases of e2964's two-move,
      // four-rest patrol reach us on step 20 without an axis tie.
      [2972, 38154, 102, 'L2 D12 R1 D1 R2 D7', 97, 66],
      [2973, 37947, 148, 'D9 R4 D4 R1 D7 R9 D4 R9', 120, 90, undefined, 9],
    ],
    'L',
  ),
  treasure(
    lowerWoods,
    entry,
    '196-fruit',
    woods,
    35,
    [
      [2974, 38098, 104, 'U14 R5 U12 R15 U5', 116, 15],
      [2975, 38098, 104, 'D5 L14 U13 R5 U11 L12 U3', 95, -7],
    ],
    'D',
  ),
  treasure(
    thicketGate,
    entry,
    '198-ice',
    thicket,
    35,
    [[3187, 37995, 142, 'L8 U13 R4 U5 R7 D6 R5 U9 L1', 146, 80]],
    'R',
  ),
  treasure(
    center,
    entry,
    '200-bees',
    thicket,
    35,
    [
      [3188, 37665, 151, 'D17 L4 D22 L1', 100, 77],
      [3190, 38001, 143, 'U16 L1 U7 L2 U11 L8 U3', 89, 40],
    ],
    'D',
  ),
  treasure(
    center,
    entry,
    '200-lamp',
    thicket,
    35,
    [
      [3191, 37575, 96, 'L2 U5 L20 U1 L3 D1 L1', 79, 33],
      [3192, 38007, 146, 'R20 U2 R11 U12 L6 D2 L1 D6 L6 U12 L11', 86, 15],
    ],
    'R',
  ),
  treasure(
    northwest,
    entry,
    '201-needle',
    thicket,
    35,
    // e3182 guards the same tile. Enter its radius before the last
    // hold so native victory settles before the search at [37,5].
    [[3194, 38055, 255, 'D20 L6 D9 L9 D5 L15 U9 R1 U1 L1', 37, 5]],
    'D',
  ),
  treasure(
    orchard,
    entry,
    '204-stone',
    woods,
    35,
    [[2976, 37629, 113, 'L2 U16 L2 U8 L7 U11 R1 U5 L2 U2', 75, 31]],
    'D',
  ),
]
export function driver(spec) {
  return [
    spec,
    spec.jewel ? useJewel : spec.rows ? runLockboxes : spec.fights ? runMarch : playCapital,
  ]
}
export const peachRoad = [
  fog,
  wind,
  lowerWoods,
  upperWoods,
  thicketGate,
  southeast,
  center,
  northwest,
  grub,
  thicketExit,
  orchard,
  edge,
  arrive,
].map(driver)
const returnEast = road(
  thicketGate,
  entry,
  '198-return',
  'thicket-return',
  35,
  [thicket, woods],
  [
    ['east-bank', 'D2', [94, -16], 3160, 's180'],
    ['back-to-thicket', 'U3', [139, 101], 2970, 's189'],
  ],
  point('s189', 139, 101, 'up'),
  ['L1', [138, 101], 'left'],
)
const returnWest = road(
  orchard,
  entry,
  '204-return',
  'orchard-return',
  35,
  [woods, thicket],
  [
    ['north-bank', 'D2', [100, -11], 2971, 's189'],
    ['back-to-orchard', 'U2', [87, 73], 3161, 's180'],
  ],
  point('s180', 87, 73, 'up'),
  ['U1', [87, 72], 'up'],
)
export const roadRoutes = [
  ...peachRoad,
  ...[warning, reentry, revisit, returnEast, returnWest, ...sideBoxes].map(driver),
]
if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  const [spec, run] = roadRoutes.find(([s]) => s.fragment === id) ?? []
  assert(spec)
  await run(spec, args)
}
