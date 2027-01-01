import assert from 'node:assert/strict'
import { forestFights } from './miao-fights.mjs'
import { march, runMarch } from './miao-march.mjs'
import { north } from './miao-north.mjs'
import { canopyRange } from './miao-treetops.mjs'
import { directStoryCommand } from './story-journey.mjs'

export const raptor = march(
  north,
  'miao-raptor',
  '167',
  'raptor',
  canopyRange,
  70,
  forestFights(192, [0]),
  [
    [3259, 'D8', [76, 11], [65, 6]],
    [3261, 'D2 L7', [58, 8], [77, 24]],
    [3263, 'U8', [77, 16], [84, 19]],
  ],
  'right',
  ['R1', [85, 19], 'right'],
)
raptor.walks[1].landingContact = 'e3311'

if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  assert.equal(id, raptor.fragment)
  await runMarch(raptor, args)
}
