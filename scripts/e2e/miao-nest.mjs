import assert from 'node:assert/strict'
import { farSide, nestRange } from './miao-farside.mjs'
import { forestFights } from './miao-fights.mjs'
import { march, runMarch } from './miao-march.mjs'
import { directStoryCommand } from './story-journey.mjs'

const entry = 'miao-nest'
function cross(parent, id, name, legs, face, step) {
  const spec = march(
    parent,
    entry,
    id,
    name,
    nestRange,
    70,
    forestFights(185, [0]),
    legs,
    face,
    step,
  )
  for (const [i, [, , , , id]] of legs.entries()) if (id) spec.walks[i].landingContact = `e${id}`
  return spec
}
// A floating pursuer can cross the gap here. Let the same one reach
// the stationary party before the return path crosses its spawn.
export const mantle = cross(
  farSide,
  '177',
  'mantle',
  [
    [3044, 'L1 D2 L4', [108, 58], [93, 41]],
    [null, 'R2', [95, 41], null, 3128],
    [3046, 'U2 R3', [98, 39], [90, 31]],
    [3048, 'D3 L6', [84, 34], [84, 40]],
  ],
  'left',
  ['D1', [84, 41], 'down'],
)
export const hollowTrunk = cross(
  mantle,
  '178',
  'hollow-trunk',
  [
    [null, 'D1 L9', [75, 41], null, 3127],
    [3050, 'L8', [67, 41], [64, 35]],
    // The blocked cells at [34,-10] and [35,-10] separate e3122 from
    // the landing. Walk around the gap to meet it on the next leg.
    [3102, 'U16 L5 D3 L7 U9 R7', [59, 13], [36, -10]],
    [3105, 'D1 L4 U1 L4', [28, -10], [41, 1]],
  ],
  'right',
  ['D1', [41, 2], 'down'],
)
export const fork = cross(
  hollowTrunk,
  '179',
  'fork',
  [
    [3106, 'D1 R11 U9 R9 D11 L1 D5 R5 U5', [65, 4], [70, 5]],
    [3097, 'R8 U8', [78, -3], [86, 13]],
    [3056, 'D6 L4', [82, 19], [98, 33]],
  ],
  'right',
  ['U1', [98, 32], 'up'],
)
export const ridge = cross(
  fork,
  '180',
  'ridge',
  [
    [3059, 'U6 R1', [99, 27], [94, 9]],
    [3060, 'R6', [100, 9], [80, -12]],
    [3062, 'D6 L3', [77, -6], [70, -15]],
    [3064, 'R6', [76, -15], [75, -23]],
  ],
  'right',
  ['R1', [76, -23], 'right'],
)
export const upper = cross(
  ridge,
  '181',
  'upper',
  [
    [3066, 'R5 U8', [80, -31], [98, -11]],
    [3068, 'D6 L7', [91, -5], [104, 6]],
    [3070, 'R1 U6 R3', [108, 0], [116, 7]],
  ],
  'down',
  ['D1', [116, 8], 'down'],
)
export const south = cross(
  upper,
  '182',
  'south',
  [
    [3109, 'D7 L6', [110, 14], [107, 15]],
    [3076, 'D7 R4 D6 L2 D12 L7 D23', [102, 63], [104, 70]],
    [3078, 'D2 L5 U1 L2', [97, 71], [93, 71]],
  ],
  'down',
  ['D1', [93, 72], 'down'],
)
export const span = cross(
  south,
  '183',
  'span',
  [
    [3080, 'D5 L6', [87, 76], [83, 69]],
    [3082, 'R1 U21', [84, 48], [94, 60]],
    [3084, 'D5 L3', [91, 65], [80, 60]],
    [3086, 'L8 U1 L2', [70, 59], [62, 48]],
  ],
  'up',
  ['U1', [62, 47], 'up'],
)
// In Game the sixth pursuit beat pushes Li one cell east. One
// additional left step retraces the displacement after settlement.
export function atNest(engine) {
  const game = engine === 'game'
  const spec = cross(
    span,
    '184',
    'nest',
    [
      [3088, 'U9 L1 U2', [61, 37], [49, 29], 3123],
      [3090, game ? 'L2 D5 L3' : 'L1 D5 L3', [45, 34], [35, 22]],
      [3092, 'U11', [35, 11], [27, 7]],
    ],
    'left',
    ['R1', [28, 7], 'right'],
  )
  if (game) {
    spec.walks[0].completion.position = [50, 29]
    spec.walks[1].start = [50, 29]
  }
  return spec
}
export const nest = atNest('game')
export const nestRoutes = [mantle, hollowTrunk, fork, ridge, upper, south, span, nest]
if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  const spec = nestRoutes.find((t) => t.fragment === id)
  assert(spec)
  await runMarch(id === '184' ? atNest(args[args.indexOf('--engine') + 1]) : spec, args)
}
