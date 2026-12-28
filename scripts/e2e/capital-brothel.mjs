import { cityStreet, ferry } from './capital-ferry.mjs'
import { playCapital } from './capital-quay.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point, visitAt } from './yangzhou-visits.mjs'

const inside = point('s130', 92, 46, 'up')
const end = point('s100', 94, 35, 'down')
const visits = [
  ['west-usher', 0, 's100', 1827, 20029, 20031, 1, 'right'],
  ['middle-usher', 1, 's100', 1826, 20029, 20031, 1, 'right'],
  ['east-usher', 2, 's100', 1828, 20032, 20035, 1, 'right'],
  ['wait-outside', 3, 's100', 1819, 15759, 15773, 1, 'up'],
  ['maid-sister', 4, 's130', 2273, 21117, 21128, 2, 'up'],
].map(([id, leg, scene, owner, first, last, pages, face]) => ({
  id,
  leg,
  scene,
  owner,
  first,
  last,
  pages,
  face,
  ...(owner === 1819 ? { touch: true, after: inside } : {}),
}))

export const brothel = {
  ...branch(ferry, {
    fragment: '098-brothel',
    name: 'capital-brothel',
    endEvent: 'heard-about-ping',
    track: 53,
    ranges: [cityStreet, [130, 2260, 2280, 117]],
    legs: [
      ['gate-west', 'R26 D27 R30', [90, 34]],
      ['gate-middle', 'U1 R1', [91, 33]],
      ['gate-east', 'L1 D2 R4 U1 R1', [95, 34]],
      ['enter-hall', 'U2', [95, 32], 1819, 's100', 'dialogue', inside],
      ['across-hall', 'R7 U25 R6 U3', [105, 18]],
      ['leave-hall', 'L6 D28 L6 D2', [94, 34], 2260, 's100'],
      ['leave-door', 'D1', end.position],
    ],
    visits,
    end,
    step: ['D1', [94, 36], 'down'],
  }),
  actor: 'e2273',
}
// The first ready beat outside is followed by e1823's mandatory party restoration.
// Do not queue the next walk until the second party member is actually painted.
export async function rejoinAtDoor(ctx) {
  await ctx.page.waitForFunction(
    () => {
      const { frames, worlds } = window.__palacePresentation.read()
      const f = frames.at(-1),
        w = worlds[f?.world]
      return (
        f?.painted &&
        w?.scene === 's100' &&
        !w.cast.some((a) => a.id === 'e1823') &&
        w.cast.some((a) => a.id === 'party-member-1')
      )
    },
    undefined,
    { timeout: 3500 },
  )
  await ctx.control({ scene: 's100', position: [94, 34] })
}
async function visitHall(ctx) {
  for (const [i, leg] of brothel.walks.entries()) {
    await ctx.walk(leg)
    await visitAt(ctx, brothel, i)
    if (leg.id !== 'leave-hall') continue
    await rejoinAtDoor(ctx)
  }
}
export const runBrothel = (args = process.argv.slice(2), live) =>
  playCapital(brothel, args, live, visitHall)
if (directStoryCommand(import.meta.url)) await runBrothel()
