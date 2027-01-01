import assert from 'node:assert/strict'
import { forestFights } from './miao-fights.mjs'
import { march, runMarch } from './miao-march.mjs'
import { gathering, runGathering } from './miao-pickups.mjs'
import { raptor } from './miao-raptor.mjs'
import { canopyRange } from './miao-treetops.mjs'
import { directStoryCommand } from './story-journey.mjs'

const entry = 'miao-bough'
export const bough = march(
  raptor,
  entry,
  '168',
  'bough',
  canopyRange,
  70,
  forestFights(192, [0]),
  [
    [3265, 'R2 U10 R14', [100, 9], [104, 6]],
    [3267, 'R1 U6 R3', [108, 0], [116, 7]],
  ],
  'down',
  ['D1', [116, 8], 'down'],
)
export const ginkgo = gathering(
  bough,
  entry,
  '168-ginkgo',
  'ginkgo',
  canopyRange,
  70,
  [[3315, 'D7 L9 D8 R3 D3', [110, 25], 'down', 38119, 38125, 74, 1, '得银杏子', 'remove']],
  ['U1', [110, 24], 'up'],
)
if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  assert([bough.fragment, ginkgo.fragment].includes(id))
  if (id === bough.fragment) await runMarch(bough, args)
  else await runGathering(ginkgo, args)
}
