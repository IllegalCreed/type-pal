import assert from 'node:assert/strict'
import { forestFights } from './miao-fights.mjs'
import { march, runMarch } from './miao-march.mjs'
import { secondGift } from './miao-second-gift.mjs'
import { canopyRange } from './miao-treetops.mjs'
import { directStoryCommand } from './story-journey.mjs'

export const twig = march(
  secondGift,
  'miao-twig',
  '175',
  'twig',
  canopyRange,
  70,
  forestFights(192, [0]),
  [
    [3291, 'U3', [64, 16], [57, 13]],
    [3293, 'L5 D17 L4 D4 L3', [45, 34], [35, 22]],
    [3295, 'U11', [35, 11], [28, 8]],
  ],
  'left',
  ['L1', [27, 8], 'left'],
)
if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  assert.equal(id, twig.fragment)
  await runMarch(twig, args)
}
