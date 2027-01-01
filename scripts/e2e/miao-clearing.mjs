import { playCapital } from './capital-quay.mjs'
import { clearingRange, phoenix } from './miao-phoenix.mjs'
import { gathering, runGathering } from './miao-pickups.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const entry = 'miao-clearing'
export const herbs = gathering(
  phoenix,
  entry,
  '186',
  'forest-floor',
  clearingRange,
  70,
  [
    [
      3158,
      'D2 R3 D6 R3 D13 R12 U9 R10 U5 R5 U15 L4 U3 L3 U7 R2 U8 R11 U5 R1',
      [147, 42],
      'right',
      38112,
      38118,
      106,
      1,
      '摘得龙涎草',
      'remove',
    ],
    [
      3157,
      'L7 U15 L1 U2 L4 U2 L12 U10',
      [123, 13],
      'up',
      38189,
      38195,
      107,
      1,
      '得灵山仙芝',
      'remove',
    ],
    [
      3159,
      'R2 D31 L1 D1 L22 U2 L1',
      [101, 43],
      'left',
      38189,
      38195,
      107,
      1,
      '得灵山仙芝',
      'remove',
    ],
  ],
  ['R1', [102, 43], 'right'],
)

export const cavityRange = [184, 3010, 3042, 154]
const end = point('s184', 49, 28, 'down')
export const cavity = {
  ...branch(herbs, {
    fragment: '187',
    name: 'miao-cavity',
    endEvent: 'help-anu',
    ranges: [clearingRange, cavityRange],
    track: 70,
    legs: [['enter-cavity', 'R6 U4 R1 U8', [49, 28], 3155, 's184', 'dialogue', end]],
    visits: [
      { leg: 0, scene: 's184', owner: 3155, touch: true, id: 'help-anu', pages: 6, after: end },
    ],
    end,
    step: ['U1', [49, 27], 'up'],
  }),
  entry,
}

if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  if (id === herbs.fragment) await runGathering(herbs, args)
  else if (id === cavity.fragment) await playCapital(cavity, args)
  else throw new RangeError(id)
}
