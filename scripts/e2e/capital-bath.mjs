import { cityStreet, ferry } from './capital-ferry.mjs'
import { playCapital } from './capital-quay.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const rejoin = point('s129', 72, 9, 'right')
const end = point('s100', 128, 54, 'down')
const visits = [
  ['hundred-flowers', 1, 2255, 16307, 16315, 2, 'up'],
  ['women-only', 2, 2256, 16316, 16324, 1, 'up'],
  ['city-rumour', 3, 2254, 21148, 21153, 1, 'down'],
  ['scent', 4, 2247, 21129, 21133, 1, 'left'],
  ['scholar', 5, 2250, 21142, 21147, 1, 'left'],
  ['reunite', 6, 2257, 16325, 16330, 0, 'down'],
].map(([id, leg, owner, first, last, pages, face]) => ({
  id,
  leg,
  scene: 's129',
  owner,
  first,
  last,
  pages,
  face,
  touch: owner === 2256,
  ...(owner === 2257 ? { after: rejoin } : {}),
}))
export const bath = {
  ...branch(ferry, {
    fragment: '098-bath',
    name: 'capital-bath',
    endEvent: 'left-capital-bath',
    track: 53,
    ranges: [cityStreet, [129, 2246, 2259, 116]],
    legs: [
      ['enter-bath', 'D4 R83 D22 R20 D21 L8 U3', [75, 15], 1818, 's129'],
      ['approach-counter', 'U4', [75, 11]],
      ['leave-companion', 'L3 U3', [72, 8], 2256, 's129', 'dialogue'],
      ['east-pool', 'U7 L8 D2', [64, 3]],
      ['inner-pool', 'L11 D5 L1', [52, 8]],
      ['west-pool', 'U2 L1', [51, 6]],
      ['return-to-li', 'U2 R17 U3 R4 D7', [72, 8], 2257, 's129', 'ready', rejoin],
      ['return-to-street', 'R2 D8', [128, 53], 2246, 's100'],
      ['step-out', 'D1', end.position],
    ],
    visits,
    end,
    step: ['D1', [128, 55], 'down'],
  }),
  actor: 'e2257',
}
export const runBath = (args = process.argv.slice(2), live) => playCapital(bath, args, live)
if (directStoryCommand(import.meta.url)) await runBath()
