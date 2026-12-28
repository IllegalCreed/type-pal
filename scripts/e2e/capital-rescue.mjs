import assert from 'node:assert/strict'
import { acceptErrand, askActor } from './capital-parcel.mjs'
import { playCapital } from './capital-quay.mjs'
import { estate, leaveEstate } from './capital-rumor.mjs'
import { sleep } from './capital-sleep.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const bank = point('s100', 38, 15, 'down')
const teacher = point('s100', 35, 12, 'down')
export const rescue = {
  ...branch(sleep, {
    fragment: '114',
    name: 'capital-rescue',
    endEvent: 'saved-sword-master',
    track: 32,
    ranges: estate,
    legs: [
      ['escape-fragrance', 'R1 D27 R11 D26 R26', [113, 70], 1997, 's116'],
      ...leaveEstate,
      ['river-bank', 'R5 D9', bank.position, 1837, 's100', 'ready', teacher],
    ],
    visits: [],
    end: teacher,
    step: ['U1', [35, 11], 'up'],
  }),
  actor: 'e1837',
  pages: 26,
}
async function perform(ctx) {
  for (const leg of rescue.walks) await ctx.walk(leg)
  const prior = await ctx.page.evaluate(() => window.__sideStoryUi.readChoice().id)
  await askActor(ctx, 'inspect-river', bank, 1837, 0)
  await acceptErrand(ctx, 'pull-ashore', 20363, prior)
  await ctx.advance('reunion', 26, 's100')
}
function verify({ before, after }) {
  assert.deepEqual(before.party, ['lin-yueru', 'li-xiaoyao'])
  assert.deepEqual(after, { ...before, party: ['li-xiaoyao', 'lin-yueru'] })
}
export const runRescue = (args = process.argv.slice(2), live) =>
  playCapital(rescue, args, live, perform, verify)
if (directStoryCommand(import.meta.url)) await runRescue()
