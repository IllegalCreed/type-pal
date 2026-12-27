import { hike, runHike } from './guiyin-hike.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { rooftopWindow } from './yangzhou-window.mjs'

// Source entries L41225 and L41228 call two or three enemy-526s.
// Only the two encounters in the corridor are eligible for fast victory.
function thieves(id, count) {
  const two = count === 2
  return [
    87,
    id,
    two ? 41225 : 41228,
    two ? 31 : 32,
    Array.from({ length: count }, () => [526, 290]),
    99 * count,
    50 * count,
  ]
}
export const patrol = {
  ...hike(rooftopWindow, {
    fragment: '071',
    name: 'yangzhou-patrol',
    endEvent: 'clear-night-patrol',
    music: 36,
    ranges: [
      ['s087', 1635, 1645, 'map-081'],
      ['s098', 1788, 1793, 'map-091'],
    ],
    legs: [
      [
        'cross-roofs',
        'L5 U11 L13 U14 L15 U9 R19 U14 R9 U23 L12 U17 L21 D4 L9 D10 L15 U17 R15 U7 R38 D1 R1 D15 R7 D11 R21 D25 R17 D19',
        's098',
        [74, -14],
      ],
    ],
    step: ['down', 'D1', [74, -13], 'down'],
    fights: {
      field: 31,
      fightTrack: 38,
      gameParty: [2, 0],
      roles: ['lin-yueru', 'li-xiaoyao'],
      encounters: [thieves(1638, 3), thieves(1642, 2)],
    },
  }),
  visits: [],
}
export function runPatrol(args = process.argv.slice(2), live) {
  return runHike(patrol, args, live)
}
if (directStoryCommand(import.meta.url)) await runPatrol()
