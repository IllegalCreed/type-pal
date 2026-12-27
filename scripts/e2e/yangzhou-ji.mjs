import assert from 'node:assert/strict'
import { directStoryCommand } from './story-journey.mjs'
import { mansion } from './yangzhou-mansion.mjs'
import { branch, playVisits, point } from './yangzhou-visits.mjs'

// The L14020 continuation only exists between the argument and going
// outside. It must not consume the main route's exit from the mansion.
assert.deepEqual(mansion.end, point('s089', 102, 38, 'down'))
export const ji = branch(mansion, {
  fragment: '075-ji',
  name: 'yangzhou-ji',
  endEvent: 'ji-teases-xiaoyao',
  ranges: [[89, 1648, 1661, 82]],
  legs: [['back-to-ji', 'U1', [102, 37]]],
  visits: [
    {
      id: 'ji-teases',
      owner: 1650,
      first: 14020,
      last: 14023,
      scene: 's089',
      leg: 0,
      face: 'up',
      pages: 1,
    },
  ],
  end: point('s089', 102, 37, 'up'),
  step: ['D1', [102, 38], 'down'],
})
export function runJi(args = process.argv.slice(2), live) {
  return playVisits(ji, args, live, {
    check({ before, after }) {
      assert.deepEqual(before, after)
      assert.deepEqual(before.party, ['li-xiaoyao'])
    },
  })
}
if (directStoryCommand(import.meta.url)) await runJi()
