import assert from 'node:assert/strict'
import { directStoryCommand } from './story-journey.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { roof } from './yangzhou-roof.mjs'
import { askKey, branch, playVisits, point } from './yangzhou-visits.mjs'

export const pickup = branch(roof, {
  fragment: '073',
  name: 'yangzhou-pickup',
  endEvent: 'bundle-back-at-inn',
  end: point('s093', 82, 31, 'up'),
  ranges: [
    [86, 1624, 1634, 93],
    [84, 1573, 1617, 80],
    [82, 1545, 1569, 79],
    [93, 1723, 1759, 86],
  ],
  legs: [
    ['find-bundle', 'U11', [58, -23], 1630],
    ['descend-to-street', 'R12 D10 R17 D5 R2', [95, -6], 1625, 's084'],
    ['back-to-market', 'D13 L9 D7 L49 D3 L8', [79, -28], 1573, 's082'],
    ['back-to-inn', 'L8 D41 L14 U4', [82, 31], 1547, 's093'],
  ],
  visits: [{ scene: 's086', owner: 1630, leg: 0, pages: 1, first: 14041, last: 14046 }],
  step: ['U1', [82, 30], 'up'],
})
export function runPickup(args = process.argv.slice(2), live) {
  return playVisits(pickup, args, live, {
    async playLeg({ engine, press, control, page, report }, i) {
      if (i !== 0) return true
      const at = point('s086', 58, -23, 'up')
      assert(!report.before.inventory['271'])
      await control(at)
      await press(askKey(engine), 'pick up e1630')
      // L14043 is timed. Do not acknowledge the notice or load the next scene
      // until it clears and L14045 has actually granted the cloth bundle.
      await page.waitForFunction(
        () => {
          const { frames, dialogues } = window.__palacePresentation.read()
          return dialogues[frames.at(-1).dialogue]?.some(
            (s) => s.slot === 'narration' && s.lines.join('') === '拾起布包',
          )
        },
        undefined,
        { timeout: 5000 },
      )
      await page.waitForFunction(
        () => {
          const { frames, dialogues } = window.__palacePresentation.read()
          return !dialogues[frames.at(-1).dialogue]?.length
        },
        undefined,
        { timeout: 4000 },
      )
      await control(at)
      report.picked = await readTravelKit(page, engine)
      assert.equal(report.picked.inventory['271'], 1)
      return true
    },
    check({ before, picked, after }) {
      assert.deepEqual(picked, { ...before, inventory: { ...before.inventory, 271: 1 } })
      assert.deepEqual(after, picked)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runPickup()
