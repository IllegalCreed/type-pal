import assert from 'node:assert/strict'
import { compact } from './suzhou-world-draws.mjs'

// The same map is used for the plea and the farewell. Check every lit
// composite in draw order, including actors without a running script.
function tableau(rows, camera, actors, poses) {
  const frames = compact(rows, (q) => {
    const label = `${q.world.scene} draw ${q.id}`
    assert.deepEqual(q.world.camera, camera, label)
    assert.equal(q.cast.length, actors.length, label)
    assert.deepEqual(
      q.cast.map(({ id, asset, position, facing }) => [id, asset, ...position, facing]),
      actors.map(([id, asset, x, y, facing = 'down']) => [
        id,
        asset,
        x,
        y,
        typeof facing === 'function' ? facing(q) : facing,
      ]),
      label,
    )
    return q.cast.map((actor) => actor.frame)
  })
  assert.deepEqual(frames, poses, `${rows[0].world.scene} party and NPC gestures`)
}

export function memoryCast(first, pond, field, farewell) {
  tableau(
    first,
    [416, 1376],
    [
      ['party', 193, 576, 1488],
      ['e2850', 365, 528, 1512],
      ['e2849', 18, 496, 1528],
    ],
    [[12, 13, 12]],
  )
  tableau(
    pond,
    [928, 1312],
    [
      ['party', 361, 1088, 1424],
      ['e2852', 339, 1152, 1472],
    ],
    [
      [4, 10],
      [4, 9],
      [4, 10],
      [2, 10],
      [3, 10],
      [2, 10],
      [3, 11],
      [2, 12],
      [3, 13],
      [3, 14],
      [3, 15],
    ],
  )
  tableau(
    field,
    [720, 904],
    [
      ['party', 228, 880, 1016],
      ['e2853', 230, 912, 1032],
    ],
    [
      [16, 0],
      [17, 0],
      [18, 0],
      [19, 0],
    ],
  )
  tableau(
    farewell,
    [992, 1040],
    [
      ['e2851', 364, 1200, 1144],
      ['party', 2, 1152, 1152, (q) => (q.cast[1].frame === 9 ? 'right' : 'down')],
    ],
    [
      [0, 0],
      [1, 0],
      [1, 9],
    ],
  )
}
