import { playFieldStory, trailWithVisits } from './mountain-story.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { northRoad } from './yangzhou-north-road.mjs'
import { scholar } from './yangzhou-scholar.mjs'
import { point } from './yangzhou-visits.mjs'

const scene = 's102'
const warning = point(scene, 131, 19, 'down')
const escorted = 'D9 R12 D10 R19 U14 L16 U17 L9 U8 R6 U11'
const alone = 'R6 U9 R21 D10 R19 U14 L16 U17 L9 U8 R6 U11'

function swordSegment(fragment, scouts = false, solo = false) {
  const legs = scouts
    ? [
        ['hunter', 'D9 R12 D10 R19 U14 L16 U17 L10 U9 L6', [118, 29], 1886],
        ['traveller', 'D1 L2 U7 R2', [118, 23], 1885],
      ]
    : []
  const visits = scouts
    ? [
        {
          id: 'hunter',
          scene,
          leg: 0,
          owner: 1886,
          first: 21275,
          last: 21280,
          pages: 1,
          face: 'left',
        },
        {
          id: 'hunter-again',
          scene,
          leg: 0,
          owner: 1886,
          first: 21281,
          last: 21286,
          pages: 1,
          face: 'left',
          stage: 'legacy-002',
        },
        {
          id: 'traveller',
          scene,
          leg: 1,
          owner: 1885,
          first: 21265,
          last: 21274,
          pages: 2,
          face: 'right',
        },
      ]
    : []
  // Without a hired scholar L16480 is skipped. Walk one committed step
  // after L16474 so both logical and submitted facings are unambiguous.
  const end = solo ? point(scene, 131, 18, 'up') : warning
  const after = solo ? { scene, position: warning.position } : warning
  visits.push({
    id: 'sword-warning',
    scene,
    leg: legs.length,
    owner: 1883,
    first: 16389,
    last: solo ? 16473 : 16511,
    pages: solo ? 16 : 24,
    touch: true,
    after,
  })
  legs.push([
    'sword-saint',
    scouts ? 'L2 D7 R15 U11' : solo ? alone : escorted,
    warning.position,
    1883,
    scene,
    'dialogue',
    after,
  ])
  if (solo) legs.push(['leave-warning', 'U1', end.position])
  return trailWithVisits(solo ? northRoad : scholar, {
    n: 102,
    fragment,
    name: scouts ? 'yangzhou-scouts' : solo ? 'yangzhou-alone' : 'yangzhou-sword',
    endEvent: solo ? 'sword-warning-alone' : scouts ? 'warning-after-scouts' : 'scholar-departs',
    track: 35,
    end,
    ranges: [[102, 1879, 1903, 97]],
    legs,
    visits,
    step: solo ? ['U1', [131, 17], 'up'] : ['U1', [131, 18], 'up'],
  })
}
export const sword = swordSegment('084')
export const scouts = swordSegment('084-scouts', true)
export const unescorted = swordSegment('084-alone', false, true)
export function runSword(args = process.argv.slice(2), live) {
  return playFieldStory(sword, args, live)
}
export function runScouts(args = process.argv.slice(2), live) {
  return playFieldStory(scouts, args, live)
}
export function runUnescorted(args = process.argv.slice(2), live) {
  return playFieldStory(unescorted, args, live)
}
if (directStoryCommand(import.meta.url)) await runSword()
