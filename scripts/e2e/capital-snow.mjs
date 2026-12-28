import assert from 'node:assert/strict'
import { cityStreet, ferry } from './capital-ferry.mjs'
import { acceptErrand, askActor } from './capital-parcel.mjs'
import { playCapital } from './capital-quay.mjs'
import { climb, upperRooms } from './capital-yingying.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { decision } from './yangzhou-fee.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const hall = point('s130', 92, 46, 'up')
const counter = point('s131', 83, 30, 'up')
const room = point('s133', 100, 28, 'left')
const snowAt = point('s133', 98, 28, 'left')
const revisit = point('s131', 83, 28, 'down')

export const snow = {
  ...branch(ferry, {
    fragment: '098-snow',
    name: 'capital-snow',
    endEvent: 'checked-xiaoxue-aftermath',
    track: 53,
    ranges: [cityStreet, ...upperRooms.slice(0, 2), [133, 2314, 2316, 121]],
    legs: [
      ['enter-hall', 'R26 D28 R33 U3', [93, 32], 1819, 's100', 'dialogue', hall],
      climb,
      ['ask-price', 'U2', counter.position, 2292, 's131', 'ready', room],
      ['meet-xiaoxue', 'L2', snowAt.position, 2315],
      ['leave-room', 'R2 D7 R6', [89, 8], 2314, 's131'],
      ['return-to-counter', 'D11 L6 D9', revisit.position, 2292],
    ],
    visits: [],
    end: revisit,
    step: ['U1', [83, 27], 'up'],
  }),
  actor: 'e2292',
  pages: 42,
}

async function visit(ctx) {
  const [door, stairs, price, meet, exit, returning] = snow.walks
  await ctx.walk(door)
  await ctx.advance('alone', 1, 's100')
  await ctx.control(hall)
  await ctx.walk(stairs)
  await ctx.walk(price)
  // L16011 resets to the offer. Only the second answer purchases the visit.
  await decision(ctx, {
    id: 'decline',
    at: counter,
    owner: 2292,
    ip: 15947,
    yes: false,
    pages: 3,
    delta: 0,
  })
  const prior = await ctx.page.evaluate(() => window.__sideStoryUi.readChoice().id)
  await askActor(ctx, 'offer', counter, 2292, 0)
  await acceptErrand(ctx, 'visit', 15947, prior)
  await ctx.advance('invitation', 2, 's131')
  await ctx.advance('introduction', 25, 's133')
  await ctx.control(room)
  await ctx.walk(meet)
  for (const id of ['regrets', 'lament', 'resolve']) await askActor(ctx, id, snowAt, 2315, 1)
  await ctx.walk(exit)
  await ctx.walk(returning)
  // L15967 keeps the question. L15992 advances to the last answer.
  const question = { at: revisit, owner: 2292, ip: 15962, delta: 0 }
  await decision(ctx, { ...question, id: 'approve', yes: true, pages: 1 })
  await decision(ctx, { ...question, id: 'disapprove', yes: false, pages: 6 })
  await askActor(ctx, 'recollection', revisit, 2292, 1)
}

function verify({ before, after }) {
  assert.deepEqual(before.party, ['lin-yueru', 'li-xiaoyao'])
  assert.deepEqual(after, { ...before, party: ['li-xiaoyao'], money: before.money - 2000 })
}
export const runSnow = (args = process.argv.slice(2), live) =>
  playCapital(snow, args, live, visit, verify)
if (directStoryCommand(import.meta.url)) await runSnow()
