import { rejoinAtDoor } from './capital-brothel.mjs'
import { cityStreet } from './capital-ferry.mjs'
import { askActor } from './capital-parcel.mjs'
import { playCapital } from './capital-quay.mjs'
import { climb, upperRooms, yingying } from './capital-yingying.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const husband = point('s100', 59, 7, 'left')
const parent = point('s134', 35, 4, 'up')
const daughter = point('s134', 34, 4, 'up')
export const mother = {
  ...branch(yingying, {
    fragment: '104-mother',
    name: 'capital-mother',
    endEvent: 'mother-and-child',
    ranges: [cityStreet, ...upperRooms],
    track: 53,
    legs: [
      ['return-downstairs', 'R21 U11 R3 D2', [86, 42], 2281, 's130'],
      ['leave-hall', 'R5 D6', [94, 34], 2260, 's100'],
      ['step-away', 'D1', [94, 35]],
      ['return-husband', 'L34 U28 L1', husband.position, 1824],
      ['visit-again', 'R1 D28 R33 U3', [92, 46], 1819, 's130'],
      climb,
      ['visit-family', 'U1 L3 D9 L23', [40, 9], 2282, 's134'],
      ['meet-mother', 'L5 U5', parent.position, 2320],
      ['meet-daughter', 'D1 L1 U1', daughter.position, 2321],
    ],
    visits: [],
    end: daughter,
    step: ['D1', [34, 5], 'down'],
  }),
  actor: 'e2320',
  pages: 18,
}
async function family(ctx) {
  for (const leg of mother.walks) {
    await ctx.walk(leg)
    if (leg.id === 'leave-hall') await rejoinAtDoor(ctx)
    if (leg.id === 'return-husband') {
      await askActor(ctx, 'truth', husband, 1824, 13)
      await askActor(ctx, 'admit', husband, 1824, 1)
    }
    if (leg.id === 'meet-mother') {
      await askActor(ctx, 'thanks', parent, 2320, 1)
      await askActor(ctx, 'daughter', parent, 2320, 1)
    }
    if (leg.id === 'meet-daughter') {
      await askActor(ctx, 'serve-tea', daughter, 2321, 1)
      await askActor(ctx, 'silence', daughter, 2321, 1)
    }
  }
}
export const runMother = (args = process.argv.slice(2), live) =>
  playCapital(mother, args, live, family)
if (directStoryCommand(import.meta.url)) await runMother()
