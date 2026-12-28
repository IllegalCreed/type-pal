import { playCapital } from './capital-quay.mjs'
import { sickroom, taoist } from './capital-taoist.mjs'
import { garden, stairs } from './capital-visit.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const asleep = point('s108', 100, 43, 'right')
export const sleep = {
  ...branch(taoist, {
    fragment: '113',
    name: 'capital-sleep',
    endEvent: 'estate-asleep',
    track: 32,
    ranges: [sickroom, ...stairs, garden],
    legs: [
      ['leave-after-exorcism', 'R1 D9 R10', [50, 28], 2215, 's123'],
      ['down-the-stairs', 'R9 U3 R2 U20 L10 D1', [54, 15], 2203, 's122'],
      ['smell-of-peonies', 'R14', [98, 42], 2199, 's108', 'dialogue', asleep],
    ],
    visits: [],
    end: asleep,
    step: ['R1', [101, 43], 'right'],
  }),
  traceConfig: 'scripts/e2e/capital-wave.config.mts',
  actor: 'e2199',
  pages: 7,
}
async function perform(ctx) {
  for (const leg of sleep.walks) await ctx.walk(leg)
  await ctx.advance('fragrance', sleep.pages, 's108')
}
export const runSleep = (args = process.argv.slice(2), live) =>
  playCapital(sleep, args, live, perform)
if (directStoryCommand(import.meta.url)) await runSleep()
