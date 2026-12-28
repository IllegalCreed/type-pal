import assert from 'node:assert/strict'
import test from 'node:test'
import cave from '../../data/extracted/data/scene/44.json' with { type: 'json' }
import forest from '../../data/extracted/data/scene/139.json' with { type: 'json' }
import caveTiles from '../../data/extracted/data/tilemap/40.json' with { type: 'json' }
import map from '../../data/extracted/data/tilemap/129.json' with { type: 'json' }
import caveRoute from '../../projects/pal/content/scenes/s044.json' with { type: 'json' }
import route from '../../projects/pal/content/scenes/s139.json' with { type: 'json' }
import { tombSidestep } from './baihe-tomb-chase.mjs'
import { caveGround, pursuitFoot } from './suzhou-cave-ground.mjs'

test('118 excludes the blocked approach from both pursuit and contested landings', () => {
  // The player leaves [102,41] for [101,41]. One quarter step sideways
  // would put e2352 in the way, beyond the range of a pre-step encounter.
  const { x, y } = forest.eventObjects.find((a) => a.id === 2352)
  const { chase } = route.entities.find((a) => a.id === 'e2352').hostile
  const others = forest.eventObjects.filter((a) => a.id !== 2352)
  const wall = caveGround({ ...forest, eventObjects: others }, { 129: map })
  const tracker = tombSidestep('e2352')
  assert(!wall(932, 1138) && wall(944, 1144))
  assert.deepEqual(tracker.options(wall, [x, y], 3, chase), [])
  assert.deepEqual(tracker.move(wall, [x, y], 3, chase), [[928, 1136], 3])
  assert.deepEqual(tracker.move(wall, [x, y], 2, chase), [[932, 1134], 2])
})

test('033 recentres a blocked pursuit at the contact step, subject to occupancy', () => {
  const id = 'e711'
  const { chase } = caveRoute.entities.find((a) => a.id === id).hostile
  const wall = caveGround(cave, { 40: caveTiles })
  const tracker = tombSidestep(id)
  const start = [1256, 812],
    centre = [1248, 816]
  // On step 264 the party reaches [91,13]. Holding the fractional
  // foot here postpones contact by one step. A lateral probe cannot rebase.
  assert(wall(1240, 820))
  assert.deepEqual(pursuitFoot(wall, true, start, 0, chase), centre)
  assert.deepEqual(tracker.options(wall, start, 0, chase), [centre])
  assert.deepEqual(tracker.move(wall, start, 0, chase), [centre, 0])
  assert.equal(pursuitFoot(wall, false, start, 0, chase, 'side'), start)
  const occupied = (x, y, bodies) => wall(x, y) || (bodies && x === centre[0] && y === centre[1])
  assert.deepEqual(tracker.move(occupied, start, 0, chase), [start, 0])
})
