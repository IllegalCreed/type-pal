import { hike, runHike } from './guiyin-hike.mjs'
import { ridge } from './guiyin-ridge.mjs'
import { directStoryCommand } from './story-journey.mjs'

export const gate = hike(ridge, {
  fragment: '059',
  name: 'guiyin-gate',
  endEvent: 'altar-interior',
  music: 83,
  ranges: [
    ['s069', 1370, 1378, 'map-062'],
    ['s076', 1425, 1485, 'map-072'],
  ],
  legs: [
    [
      'western-entrance',
      'U35 R9 U21 L5 U7 L10 D9 R1 D3 L14 U1 L1 U26 L10 U10 L19 U3',
      's076',
      [135, 87],
    ],
  ],
  step: ['up', 'U1', [135, 86], 'up'],
  fights: {
    field: { 69: 10 },
    gameParty: [0, 1, 2],
    roles: ['li-xiaoyao', 'zhao-linger', 'lin-yueru'],
    encounters: [],
  },
})
export function runGate(args = process.argv.slice(2), live) {
  return runHike(gate, args, live)
}
if (directStoryCommand(import.meta.url)) await runGate()
