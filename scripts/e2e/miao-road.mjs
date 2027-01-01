import assert from 'node:assert/strict'
import { playCapital } from './capital-quay.mjs'
import { home, porch } from './miao-home.mjs'
import { gathering, runGathering } from './miao-pickups.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const entry = 'miao-road'
export const bananas = gathering(
  home,
  entry,
  '159',
  'bananas',
  porch,
  70,
  [[2931, 'L5 D4', [84, 4], 'down', 25980, 25985, 291, 2, '摘得两支香蕉']],
  ['R1', [85, 4], 'right'],
)

export const forestEntry = [186, 3130, 3149, 150]
export const woodland = {
  ...branch(bananas, {
    fragment: '160',
    name: 'miao-woodland',
    endEvent: 'forest-junction',
    track: 70,
    ranges: [porch, forestEntry],
    visits: [],
    legs: [['descend-to-junction', 'R7 D37 L12 D6 L11', [129, 16], 2915, 's186']],
    end: point('s186', 129, 16, 'left'),
    step: ['L1', [128, 16], 'left'],
  }),
  entry,
}
export const journeys = [bananas, woodland]
export function runRoad(spec, args, live) {
  assert(journeys.includes(spec))
  if (spec === bananas) return runGathering(spec, args, live)
  return playCapital(spec, args, live)
}
if (directStoryCommand(import.meta.url)) {
  const [fragment, ...args] = process.argv.slice(2)
  await runRoad(
    journeys.find((t) => t.fragment === fragment),
    args,
  )
}
