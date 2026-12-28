import assert from 'node:assert/strict'
import { askActor } from './capital-parcel.mjs'
import { peony } from './capital-peony.mjs'
import { playCapital } from './capital-quay.mjs'
import { estate, leaveEstate } from './capital-rumor.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { decision } from './yangzhou-fee.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const husband = point('s100', 57, 7, 'right')
const hall = point('s130', 92, 46, 'up')
const tea = point('s131', 89, 18, 'up')
const guest = point('s134', 32, 3, 'up')
const door = point('s131', 59, 42, 'up')
export const upperRooms = [
  [130, 2260, 2280, 117],
  [131, 2281, 2294, 118],
  [134, 2317, 2321, 121],
]
export const climb = ['dance-stairs', 'L6 U5', [83, 32], 2261, 's131']

// At L17497 giving ten coins ends the encounter, while saying No opens
// the enquiry. Only the latter enables L17546 at the tea attendant.
export const yingying = {
  ...branch(peony, {
    fragment: '104-yingying',
    name: 'capital-yingying',
    endEvent: 'heard-yingying',
    track: 52,
    ranges: [...estate, ...upperRooms],
    legs: [
      ['leave-garden', 'U5 L8 D13 R7 D26 R26', [113, 70], 1997, 's116'],
      ...leaveEstate,
      ['meet-husband', 'D1 R24', husband.position, 1824],
      ['enter-hall', 'D12 R3 D16 R33 U3', [93, 32], 1819, 's100', 'dialogue', hall],
      climb,
      ['await-tea', 'U1 R1 U12 R5 U1', tea.position, 2293],
      ['enter-room', 'L5 D13 L4 D9 L23', [40, 9], 2282, 's134'],
      ['ask-yingying', 'L6 U5 L2 U1', guest.position, 2318],
      ['wait-outside', 'R2 D6 R8', door.position, 2317, 's131', 'dialogue'],
    ],
    visits: [],
    end: door,
    step: ['R1', [60, 42], 'right'],
  }),
  actor: 'e2294',
  pages: 26,
}
async function debt(ctx) {
  for (const leg of yingying.walks) {
    await ctx.walk(leg)
    if (leg.id === 'meet-husband') {
      const question = { at: husband, owner: 1824, ip: 17497 }
      await decision(ctx, { ...question, id: 'alms', yes: true, delta: -10, pages: 0 })
      await decision(ctx, { ...question, id: 'enquire', yes: false, delta: 0, pages: 9 })
      await askActor(ctx, 'sigh', husband, 1824, 1)
    }
    if (leg.id === 'enter-hall') {
      await ctx.advance('alone', 1, 's100')
      await ctx.control(hall)
    }
    if (leg.id === 'await-tea') {
      // L16182 lands at (90,16); the attendant passes our legal north-facing
      // Search ray. Allow real walking only, never teleport or retry a query.
      await ctx.page.waitForFunction(
        () => {
          const { frames, worlds } = window.__palacePresentation.read()
          const actor = worlds[frames.at(-1)?.world]?.cast.find((a) => a.id === 'e2293')
          return actor && actor.position[0] === 1184 && actor.position[1] === 848
        },
        undefined,
        { timeout: 23000 },
      )
      await askActor(ctx, 'directions', tea, 2293, 1)
    }
    if (leg.id === 'ask-yingying') await askActor(ctx, 'husband-message', guest, 2318, 5)
    if (leg.id === 'wait-outside') {
      await ctx.advance('testimony', 8, 's131')
      await ctx.control(door)
      await askActor(ctx, 'mercy', door, 2294, 1)
    }
  }
}
function verify({ before, after }) {
  assert.deepEqual(before.party, ['lin-yueru', 'li-xiaoyao'])
  assert.deepEqual(after, { ...before, party: ['li-xiaoyao'], money: before.money - 10 })
}
export const runYingying = (args = process.argv.slice(2), live) =>
  playCapital(yingying, args, live, debt, verify)
if (directStoryCommand(import.meta.url)) await runYingying()
