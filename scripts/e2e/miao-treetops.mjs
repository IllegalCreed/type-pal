import assert from 'node:assert/strict'
import { playCapital } from './capital-quay.mjs'
import { forestEntry, woodland } from './miao-road.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

export const canopyRange = [192, 3244, 3317, 151]
export const canopy = {
  ...branch(woodland, {
    fragment: '161',
    name: 'miao-treetops',
    endEvent: 'below-the-hollows',
    track: 70,
    ranges: [forestEntry, canopyRange],
    visits: [],
    legs: [['find-the-hollows', 'L6 D7 L10 D30 L2 D2 L19 U3 L1', [141, 48], 3132, 's192']],
    end: point('s192', 141, 48, 'down'),
    step: ['D1', [141, 49], 'down'],
  }),
  traceConfig: 'scripts/e2e/miao-canopy.config.mts',
}
export function runTreetops(spec, args, live) {
  assert.equal(spec, canopy)
  return playCapital(spec, args, live)
}
if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  assert.equal(id, canopy.fragment)
  await runTreetops(canopy, args)
}
