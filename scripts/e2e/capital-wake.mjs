import { medicine } from './capital-medicine.mjs'
import { playCapital } from './capital-quay.mjs'
import { bedroom, garden, stairs } from './capital-visit.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { askKey, branch, point } from './yangzhou-visits.mjs'

const confession = point('s125', 63, 9, 'down')
export const wake = {
  ...branch(medicine, {
    fragment: '109',
    name: 'capital-wake',
    endEvent: 'return-to-garden',
    track: 0,
    ranges: [bedroom, [125, 2213, 2214, 114], ...stairs, garden],
    // The wake-up conversation and the stairs have no music or effects.
    // Stop at the first turn after the garden's score actually resumes.
    legs: [
      ['wake-jinyuan', 'U6', [63, 7], 2209, 's124', 'ready', confession],
      ['leave-jinyuan', 'D9 R8', [50, 28], 2213, 's123'],
      ['descend-again', 'R9 U3 R2 U20 L10 D1', [54, 15], 2203, 's122'],
      ['back-in-garden', 'R14', [96, 42], 2199, 's108'],
      ['garden-turn', 'R5', [101, 42]],
    ],
    visits: [],
    end: point('s108', 101, 42, 'right'),
    step: ['D1', [101, 43], 'down'],
  }),
  actor: 'e2209',
  pages: 13,
}
async function perform(ctx) {
  await ctx.walk(wake.walks[0])
  await ctx.press(askKey(ctx.engine), 'ask e2209')
  await ctx.advance('wake', 1, 's124')
  await ctx.advance('jinyuan', 12, 's125')
  await ctx.control(confession)
  for (const leg of wake.walks.slice(1)) await ctx.walk(leg)
}
export const runWake = (args = process.argv.slice(2), live) =>
  playCapital(wake, args, live, perform)
if (directStoryCommand(import.meta.url)) await runWake()
