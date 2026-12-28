import assert from 'node:assert/strict'
import { acceptErrand, askActor } from './capital-parcel.mjs'
import { playCapital } from './capital-quay.mjs'
import { wine } from './capital-wine.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

export const chamber = [119, 2173, 2188, 111]
export const sickroom = [126, 2215, 2220, 114]
const upstairs = point('s128', 119, 65, 'right')
const aftermath = point('s126', 60, 9, 'down')
export const taoist = {
  ...branch(wine, {
    fragment: '112',
    name: 'capital-taoist',
    endEvent: 'exorcist-fled',
    track: 53,
    ranges: [[127, 2221, 2230, 115], [128, 2231, 2245, 115], chamber, sickroom],
    legs: [
      ['climb-tavern', 'D6 L9 U2', [104, 59], 2222, 's128'],
      ['hire-exorcist', 'R10 D6 R5', upstairs.position, 2245, 's128', 'ready', aftermath],
    ],
    visits: [],
    end: aftermath,
    step: ['R1', [61, 9], 'right'],
  }),
  actor: 'e2245',
  pages: 8 + 1 + 13 + 21,
}
async function perform(ctx) {
  for (const leg of taoist.walks) await ctx.walk(leg)
  const prior = await ctx.page.evaluate(() => window.__sideStoryUi.readChoice().id)
  await askActor(ctx, 'ask-exorcist', upstairs, 2245, 0)
  await ctx.advance('hefty-fee', 8, 's128')
  await acceptErrand(ctx, 'hire-exorcist', 19352, prior)
  await ctx.advance('deal', 1, 's128')
  await ctx.advance('at-the-estate', 13, 's119')
  await ctx.advance('failed-exorcism', 21, 's126')
}
function verify({ before, after }) {
  assert.deepEqual(after, { ...before, money: before.money - 15000 })
}
export const runTaoist = (args = process.argv.slice(2), live) =>
  playCapital(taoist, args, live, perform, verify)
if (directStoryCommand(import.meta.url)) await runTaoist()
