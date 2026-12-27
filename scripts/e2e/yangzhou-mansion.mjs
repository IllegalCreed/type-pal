import assert from 'node:assert/strict'
import { directStoryCommand } from './story-journey.mjs'
import { delivery } from './yangzhou-delivery.mjs'
import { branch, playVisits, point } from './yangzhou-visits.mjs'

const separated = point('s089', 102, 38, 'down')
export const mansion = {
  ...branch(delivery, {
    fragment: '075',
    name: 'yangzhou-mansion',
    endEvent: 'yueru-leaves-mansion',
    end: separated,
    ranges: [
      [97, 1779, 1787, 90],
      [93, 1723, 1759, 86],
      [82, 1545, 1569, 79],
      [84, 1573, 1617, 80],
      [89, 1648, 1661, 82],
    ],
    legs: [
      ['leave-merchant-room', 'D5', [72, 8], 1780, 's093'],
      ['downstairs-at-inn', 'L18 D16 L3 D3 R2', [62, 30], 1731],
      ['leave-inn-after-delivery', 'R7 U5 R12 D8', [56, 12], 1723, 's082'],
      ['north-street', 'D1 R15 U41 R9', [30, 17], 1545, 's084'],
      ['enter-mansion', 'R7 U1 R27 U12 L1 U12', [102, 51], 1578, 's089'],
      ['face-ji', 'U14', [102, 37], 1650, 's089', 'ready', separated],
    ],
    visits: [
      {
        id: 'question-ji',
        scene: 's089',
        owner: 1650,
        leg: 5,
        first: 13887,
        last: 14019,
        face: 'up',
        pages: 27,
        after: separated,
      },
    ],
    step: ['D1', [102, 39], 'down'],
  }),
  traceConfig: 'scripts/e2e/yangzhou.config.mts',
}
export function runMansion(args = process.argv.slice(2), live) {
  return playVisits(mansion, args, live, {
    async afterLeg({ engine, page, control }, i) {
      if (i !== 5) return
      // L14220–14222 belongs to the autonomous actor, separately from
      // Li's two half-step retreat in L14005 and L14007.
      await page.waitForFunction(
        (game) =>
          game
            ? window.__tpgs.npcs.find((a) => a.id === 1659)?.sState === 0
            : window.__rfWorld.script.entityState.s089?.e1659 === 0,
        engine === 'game',
        { timeout: 7000 },
      )
      await control(mansion.end)
    },
    check({ before, after }) {
      assert.deepEqual(before.party, ['li-xiaoyao', 'lin-yueru'])
      assert.deepEqual(after, { ...before, party: ['li-xiaoyao'] })
    },
  })
}
if (directStoryCommand(import.meta.url)) await runMansion()
