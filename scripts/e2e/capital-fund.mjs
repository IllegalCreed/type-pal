import assert from 'node:assert/strict'
import { askActor } from './capital-parcel.mjs'
import { playCapital } from './capital-quay.mjs'
import { garden } from './capital-visit.mjs'
import { wake } from './capital-wake.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { waitNotice } from './yangzhou-scholar.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const together = point('s108', 112, 70, 'right')
const aunt = point('s108', 100, 59, 'up')
export const fund = {
  ...branch(wake, {
    fragment: '110',
    name: 'capital-fund',
    endEvent: 'received-exorcism-funds',
    track: 52,
    ranges: [garden],
    legs: [
      ['family-meeting', 'D22 R6 D2', together.position, 2005, 's108', 'dialogue'],
      ['meet-aunt-yun', 'L12 U11', aunt.position, 2002],
    ],
    visits: [],
    end: aunt,
    step: ['D1', [100, 60], 'down'],
  }),
  actor: 'e2005',
  pages: 21,
}
async function perform(ctx) {
  const [meeting, follow] = fund.walks
  await ctx.walk(meeting)
  await ctx.advance('ask-for-help', 19, 's108')
  await ctx.control(together)
  await ctx.walk(follow)
  // L19244–52 moves Yun to the foot of the stairs after the last page.
  // Ask once she is actually standing there. Do not chase her in transit.
  await ctx.page.waitForFunction(
    () => {
      const { frames, worlds } = window.__palacePresentation.read()
      const last = frames.at(-1)
      return (
        last?.painted &&
        worlds[last.world]?.cast.some(
          (a) =>
            a.id === 'e2002' &&
            a.position[0] === 672 &&
            a.position[1] === 1264 &&
            a.facing === 'up' &&
            a.frame === 6,
        )
      )
    },
    undefined,
    { timeout: 32000 },
  )
  await askActor(ctx, 'request-funds', aunt, 2002, 0)
  await ctx.advance('request-funds', 1, 's108')
  await waitNotice(ctx.page, '得三万文钱')
  await ctx.advance('aunts-trust', 1, 's108')
}
function verify({ before, after }) {
  assert.deepEqual(after, { ...before, money: before.money + 30000 })
}
export const runFund = (args = process.argv.slice(2), live) =>
  playCapital(fund, args, live, perform, verify)
if (directStoryCommand(import.meta.url)) await runFund()
