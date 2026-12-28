import { dinner, guestroom } from './capital-dinner.mjs'
import { playCapital } from './capital-quay.mjs'
import { corridors, crossGarden, hall } from './capital-visit.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { askKey, branch, point } from './yangzhou-visits.mjs'

// Both the answer and the repeat disappear when Lin Tian-nan visits.
export const peony = {
  ...branch(dinner, {
    fragment: '104',
    name: 'capital-peony',
    endEvent: 'garden-after-breakfast',
    track: 52,
    ranges: [guestroom, hall, ...corridors],
    legs: [
      ['back-to-hall', 'D9 R11', [55, 2], 2195, 's118'],
      ['past-the-maid', 'D7 L2', [90, 26], 2160, 's115'],
      ...crossGarden.slice(1),
      ['greet-caiyi', 'L23 U27 L7 U13 R8 D4', [113, 61], 2000, 's108', 'dialogue'],
      ['ask-again', 'D1', [113, 62], 2000],
    ],
    visits: [],
    end: point('s108', 113, 62, 'down'),
    step: ['U1', [113, 61], 'up'],
  }),
  actor: 'e2000',
  pages: 6,
}
async function perform(ctx) {
  for (const leg of peony.walks) {
    await ctx.walk(leg)
    if (leg.id === 'greet-caiyi') {
      await ctx.advance('flowers', 5, 's108')
      await ctx.control(point('s108', 113, 61, 'down'))
    }
  }
  await ctx.press(askKey(ctx.engine), 'ask e2000')
  await ctx.advance('peony-repeat', 1, 's108')
}
export const runPeony = (args = process.argv.slice(2), live) =>
  playCapital(peony, args, live, perform)
if (directStoryCommand(import.meta.url)) await runPeony()
