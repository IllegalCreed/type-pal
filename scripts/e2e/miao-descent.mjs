import assert from 'node:assert/strict'
import { forestFights } from './miao-fights.mjs'
import { march, runMarch } from './miao-march.mjs'
import { gathering, runGathering } from './miao-pickups.mjs'
import { secondLift } from './miao-second-flight.mjs'
import { canopyRange } from './miao-treetops.mjs'
import { directStoryCommand } from './story-journey.mjs'

const entry = 'miao-descent'
function cross(parent, id, name, legs, face, step) {
  return march(parent, entry, id, name, canopyRange, 70, forestFights(192, [0]), legs, face, step)
}

export const descent = cross(
  secondLift,
  '170',
  'descent',
  [
    [3273, 'R1 U5', [55, -20], [63, -8]],
    [3275, 'D1 L11 D8 L13', [39, 1], [94, 60]],
  ],
  'down',
  ['D1', [94, 61], 'down'],
)

export const lower = cross(
  descent,
  '171',
  'lower',
  [
    [3277, 'D5 L3', [91, 65], [93, 71]],
    [3279, 'D5 L6', [87, 76], [83, 69]],
  ],
  'up',
  ['R1', [84, 69], 'right'],
)
lower.walks[0].landingContact = 'e3306'
export const trialFruit = gathering(
  lower,
  entry,
  '171-trial-fruit',
  'trial-fruit',
  canopyRange,
  70,
  [[3314, 'R1 U17 R10', [94, 52], 'right', 38140, 38146, 112, 1, '获得试炼果', 'remove']],
  ['L1', [93, 52], 'left'],
)

export const roots = cross(
  lower,
  '172',
  'roots',
  [
    [3281, 'R1 U17 R12 U4', [96, 48], [93, 41]],
    [3283, 'R3 U2 R1', [97, 39], [90, 31]],
    [3285, 'D3 L6', [84, 34], [85, 41]],
  ],
  'left',
  ['L1', [84, 41], 'left'],
)

// Stop before the slow pursuer can reach a committed stride. No step
// during the encounter, and no unplanned correction after the settlement.
export const family = cross(
  roots,
  '173',
  'family',
  [
    [null, 'L10', [75, 41]],
    [3287, 'L8', [67, 41], [79, 59]],
    [3289, 'D1 L6 U1 L3', [70, 59], [62, 48]],
    [null, 'U13 R2 U16', [64, 19]],
  ],
  'up',
  ['D1', [64, 20], 'down'],
)
family.walks[0].landingContact = 'e3309'

export const descentRoute = [descent, lower, trialFruit, roots, family]
if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  const spec = descentRoute.find((x) => x.fragment === id)
  assert(spec)
  if (spec === trialFruit) await runGathering(spec, args)
  else await runMarch(spec, args)
}
