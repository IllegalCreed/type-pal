import assert from 'node:assert/strict'
import { directStoryCommand } from './story-journey.mjs'
import { askKey, branch, playVisits, point } from './yangzhou-visits.mjs'
import { well } from './yangzhou-well.mjs'

const released = point('s084', 74, 42, 'down')
export const trial = {
  ...branch(well, {
    fragment: '078',
    name: 'yangzhou-trial',
    endEvent: 'li-released-alone',
    track: 81,
    end: released,
    ranges: [
      [92, 1688, 1722, 85],
      [81, 1517, 1544, 84],
      [84, 1573, 1617, 80],
    ],
    legs: [['recover-gourd', 'U7 L1 U12', [122, 70], 1690, 's092', 'ready', released]],
    visits: [],
    step: ['D1', [74, 43], 'down'],
  }),
  visits: [
    {
      id: 'recover-gourd',
      scene: 's092',
      owner: 1690,
      leg: 0,
      first: 14318,
      last: 14330,
      pages: 1,
    },
    { id: 'under-arrest', scene: 's084', owner: 1690, leg: 0, first: 14553, last: 14576, pages: 2 },
    {
      id: 'in-court',
      scene: 's081',
      owner: 1690,
      leg: 0,
      first: 14343,
      last: 14486,
      pages: 21,
      automatic: 1,
    },
    { id: 'plead', scene: 's081', owner: 1690, leg: 0, first: 14487, last: 14551, pages: 11 },
  ],
}

async function confess({ page, report, until, press, capture }) {
  const read = () => page.evaluate(() => window.__sideStoryUi.readChoice())
  const show = async ({ atMs }) => {
    if (capture) await page.waitForFunction((t) => performance.now() >= t + 460, atMs)
  }
  const question = { id: 'confess' }
  report.choices = [question]
  question.default = await until(
    read,
    (v) => v.id === 1 && v.selectedYes === false,
    'L14486 defaults to No',
    6000,
  )
  await show(question.default)
  await press('ArrowRight', 'select Yes')
  question.selected = await until(
    read,
    (v) => v.id === question.default.id && v.selectedYes === true,
    'select Yes at L14486',
  )
  await show(question.selected)
  question.atMs = await page.evaluate(() => performance.now())
  await press('Enter', 'answer confess')
}
export function runTrial(args = process.argv.slice(2), live) {
  return playVisits(trial, args, live, {
    async playLeg(ctx) {
      const { engine, control, press, advance, page, report } = ctx
      await control(point('s092', 122, 70, 'up'))
      await press(askKey(engine), 'ask e1690')
      await advance('recover-gourd', 1, 's092')
      await advance('under-arrest', 2, 's084')
      // L14461 jumps over the refusal, L14485 remains painted behind
      // the choice. Neither the prompt nor the choice takes a page confirm.
      await advance('in-court', 20, 's081')
      await confess(ctx)
      await advance('plead', 11, 's081')
      await control(released)
      report.choices[0].endedAt = await page.evaluate(() => performance.now())
      await page.evaluate(() => window.__sideStoryUi.finishChoice())
      return true
    },
    check({ before, after }) {
      assert.deepEqual(before.party, ['lin-yueru', 'li-xiaoyao'])
      assert.deepEqual(after, { ...before, party: ['li-xiaoyao'] })
    },
  })
}
if (directStoryCommand(import.meta.url)) await runTrial()
