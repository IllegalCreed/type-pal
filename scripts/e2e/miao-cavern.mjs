import assert from 'node:assert/strict'
import { playCapital } from './capital-quay.mjs'
import { cavity, cavityRange } from './miao-clearing.mjs'
import { forestFights } from './miao-fights.mjs'
import { lockboxes, runLockboxes } from './miao-lockboxes.mjs'
import { march, runMarch } from './miao-march.mjs'
import { clearingRange } from './miao-phoenix.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point, visitAt } from './yangzhou-visits.mjs'

const entry = 'miao-cavern'
const passage = [187, 3150, 3154, 155]
const foot = [186, 3130, 3149, 150]
const patrols = forestFights(184, [4, 0])
const trail = (parent, fragment, name, moves, at, facing, read) =>
  march(parent, entry, fragment, name, cavityRange, 36, patrols, [[null, moves, at]], facing, read)
const apart = (parent, fragment, name, ranges, legs, end, step, visits = [], track = 36) => ({
  ...branch(parent, {
    fragment,
    name: `miao-${name}`,
    endEvent: `after-${name}`,
    ranges,
    legs,
    track,
    visits,
    end,
    step,
  }),
  entry,
  pages: visits.reduce((sum, v) => sum + v.pages, 0),
})

export const winding = trail(cavity, '188', 'winding', 'U8 R15 D10 R14 U6 R2 U14', [80, 10], 'up', [
  'D1',
  [80, 11],
  'down',
])

// This insect is needed for a later handover. Do not substitute a branch
// reward or inject an item when returning to the main chapter.
export const insect = lockboxes(
  winding,
  entry,
  '189',
  cavityRange,
  [[3030, 37671, 152, 'L1', 79, 10]],
  'R',
)
export const corridor = trail(
  insect,
  '190',
  'corridor',
  'R1 D12 R17 U6 R11 D17 R15 D4 R3 D19 L2 D3 L10 U19 L12 D12 L3',
  [99, 52],
  'left',
  ['R1', [100, 52], 'right'],
)

const release = { scene: 's184', position: [88, 41] }
export const lore = apart(
  corridor,
  '191',
  'pearl-lore',
  [cavityRange],
  [
    ['spot-the-chest', 'L1', [98, 52], 3013, 's184', 'dialogue', release],
    ['leave-the-chest', 'D1', [88, 42]],
  ],
  point('s184', 88, 42, 'down'),
  ['D1', [88, 43], 'down'],
  [
    {
      leg: 0,
      scene: 's184',
      owner: 3013,
      touch: true,
      id: 'missing-pearl',
      pages: 28,
      after: release,
    },
  ],
)
const onPlate = point('s187', 104, 21, 'up')
export const plate = apart(
  lore,
  '192',
  'stone-door',
  [cavityRange, passage],
  [
    ['enter-passage', 'R2 D16 R6 D10 R2 D8', [90, 66], 3010, 's187'],
    ['step-on-plate', 'U4 R8 U27 R6 U14', [104, 21], 3154],
    ['through-open-door', 'U5', [104, 16]],
  ],
  point('s187', 104, 16, 'up'),
  ['U1', [104, 15], 'up'],
  [
    {
      leg: 1,
      scene: 's187',
      owner: 3154,
      touch: true,
      id: 'open-passage',
      pages: 0,
      after: onPlate,
      returnActor: 3152,
      returnFrame: 4,
    },
  ],
)
plate.walks[1].pressurePlate = true
export const hillside = apart(
  plate,
  '193',
  'hillside',
  [passage, foot],
  [['exit-passage', 'U1 R6', [95, 81], 3150, 's186']],
  point('s186', 95, 81, 'right'),
  ['R1', [96, 81], 'right'],
)

