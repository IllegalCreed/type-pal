import { crossing } from './guiyin-crossing.mjs'
import { hike, runHike } from './guiyin-hike.mjs'
import { directStoryCommand } from './story-journey.mjs'

// The approach to e1408 fixes the contact step. Turn one tile earlier for
// e1409. Both legal signs at the horizontal tie now reach the lead on step
// 90 without stepping on the rear companion's projected square.
export const ridge = hike(crossing, {
  fragment: '058',
  name: 'guiyin-ridge',
  endEvent: 'altar-approach',
  music: 83,
  ranges: [
    ['s068', 1357, 1369, 'map-061'],
    ['s073', 1406, 1412, 'map-066'],
    ['s069', 1370, 1378, 'map-062'],
  ],
  legs: [
    ['find-final-cave', 'D8 R7 D10 L3 D2 L3', 's073', [111, 38]],
    ['climb-final-cave', 'L13 D1 L2 D9 L3 D5 L10 U17 L5 U24 R1 U1 R10', 's068', [63, 40]],
    ['reach-ridge', 'R1 U10 L10 U5 L3 U9', 's069', [133, 98]],
  ],
  step: ['up', 'U1', [133, 97], 'up'],
  fights: {
    field: { 68: 10, 73: 55, 69: 10 },
    gameParty: [0, 1, 2],
    roles: ['li-xiaoyao', 'zhao-linger', 'lin-yueru'],
    encounters: [
      [
        73,
        1408,
        41687,
        111,
        [
          [454, 420],
          [481, 500],
        ],
        79,
        47,
      ],
      [
        73,
        1409,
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
        73,
        1410,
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
        73,
        1411,
        41151,
        7,
        [
          [404, 28],
          [403, 32],
          [404, 28],
          [403, 32],
          [403, 32],
        ],
        14,
        10,
      ],
    ],
    fightTrack: 37,
  },
})
export function runRidge(args = process.argv.slice(2), live) {
  return runHike(ridge, args, live)
}
if (directStoryCommand(import.meta.url)) await runRidge()
