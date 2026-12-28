import assert from 'node:assert/strict'
import { cityStreet } from './capital-ferry.mjs'
import { askActor } from './capital-parcel.mjs'
import { playCapital } from './capital-quay.mjs'
import { rumor } from './capital-rumor.mjs'
import { climb, upperRooms } from './capital-yingying.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { decision } from './yangzhou-fee.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const hall = point('s130', 92, 46, 'up')
const lianAt = point('s132', 146, 76, 'up')
export const lian = {
  ...branch(rumor, {
    fragment: '105-lian',
    name: 'capital-lian',
    endEvent: 'dismissed-the-false-lead',
    track: 53,
    ranges: [cityStreet, ...upperRooms.slice(0, 2), [132, 2295, 2313, 121]],
    legs: [
      ['enter-hall', 'D2 R24 U3', [93, 32], 1819, 's100', 'dialogue', hall],
      climb,
      ['enter-room', 'U1 R1 U12 R8 U9 R10 U4', [146, 77], 2291, 's132'],
      ['ask-lian', 'U1', lianAt.position, 2313],
    ],
    visits: [],
    end: lianAt,
    step: ['D1', [146, 77], 'down'],
  }),
  contacts: [
    ['s100', 'e1825'],
    ['s100', 'e1819'],
    ['s130', 'e2261'],
    ['s131', 'e2291'],
    ['s132', 'e2313'],
  ],
  actor: 'e1825',
  pages: 14,
}

async function enquire(ctx) {
  const [door, stairs, enter, meet] = lian.walks
  // L17784 retries the offer. Only the payment at L17793 opens the
  // one-shot L20013 response to Search in the upstairs room.
  const question = { at: rumor.end, owner: 1825, ip: 17789 }
  await decision(ctx, { ...question, id: 'decline-lead', yes: false, pages: 0, delta: 0 })
  await decision(ctx, { ...question, id: 'buy-lead', yes: true, pages: 7, delta: -100 })
  await askActor(ctx, 'beggar-after', rumor.end, 1825, 1)
  await ctx.walk(door)
  await ctx.advance('alone', 1, 's100')
  await ctx.control(hall)
  await ctx.walk(stairs)
  await ctx.walk(enter)
  await ctx.walk(meet)
  await askActor(ctx, 'false-lead', lianAt, 2313, 4)
  await askActor(ctx, 'usual-greeting', lianAt, 2313, 1)
}

function verify({ before, after }) {
  assert.deepEqual(before.party, ['lin-yueru', 'li-xiaoyao'])
  assert.deepEqual(after, { ...before, party: ['li-xiaoyao'], money: before.money - 100 })
}
export const runLian = (args = process.argv.slice(2), live) =>
  playCapital(lian, args, live, enquire, verify)
if (directStoryCommand(import.meta.url)) await runLian()
