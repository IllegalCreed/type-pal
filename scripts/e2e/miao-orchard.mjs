import assert from 'node:assert/strict'
import { forestFights } from './miao-fights.mjs'
import { firstGift } from './miao-first-gift.mjs'
import { march, runMarch } from './miao-march.mjs'
import { north } from './miao-north.mjs'
import { gathering, runGathering } from './miao-pickups.mjs'
import { canopyRange } from './miao-treetops.mjs'
import { directStoryCommand } from './story-journey.mjs'

// The post-offering fork can turn back through the reverse passage with
// e3307 still retired. Neither the pickups nor its cooldown enter the spine.
const entry = 'miao-orchard'
export const backtrack = march(
  firstGift,
  entry,
  '163-backtrack',
  'backtrack',
  canopyRange,
  70,
  forestFights(192, [0]),
  [[3250, 'D5', [102, 63], [114, 74]]],
  'right',
  ['D1', [114, 75], 'down'],
)

export const orchard = gathering(
  backtrack,
  entry,
  '163-orchard',
  'orchard',
  canopyRange,
  70,
  [
    [3312, 'D6 L6 D4 L3', [105, 84], 'left', 38175, 38181, 73, 1, '摘得玉菩提', 'remove'],
    [3313, 'L2 D2', [103, 86], 'down', 38189, 38195, 107, 1, '得灵山仙芝', 'remove'],
  ],
  ['R1', [104, 86], 'right'],
)

export const amber = gathering(
  north,
  entry,
  '166-amber',
  'amber',
  canopyRange,
  70,
  [[3316, 'D3 U1', [76, 5], 'up', 38112, 38118, 106, 1, '摘得龙涎草', 'remove']],
  ['U1', [76, 4], 'up'],
)

export const canopyBranches = [backtrack, orchard, amber]

if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  const spec = canopyBranches.find((s) => s.fragment === id)
  assert(spec)
  if (spec === backtrack) await runMarch(spec, args)
  else await runGathering(spec, args)
}
