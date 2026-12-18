import assert from 'node:assert/strict'
import test from 'node:test'
import { oppositeNightHallStride } from './inn-departure-compare.mjs'

test('023 night-hall foot phase switches uniformly without changing the route or standing poses', () => {
  const original = [
    [1568, 1504, 'right', 9],
    [1572, 1506, 'right', 11],
    [1576, 1508, 'right', 9],
    [1580, 1510, 'right', 10],
    [1584, 1512, 'right', 9],
    [1584, 1512, 'down', 0],
  ].map(([x, y, facing, frame]) => ({ asset: 2, position: [x, y], facing, frame }))
  const id = 'night-hall/party'
  const alternate = original.map((pose, index) => ({ ...pose, frame: [9, 10, 9, 11, 9, 0][index] }))
  assert(oppositeNightHallStride(id, original, alternate))
  assert(oppositeNightHallStride(id, alternate, original))
  assert(!oppositeNightHallStride(id, original, original))
  assert(!oppositeNightHallStride('night-hall/e56', original, alternate))
  assert(!oppositeNightHallStride('bedroom-night/party', original, alternate))
  assert(!oppositeNightHallStride(id, original, alternate.toSpliced(1, 1)))
  for (const [index, pose] of [
    [1, original[1]],
    [3, { ...alternate[3], position: [1579, 1510] }],
    [5, { ...alternate[5], facing: 'left', frame: 3 }],
  ]) {
    const changed = alternate.with(index, pose)
    assert(!oppositeNightHallStride(id, original, changed))
  }
})
