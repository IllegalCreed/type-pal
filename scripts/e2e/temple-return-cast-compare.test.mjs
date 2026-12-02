import assert from 'node:assert/strict'
import test from 'node:test'
import { verifyEnvoyWaitFrames } from './temple-return-cast-compare.mjs'

test('an otherwise complete envoy walk fails if a submitted frame misses its local deadline', () => {
  // Original L_3967 and L_3969. One participant moves on each of four successive updates.
  const poses = [
    [
      [1456, 920, 'left', 3],
      [1492, 938, 'down', 0],
    ],
    [
      [1456, 920, 'left', 3],
      [1496, 940, 'right', 10],
    ],
    [
      [1460, 922, 'right', 10],
      [1496, 940, 'right', 10],
    ],
    [
      [1460, 922, 'right', 10],
      [1500, 942, 'right', 9],
    ],
    [
      [1464, 924, 'right', 9],
      [1500, 942, 'right', 9],
    ],
  ]
  const worlds = poses.map((pair) => ({
    scene: 's007',
    cast: pair.map(([x, y, facing, frame], i) => ({
      id: ['e171', 'e172'][i],
      position: [x, y],
      facing,
      frame,
    })),
  }))
  const clocks = [0, 83.3, 100.1, 133.3, 166.6, 200, 300.1, 400]
  const trace = {
    worldRenders: clocks.map((now) => ({ scene: 's007', atMs: now + 1, causalFrame: { now } })),
  }
  const check = (sequence) =>
    verifyEnvoyWaitFrames(
      {
        worlds,
        frames: sequence.map((world, id) => ({ id, world, painted: true, atMs: clocks[id] + 2 })),
      },
      trace,
      { clock: { now: 0 }, atMs: 0 },
      500,
    )
  const good = check([0, 0, 1, 1, 1, 2, 3, 4])
  assert.equal(good.issue, null)
  assert.deepEqual(
    good.draws.map((d) => d.clock),
    [100.1, 200, 300.1, 400],
  )
  // Both sequences eventually reach the exact same footpoints and sprite frames.
  const late = check([0, 0, 0, 0, 1, 2, 3, 4])
  assert.equal(late.issue.beat, 1)
  assert.equal(late.issue.clock, 133.3)
})
