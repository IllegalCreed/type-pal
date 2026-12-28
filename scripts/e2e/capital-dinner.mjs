import { playCapital } from './capital-quay.mjs'
import { bedroom, garden, stairs, visit } from './capital-visit.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

export const guestroom = [121, 2195, 2198, 128]
export const descend = ['descend', 'U3 R8 U20 L10 D1', [54, 15], 2203, 's122']
const awake = point('s121', 50, 15, 'up')
export const dinner = {
  ...branch(visit, {
    fragment: '103',
    name: 'capital-dinner',
    endEvent: 'morning-after-dinner',
    track: 52,
    ranges: [bedroom, ...stairs, garden, [120, 2189, 2194, 127], guestroom],
    legs: [
      ['out-of-bedroom', 'D9 R7', [53, 28], 2205, 's123', 'dialogue'],
      descend,
      ['meet-servant', 'R14', [96, 42], 2199, 's108', 'dialogue', awake],
    ],
    visits: [],
    end: awake,
    step: ['D1', [50, 16], 'down'],
  }),
  actor: 'e2001',
  pages: 27,
}
async function perform(ctx) {
  const [hall, exit, greet] = dinner.walks
  await ctx.walk(hall)
  await ctx.advance('corridor', 6, 's123')
  await ctx.control(point('s123', 53, 28, 'right'))
  await ctx.walk(exit)
  await ctx.walk(greet)
  await ctx.advance('invitation', 1, 's108')
  await ctx.advance('banquet', 18, 's120')
  await ctx.advance('daybreak', 2, 's121')
}
export const runDinner = (args = process.argv.slice(2), live) =>
  playCapital(dinner, args, live, perform)
if (directStoryCommand(import.meta.url)) await runDinner()
