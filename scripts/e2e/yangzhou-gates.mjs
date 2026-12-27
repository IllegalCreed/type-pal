import { directStoryCommand } from './story-journey.mjs'
import { arrival } from './yangzhou-arrival.mjs'
import { branch, playVisits, point } from './yangzhou-visits.mjs'

const street = 's082'
const north = 's084'
const house = 's089'
const after = point(north, 74, 42, 'down')
export const gates = branch(arrival, {
  fragment: '066-gates',
  name: 'yangzhou-gates',
  endEvent: 'court-guards-turn-away',
  end: { ...after, poses: [['e1591', 0]] },
  ranges: [
    [93, 1723, 1759, 86],
    [82, 1545, 1569, 79],
    [84, 1573, 1617, 80],
    [89, 1648, 1661, 82],
  ],
  legs: [
    ['leave-lobby', 'D2', [56, 12], 1723, street],
    ['north-street', 'R16 U40 R8', [30, 17], 1545, north],
    ['enter-mansion', 'R7 U1 R27 U12 L1 U12', [102, 51], 1578, house],
    ['face-maid', 'U14', [102, 37]],
    ['leave-mansion', 'D16', [63, -5], 1648, north],
    ['north-gate', 'R1 D11 R17 U5', [81, 1]],
    ['prison-guard', 'R3 D16 R18', [102, 17]],
    ['prison-constable', 'L1 U1 R1', [102, 16]],
    ['approach-court', 'L8 D30 L7 D1 L12 U7', [75, 40], 1576, north, 'dialogue', after],
  ],
  visits: [
    {
      id: 'lady-away',
      scene: house,
      leg: 3,
      owner: 1649,
      face: 'up',
      first: 13882,
      last: 13886,
      pages: 1,
    },
    {
      id: 'city-closed',
      scene: north,
      leg: 5,
      owner: 1599,
      face: 'up',
      first: 15261,
      last: 15265,
      pages: 1,
    },
    {
      id: 'guard-denial',
      scene: north,
      leg: 6,
      owner: 1584,
      face: 'right',
      first: 15276,
      last: 15278,
      pages: 1,
    },
    {
      id: 'constable-denial',
      scene: north,
      leg: 7,
      owner: 1583,
      face: 'right',
      first: 15273,
      last: 15275,
      pages: 1,
    },
    {
      id: 'court-denial',
      scene: north,
      leg: 8,
      owner: 1576,
      returnActor: 1591,
      returnFrame: 0,
      touch: true,
      after,
      first: 13010,
      last: 13016,
      pages: 1,
    },
  ],
  step: ['D1', [74, 43], 'down'],
})
export function runGates(args = process.argv.slice(2), live) {
  return playVisits(gates, args, live)
}
if (directStoryCommand(import.meta.url)) await runGates()
