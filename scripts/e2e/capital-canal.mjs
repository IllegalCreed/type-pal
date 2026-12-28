import { cityStreet, ferry } from './capital-ferry.mjs'
import { playCapital } from './capital-quay.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point, visitAt } from './yangzhou-visits.mjs'

const visits = [
  ['lost-flower', 0, 1831, 20289, 20296, 2, 'down'],
  ['butterfly', 0, 1831, 20297, 20305, 2, 'down'],
  ['admiration', 0, 1831, 20306, 20310, 1, 'down'],
  ['fondness', 0, 1831, 20311, 20313, 1, 'down'],
  ['illness', 1, 1829, 20102, 20117, 3, 'right'],
  ['no-remedy', 1, 1829, 20118, 20125, 1, 'right'],
  ['seven-days', 2, 1830, 20126, 20135, 2, 'right'],
  ['departure', 2, 1830, 20136, 20141, 1, 'right'],
  ['tea', 3, 1833, 20337, 20339, 1, 'right'],
  ['invitation', 4, 1832, 20314, 20330, 4, 'up'],
  ['rejected', 4, 1832, 20331, 20336, 1, 'up'],
].map(([id, leg, owner, first, last, pages, face]) => ({
  id,
  leg,
  scene: 's100',
  owner,
  first,
  last,
  pages,
  face,
}))
export const canal = {
  ...branch(ferry, {
    fragment: '098-canal',
    name: 'capital-canal',
    endEvent: 'canal-hearsay',
    track: 53,
    ranges: [cityStreet],
    legs: [
      ['river-child', 'R8 D10', [42, 17]],
      ['meet-zhang', 'U9 R18', [60, 8]],
      ['meet-zhao', 'U1 R3', [63, 7]],
      ['meet-lady', 'R1 D4 R53 D20 R23', [140, 31]],
      ['meet-scholar', 'D1 U1', [140, 31]],
    ],
    visits,
    end: point('s100', 140, 31, 'up'),
    step: ['D1', [140, 32], 'down'],
  }),
  actor: 'e1831',
}
async function listen(ctx) {
  for (const [i, leg] of canal.walks.entries()) {
    await ctx.walk(leg)
    if (!i) {
      // The boy's random walk stays on the bank. Wait for a real actor
      // within Search range, never send speculative inputs to find him.
      await ctx.page.waitForFunction(
        () => {
          const { frames, worlds } = window.__palacePresentation.read()
          const f = frames.at(-1),
            w = worlds[f?.world]
          const actor = w?.cast.find((a) => a.id === 'e1831')
          return actor && actor.position[0] >= 352 && actor.position[0] <= 384
        },
        undefined,
        { timeout: 14000 },
      )
    }
    await visitAt(ctx, canal, i)
  }
}
export const runCanal = (args = process.argv.slice(2), live) =>
  playCapital(canal, args, live, listen)
if (directStoryCommand(import.meta.url)) await runCanal()
