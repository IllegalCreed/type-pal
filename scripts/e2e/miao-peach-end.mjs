import assert from 'node:assert/strict'
import { jewel } from './miao-peach-jewel.mjs'
import { driver, footRange, road, woods } from './miao-peach-road.mjs'
import { empty, runWood, taoist } from './miao-peach-taoist.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { point } from './yangzhou-visits.mjs'

const entry = 'miao-peach-end'
const forest = point('s186', 108, 32, 'down')
export const earth = jewel(
  taoist,
  entry,
  '219',
  'earth-pearl',
  56,
  [empty, footRange],
  forest,
  ['R1', [109, 32], 'right'],
  '267',
  0,
)
export const footpath = road(
  earth,
  entry,
  '220',
  'footpath',
  70,
  [footRange],
  [['approach-lingshan', 'R12 U7 R2 U18', [122, 7]]],
  point('s186', 122, 7, 'up'),
  ['D1', [122, 8], 'down'],
)
const gone = road(
  taoist,
  entry,
  '218-gone',
  'village-gone',
  56,
  [empty, woods],
  [
    ['vacant-village', 'R8 D10 R30 D1', [62, 3], 2983, 's180'],
    ['return-to-silence', 'L2', [148, 59], 2960, 's182'],
  ],
  point('s182', 148, 59, 'left'),
  ['L1', [147, 59], 'left'],
)
const returnToForest = road(
  earth,
  entry,
  '219-return',
  'peach-revisit',
  70,
  [footRange, woods],
  [
    ['cleared-mist', 'L3', [158, 54], 3133, 's180'],
    ['forest-again', 'R3', [108, 32], 2959, 's186'],
  ],
  point('s186', 108, 32, 'right'),
  ['R1', [109, 32], 'right'],
)
export const peachEnd = [[taoist, runWood], driver(earth), driver(footpath)]
export const endRoutes = [...peachEnd, driver(gone), driver(returnToForest)]
if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  const [spec, run] = endRoutes.find(([s]) => s.fragment === id) ?? []
  assert(spec)
  await run(spec, args)
}
