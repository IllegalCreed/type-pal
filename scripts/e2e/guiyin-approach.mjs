import { hike, runHike } from './guiyin-hike.mjs'
import { outpost } from './guiyin-outpost.mjs'
import { directStoryCommand } from './story-journey.mjs'

export const approach = hike(outpost, {
  fragment: '056',
  name: 'guiyin-approach',
  endEvent: 'first-mountain-pass',
  music: 78,
  ranges: [
    ['s055', 931, 935, 'map-060'],
    ['s070', 1379, 1387, 'map-063'],
    ['s068', 1357, 1369, 'map-061'],
  ],
  legs: [
    ['pass-outpost', 'L1 D3 L3', 's070', [96, -6]],
    ['climb-first-cave', 'L19 D13 L9 D13 R27 U11 R6 D5 R12', 's068', [161, 55]],
  ],
  step: ['right', 'R1', [162, 55], 'right'],
  fights: {
    field: { 70: 55, 68: 10 },
    gameParty: [0, 1, 2],
    roles: ['li-xiaoyao', 'zhao-linger', 'lin-yueru'],
    encounters: [
      [
        70,
        1381,
        41148,
        6,
        [
          [403, 32],
          [403, 32],
          [403, 32],
        ],
        6,
        6,
      ],
      [
        70,
        1382,
        41189,
        19,
        [
          [495, 350],
          [485, 800],
          [495, 350],
        ],
        336,
        162,
      ],
      [
        70,
        1383,
        41675,
        105,
        [
          [477, 500],
          [454, 420],
          [443, 420],
        ],
        136,
        65,
      ],
      [
        70,
        1384,
        41231,
        33,
        [
          [527, 1800],
          [454, 420],
        ],
        100,
        76,
      ],
      [
        70,
        1385,
        41677,
        106,
        [
          [443, 420],
          [443, 420],
        ],
        92,
        40,
      ],
    ],
    fightTrack: 40,
  },
})
export function runApproach(args = process.argv.slice(2), live) {
  return runHike(approach, args, live)
}
if (directStoryCommand(import.meta.url)) await runApproach()
