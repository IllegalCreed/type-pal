import { gate } from './guiyin-gate.mjs'
import { hike, runHike } from './guiyin-hike.mjs'
import { directStoryCommand } from './story-journey.mjs'

export const maze = hike(gate, {
  fragment: '060',
  name: 'guiyin-maze',
  endEvent: 'shrine-entrance',
  music: 19,
  ranges: [
    ['s076', 1425, 1485, 'map-072'],
    ['s067', 1339, 1356, 'map-073'],
  ],
  legs: [
    [
      'cross-altar',
      // Turn on row 54 outside both e1432 tie outcomes. Column 84 leaves a
      // full body of clearance at e1435 on either half-speed pursuit phase.
      'U8 L22 U12 L18 U4 L8 U9 R11 U11 R12 U3 R11 U16 L13 U9 R3 U10 L27 U18 L24 U14 L3 D24 R17 D21 L29',
      's067',
      [132, 81],
    ],
  ],
  step: ['left', 'L1', [131, 81], 'left'],
  fights: {
    field: { 76: 57 },
    gameParty: [0, 1, 2],
    roles: ['li-xiaoyao', 'zhao-linger', 'lin-yueru'],
    encounters: [
      [
        76,
        1428,
        41693,
        114,
        [
          [485, 800],
          [527, 1800],
        ],
        291,
        161,
      ],
      [
        76,
        1429,
        41683,
        109,
        [
          [450, 450],
          [450, 450],
          [450, 450],
        ],
        42,
        78,
      ],
      [
        76,
        1430,
        41186,
        18,
        [
          [495, 350],
          [495, 350],
        ],
        96,
        52,
      ],
      [
        76,
        1431,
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
        76,
        1432,
        41693,
        114,
        [
          [485, 800],
          [527, 1800],
        ],
        291,
        161,
      ],
      [
        76,
        1433,
        41679,
        107,
        [
          [475, 500],
          [475, 500],
        ],
        96,
        40,
      ],
      [
        76,
        1434,
        41685,
        110,
        [
          [476, 540],
          [481, 500],
          [476, 540],
        ],
        114,
        62,
      ],
      [
        76,
        1435,
        42057,
        296,
        [
          [475, 500],
          [476, 540],
        ],
        90,
        40,
      ],
      [
        76,
        1436,
        41673,
        104,
        [
          [475, 500],
          [476, 540],
          [481, 500],
        ],
        120,
        62,
      ],
      [
        76,
        1437,
        41669,
        102,
        [
          [485, 800],
          [485, 800],
        ],
        480,
        220,
      ],
    ],
    fightTrack: 39,
  },
})
export function runMaze(args = process.argv.slice(2), live) {
  return runHike(maze, args, live)
}
if (directStoryCommand(import.meta.url)) await runMaze()
