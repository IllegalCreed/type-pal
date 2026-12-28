import { mansionRooms } from './capital-letter.mjs'
import { playCapital } from './capital-quay.mjs'
import { rumor } from './capital-rumor.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

// L17742 sends A-ping down the bridge. Stop on the near bank and
// let her enter touch range on her first pass, without a Search input.
const crossing = point('s100', 65, 33, 'left')
export const aping = {
  ...branch(rumor, {
    fragment: '106',
    name: 'capital-aping',
    endEvent: 'returned-with-the-summons',
    track: 53,
    ranges: mansionRooms.slice(0, 2),
    legs: [
      ['receive-summons', 'L4', crossing.position, 1808, 's100', 'dialogue'],
      ['return-to-estate', 'L2 U19 L30 U8 L3', [125, 27], 1809, 's114'],
    ],
    visits: [],
    end: point('s114', 125, 27, 'left'),
    step: ['L1', [124, 27], 'left'],
  }),
  actor: 'e1808',
  pages: 4,
}
async function perform(ctx) {
  const [meet, home] = aping.walks
  await ctx.walk(meet)
  await ctx.advance('summons', 4, 's100')
  await ctx.control(crossing)
  await ctx.walk(home)
}
export const runAping = (args = process.argv.slice(2), live) =>
  playCapital(aping, args, live, perform)
if (directStoryCommand(import.meta.url)) await runAping()
