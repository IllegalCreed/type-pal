import { hike, runHike } from './guiyin-hike.mjs'
import { tunnel } from './guiyin-tunnel.mjs'
import { directStoryCommand } from './story-journey.mjs'

export const hillside = hike(tunnel, {
  fragment: '064',
  name: 'guiyin-hillside',
  endEvent: 'foot-of-hill',
  music: 33,
  ranges: [
    ['s078', 1495, 1496, 'map-075'],
    ['s080', 1505, 1516, 'map-077'],
    ['s083', 1570, 1572, 'map-078'],
  ],
  legs: [
    // The pass opens inside e1514's chase range. Keep the transition
    // and escape together so loading or filming cannot give it free turns.
    ['enter-pass', 'R2', 's080', [37, 19]],
    [
      'cross-rear-pass',
      'U1 R9 U7 R6 D15 R36 D1 R6 D25 R5 D16 R9 U6 R10 D15 R7 U59',
      's083',
      [60, 46],
    ],
  ],
  step: ['up', 'U1', [60, 45], 'up'],
  fights: {
    field: { 80: 13 },
    gameParty: [0, 2],
    roles: ['li-xiaoyao', 'lin-yueru'],
    encounters: [
      [
        80,
        1507,
        42069,
        302,
        [
          [488, 100],
          [488, 100],
          [488, 100],
          [488, 100],
          [488, 100],
        ],
        25,
        30,
      ],
      [
        80,
        1508,
        41571,
        53,
        [
          [487, 80],
          [491, 650],
        ],
        58,
        61,
      ],
      [
        80,
        1509,
        41577,
        56,
        [
          [426, 210],
          [491, 650],
        ],
        62,
        63,
      ],
      [
        80,
        1510,
        41573,
        54,
        [
          [488, 100],
          [491, 650],
        ],
        57,
        61,
      ],
      [
        80,
        1511,
        41701,
        118,
        [
          [406, 310],
          [537, 400],
          [406, 310],
        ],
        28,
        73,
      ],
      [
        80,
        1512,
        41657,
        96,
        [
          [410, 650],
          [410, 650],
        ],
        26,
        56,
      ],
      [
        80,
        1513,
        41697,
        116,
        [
          [406, 310],
          [406, 310],
          [406, 310],
        ],
        27,
        42,
      ],
      [
        80,
        1514,
        41663,
        99,
        [
          [537, 400],
          [491, 650],
        ],
        62,
        100,
      ],
    ],
    fightTrack: 40,
  },
})
export function runHillside(args = process.argv.slice(2), live) {
  return runHike(hillside, args, live)
}
if (directStoryCommand(import.meta.url)) await runHillside()
