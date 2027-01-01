import assert from 'node:assert/strict'
import { forestFights } from './miao-fights.mjs'
import { march, runMarch } from './miao-march.mjs'
import { canopy, canopyRange } from './miao-treetops.mjs'
import { directStoryCommand } from './story-journey.mjs'

export const hollows = march(
  canopy,
  'miao-hollows',
  '162',
  'hollows',
  canopyRange,
  70,
  forestFights(192, [0]),
  [
    [3245, 'D7 L3', [138, 55], [133, 54]],
    [3247, 'D4 L12', [121, 58], [123, 66]],
    [3249, 'L4 D9 L5 U1 L2', [112, 74], [101, 61]],
    [null, 'R1 U3', [102, 58]],
  ],
  'up',
  ['D1', [102, 59], 'down'],
)

if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  assert.equal(id, hollows.fragment)
  await runMarch(hollows, args)
}