// Revisit each entrance using its original arrival. e3152 occupies the
// eastern door cell even after it opens. The reverse trip crosses that
// cell after the forward route has used the other half, e3153.
const returnForest = apart(
  cavity,
  '187-return',
  'cavity-reentry',
  [cavityRange, clearingRange],
  [
    ['back-to-clearing', 'D3', [109, 33], 3011, 's188'],
    ['return-with-anu', 'U2', [49, 29], 3155, 's184'],
  ],
  point('s184', 49, 29, 'up'),
  ['U1', [49, 28], 'up'],
)
const returnDoor = apart(
  hillside,
  '193-return',
  'passage-reentry',
  [foot, passage, cavityRange],
  [
    ['back-to-door', 'U1 L1', [108, 14], 3134, 's187'],
    ['back-to-cavity', 'L3 D7 L1 D14 L6 D27 L7 D5', [98, 79], 3151, 's184'],
    ['return-to-passage', 'U1', [90, 66], 3010, 's187'],
  ],
  point('s187', 90, 66, 'up'),
  ['U1', [90, 65], 'up'],
  [],
  70,
)
const west = lockboxes(
  cavity,
  entry,
  '187-west',
  cavityRange,
  [
    [3027, 37941, 268, 'U8 R3 U24 L9 U14', 43, -18],
    [3028, 37659, 90, 'R2 U1 R1', 46, -19],
  ],
  'D',
)
const north = lockboxes(
  insect,
  entry,
  '189-north',
  cavityRange,
  [[3029, 37563, 111, 'R1 D12 R15 U15 L7 D7', 88, 14]],
  'U',
)
const south = lockboxes(
  corridor,
  entry,
  '190-south',
  cavityRange,
  [
    [3031, 37665, 151, 'R3 U12 R12 D19 R10 U3 R1 U11', 125, 45],
    [3032, 37743, 160, 'D11 L1 D5 R11 D8 R3 D22 L8 U13 L1', 129, 78],
    [3033, 37707, 161, 'D4 L1', 128, 82],
    [3034, 37719, 162, 'D6 R2 D5 R5 D7 L1 D4 L1', 133, 104],
  ],
  'R',
)
const vault = lockboxes(
  lore,
  entry,
  '191-vault',
  cavityRange,
  [
    [3037, 37413, 258, 'R3 U1', 91, 41],
    [3038, 37107, 204, 'D1 R2 U1', 93, 41],
    [3036, 37023, 189, 'L6 U1 L1', 86, 40],
    // The corner chest uses the second Search cell. Neither straight
    // approach can be reached with the two surrounding boxes in place.
    [3035, 37647, 150, 'D1 L2', 84, 41],
    [3039, 36939, 179, 'R1 D1 L1', 84, 42],
    [3040, 36843, null, 'R1 D2 L1', 84, 44, 10000],
    [3041, 36843, null, 'R1 D2 L1', 84, 46, 10000],
    [3042, 37383, 252, 'R1 D2 L1', 84, 48],
    [3012, 36509, null, 'R4 U7', 88, 41],
  ],
  'D',
)

function playLore(spec, args, live) {
  return playCapital(
    spec,
    args,
    live,
    async (ctx) => {
      await ctx.walk(spec.walks[0])
      await visitAt(ctx, spec, 0)
      await ctx.walk(spec.walks[1])
    },
    ({ before, after }) => {
      assert.deepEqual(before.party, ['anu', 'li-xiaoyao'])
      assert.deepEqual(after, { ...before, party: ['li-xiaoyao', 'anu'] })
    },
  )
}
export const cavernMain = [
  [winding, runMarch],
  [insect, runLockboxes],
  [corridor, runMarch],
  [lore, playLore],
  [plate, playCapital],
  [hillside, playCapital],
]
export const cavernRoutes = [
  ...cavernMain,
  [returnForest, playCapital],
  [returnDoor, playCapital],
  ...[west, north, south, vault].map((spec) => [spec, runLockboxes]),
]
if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  const [spec, run] = cavernRoutes.find(([t]) => t.fragment === id) ?? []
  assert(spec)
  await run(spec, args)
}
