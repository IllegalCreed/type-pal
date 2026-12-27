import { elder } from './guiyin-elder.mjs'
import { hike, runHike } from './guiyin-hike.mjs'
import { directStoryCommand } from './story-journey.mjs'

export const tunnel = hike(elder, {
  fragment: '063',
  name: 'guiyin-tunnel',
  endEvent: 'pass-exit',
  music: 33,
  ranges: [
    ['s077', 1486, 1494, 'map-024'],
    ['s078', 1495, 1496, 'map-075'],
  ],
  legs: [
    ['leave-healer', 'L6 U4', 's078', [79, 53]],
    ['cross-tunnel', 'U6 R35', 's078', [114, 47]],
  ],
  step: ['right', 'R1', [115, 47], 'right'],
  fights: { field: {}, gameParty: [0, 2], roles: ['li-xiaoyao', 'lin-yueru'], encounters: [] },
})
export function runTunnel(args = process.argv.slice(2), live) {
  return runHike(tunnel, args, live)
}
if (directStoryCommand(import.meta.url)) await runTunnel()
