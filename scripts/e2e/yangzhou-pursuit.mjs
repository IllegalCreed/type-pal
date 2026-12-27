import assert from 'node:assert/strict'
import { directStoryCommand } from './story-journey.mjs'
import { mansion } from './yangzhou-mansion.mjs'
import { branch, playVisits, point } from './yangzhou-visits.mjs'

const street = point('s084', 63, -5, 'left')
const reunited = point('s086', 25, 0, 'right')
export const pursuit = {
  ...branch(mansion, {
    fragment: '076',
    name: 'yangzhou-pursuit',
    endEvent: 'yueru-spots-the-well',
    end: reunited,
    ranges: [
      [89, 1648, 1661, 82],
      [84, 1573, 1617, 80],
      [86, 1624, 1634, 93],
    ],
    legs: [
      ['leave-mansion', 'D15', [63, -5], 1648, 's084', 'dialogue'],
      ['climb-the-wall', 'R1 D11 R31 U12 L1', [88, -8], 1579, 's086'],
      [
        'catch-up-with-yueru',
        'U5 L18 U8 L18 D14 L26 D3',
        [26, -4],
        1631,
        's086',
        'dialogue',
        reunited,
      ],
    ],
    // The uninterrupted 92 steps bring Li to the trigger in the
    // opposite standing phase, ready for his first hiding step.
    standing: { 'catch-up-with-yueru': 2 },
    visits: [],
    step: ['U1', [25, -1], 'up'],
  }),
  visits: [
    {
      id: 'yueru-runs-away',
      scene: 's084',
      owner: 1648,
      leg: 0,
      first: 14024,
      last: 14039,
      pages: 2,
      touch: true,
      after: street,
    },
    {
      id: 'spy-from-the-wall',
      scene: 's086',
      owner: 1631,
      leg: 2,
      first: 14223,
      last: 14292,
      pages: 11,
      touch: true,
      after: reunited,
    },
  ],
}
export function runPursuit(args = process.argv.slice(2), live) {
  return playVisits(pursuit, args, live, {
    async afterLeg({ engine, page, control }, i) {
      if (i !== 0) return
      // Do not leave the street halfway through L14213–14219.
      await page.waitForFunction(
        (game) => {
          if (game) {
            const a = window.__tpgs.npcs.find((q) => q.id === 1614)
            return a?.autoCursor?.ip === 14219 && a.x === 416 && a.y === 176 && a.facing === 'up'
          }
          const s = window.__rfWorld.script
          const a = s.behaviors.entities.s084?.e1614?.auto?.cursor
          const p = s.entityPos.s084?.e1614
          return (
            a?.behavior === 'legacy-001' &&
            a.at.kind === 'completed' &&
            p?.col === 24 &&
            p.row === -2
          )
        },
        engine === 'game',
        { timeout: 11000 },
      )
      await control(street)
    },
    check({ before, after }) {
      assert.deepEqual(before.party, ['li-xiaoyao'])
      assert.deepEqual(after, { ...before, party: ['lin-yueru', 'li-xiaoyao'] })
    },
  })
}
if (directStoryCommand(import.meta.url)) await runPursuit()
