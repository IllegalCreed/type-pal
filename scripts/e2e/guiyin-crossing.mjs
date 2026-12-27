import { approach } from './guiyin-approach.mjs'
import { hike, runHike } from './guiyin-hike.mjs'
import { directStoryCommand } from './story-journey.mjs'

export const crossing = hike(approach, {
  fragment: '057',
  name: 'guiyin-crossing',
  endEvent: 'middle-mountain-pass',
  music: 83,
  ranges: [
    ['s068', 1357, 1369, 'map-061'],
    ['s074', 1413, 1415, 'map-067'],
  ],
  legs: [
    ['find-crossover', 'R4 D5 L14 U2 L10 U3 L7 U17 L10 U24 L22 D1 L3', 's074', [119, 80]],
    ['climb-western-cave', 'L9 U24 L8 U7 R15 U13 L8 U13 L27 D37 R6', 's068', [84, 28]],
  ],
  step: ['right', 'D1', [84, 29], 'down'],
  fights: {
    field: { 68: 10, 74: 55 },
    gameParty: [0, 1, 2],
    roles: ['li-xiaoyao', 'zhao-linger', 'lin-yueru'],
    encounters: [],
  },
})
export function runCrossing(args = process.argv.slice(2), live) {
  return runHike(crossing, args, live)
}
if (directStoryCommand(import.meta.url)) await runCrossing()
