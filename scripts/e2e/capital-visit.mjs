import { jade } from './capital-jade.mjs'
import { playCapital } from './capital-quay.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

export const garden = [108, 1995, 2034, 108]
export const hall = [118, 2160, 2172, 110]
export const corridors = [[115, 2134, 2147, 106], [116, 2148, 2150, 107], garden]
export const stairs = [
  [122, 2199, 2202, 112],
  [123, 2203, 2204, 113],
]
export const bedroom = [124, 2205, 2212, 114]
export const crossGarden = [
  ['west-wing', 'D21 L17', [90, 26], 2160, 's115'],
  ['long-corridor', 'L18 D13 L19', [166, 57], 2134, 's116'],
  ['garden', 'L9 D19 L40 U6 L8', [135, 97], 2148, 's108'],
]
export const climb = ['climb', 'L12 U2', [51, 5], 2202, 's123']
const patient = point('s124', 64, 9, 'up')
export const visit = {
  ...branch(jade, {
    fragment: '102',
    name: 'capital-visit',
    endEvent: 'after-first-visit',
    track: 73,
    ranges: [hall, ...corridors, ...stairs, bedroom],
    legs: [
      ...crossGarden,
      ['talk-below-stairs', 'L23 U27 L11 U28 L7', [66, 16], 1996, 's122', 'dialogue'],
      climb,
      ['upstairs', 'R10 D20 L2 D3 L10', [69, 19], 2204, 's124'],
      ['bedside', 'L3 U8', [66, 11], 2208, 's124', 'dialogue', patient],
    ],
    visits: [],
    end: patient,
    step: ['D1', [64, 10], 'down'],
  }),
  actor: 'e2208',
  pages: 29,
}
async function perform(ctx) {
  for (const leg of visit.walks) {
    await ctx.walk(leg)
    if (leg.completion.mode !== 'dialogue') continue
    const lower = leg.completion.scene === 's122'
    await ctx.advance(lower ? 'marriage' : 'diagnosis', lower ? 6 : 23, leg.completion.scene)
    if (lower) await ctx.control(point('s122', 66, 16, 'left'))
  }
}
export const runVisit = (args = process.argv.slice(2), live) =>
  playCapital(visit, args, live, perform)
if (directStoryCommand(import.meta.url)) await runVisit()
