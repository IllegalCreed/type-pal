import assert from 'node:assert/strict'
import { directStoryCommand } from './story-journey.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { fromCourt } from './yangzhou-street-route.mjs'
import { verdict } from './yangzhou-verdict.mjs'
import { branch, playVisits, point } from './yangzhou-visits.mjs'

export const exitGate = branch(verdict, {
  fragment: '081',
  name: 'yangzhou-exit-gate',
  endEvent: 'beyond-yangzhou-north-gate',
  track: 31,
  end: point('s105', 74, 60, 'up'),
  ranges: [
    [81, 1517, 1544, 84],
    [84, 1573, 1617, 80],
    [105, 1964, 1967, 95],
  ],
  legs: [
    ['at-the-desk', 'R2', [113, 15], '1518-desk', 's081', 'dialogue'],
    ['leave-court', 'L2 D16 R2 D18 L2 D7', [74, 42], 1517, 's084'],
    ['north-guards', `${fromCourt} U29 L12 U15`, [81, 1]],
    ['leave-yangzhou', 'U33', [74, 60], 1582, 's105'],
  ],
  visits: [
    {
      id: 'claim-reward',
      scene: 's081',
      leg: 0,
      owner: 1518,
      first: 15293,
      last: 15352,
      pages: 15,
      automatic: 1,
      face: 'right',
      touch: true,
    },
    {
      id: 'north-gate-pass',
      scene: 's084',
      leg: 2,
      owner: 1599,
      first: 14990,
      last: 14998,
      pages: 1,
      face: 'up',
    },
  ],
  step: ['U1', [74, 59], 'up'],
})
export function runExitGate(args = process.argv.slice(2), live) {
  return playVisits(exitGate, args, live, {
    async playLeg({ advance, control, page, engine, report }, i) {
      if (i !== 0) return false
      await advance('claim-reward', 13, 's081')
      // L15345 grants the cash before the timed L15348 notice.
      const notice = (shown) => {
        const { frames, dialogues } = window.__palacePresentation.read()
        const current = dialogues[frames.at(-1).dialogue] ?? []
        return (
          current.some((s) => s.slot === 'narration' && s.lines.join('') === '获得五千五百文钱') ===
          shown
        )
      }
      await page.waitForFunction(notice, true, { timeout: 5000 })
      report.reward = await readTravelKit(page, engine)
      await page.waitForFunction(notice, false, { timeout: 4000 })
      await advance('after-reward', 1, 's081')
      await control(point('s081', 113, 15, 'right'))
      return true
    },
    check({ before, reward, after }) {
      assert.deepEqual(reward, { ...before, money: before.money + 5500 })
      assert.deepEqual(after, reward)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runExitGate()
