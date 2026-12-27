import { hike, runHike } from './guiyin-hike.mjs'
import { hillside } from './guiyin-hillside.mjs'
import { directStoryCommand } from './story-journey.mjs'

export const outskirts = hike(hillside, {
  fragment: '065',
  name: 'guiyin-outskirts',
  endEvent: 'outside-yangzhou',
  music: 33,
  ranges: [['s083', 1570, 1572, 'map-078']],
  legs: [
    ['outside-yangzhou', 'U22 L5 U12 R20 D17 R12 D2 R4 D7 R26 U22 L16 U23', 's083', [101, -7]],
  ],
  step: ['up', 'U1', [101, -8], 'up'],
  fights: { field: {}, gameParty: [0, 2], roles: ['li-xiaoyao', 'lin-yueru'], encounters: [] },
})
export function runOutskirts(args = process.argv.slice(2), live) {
  return runHike(outskirts, args, live)
}
if (directStoryCommand(import.meta.url)) await runOutskirts()
