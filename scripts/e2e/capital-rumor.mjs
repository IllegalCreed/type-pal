import assert from 'node:assert/strict'
import { mansionRooms } from './capital-letter.mjs'
import { acceptErrand } from './capital-parcel.mjs'
import { peony } from './capital-peony.mjs'
import { playCapital } from './capital-quay.mjs'
import { corridors } from './capital-visit.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { askKey, branch, point } from './yangzhou-visits.mjs'

export const estate = [...corridors.slice().reverse(), ...mansionRooms.slice().reverse()]
export const leaveEstate = [
  ['east-corridor', 'R4 D6 R40 U19 R11', [56, 40], 2149, 's115'],
  ['east-hall', 'R16 U13 R20', [55, 10], 2135, 's118'],
  ['front-yard', 'R9 U3 R13', [107, 26], 2162, 's114'],
  ['capital-street', 'R21', [33, 6], 2123, 's100'],
]
const beggar = point('s100', 69, 33, 'up')
export const rumor = {
  ...branch(peony, {
    fragment: '105',
    name: 'capital-rumor',
    endEvent: 'heard-about-the-butterfly',
    track: 52,
    ranges: estate,
    legs: [
      ['leave-garden', 'U5 L8 D13 R7 D26 R26', [113, 70], 1997, 's116'],
      ...leaveEstate,
      ['reach-beggar', 'D9 R27 D19 R9 U1', beggar.position, 1825],
    ],
    visits: [],
    end: beggar,
    step: ['D1', [69, 34], 'down'],
  }),
  actor: 'e1825',
  pages: 12,
}
async function perform(ctx) {
  for (const leg of rumor.walks) await ctx.walk(leg)
  const id = await ctx.page.evaluate(() => window.__sideStoryUi.readChoice().id)
  await ctx.advance('beggar', 0, 's100')
  await ctx.press(askKey(ctx.engine), 'ask e1825')
  await acceptErrand(ctx, 'give-alms', 17725, id)
  await ctx.advance('secret', 2, 's100')
  await acceptErrand(ctx, 'buy-secret', 17740, id + 1)
  await ctx.advance('gossip', 10, 's100')
}
function verify({ before, after }) {
  assert.deepEqual(after, { ...before, money: Math.floor(before.money / 2) })
}
export const runRumor = (args = process.argv.slice(2), live) =>
  playCapital(rumor, args, live, perform, verify)
if (directStoryCommand(import.meta.url)) await runRumor()
