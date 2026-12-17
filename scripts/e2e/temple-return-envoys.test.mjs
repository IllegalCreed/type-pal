import assert from 'node:assert/strict'
import test from 'node:test'
import { verifyEnvoyExitLanding, verifyEnvoyWaitFrames } from './temple-return-envoys.mjs'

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
    worldRenders: clocks.map((now, index) => ({
      scene: 's007',
      atMs: now + 1,
      causalFrame: { now },
      order: index * 4 + 2,
      tick: Math.floor(now / 100),
    })),
  }
  const check = (sequence, steps) =>
    verifyEnvoyWaitFrames(
      {
        worlds,
        frames: sequence.map((world, id) => ({ id, world, painted: true, atMs: clocks[id] + 2 })),
      },
      trace,
      { clock: { now: 0 }, atMs: 0 },
      500,
      steps,
    )
  const onTime = [0, 0, 1, 1, 1, 2, 3, 4]
  const good = check(onTime)
  assert.equal(good.issue, null)
  assert.deepEqual(
    good.draws.map((d) => d.clock),
    [100.1, 200, 300.1, 400],
  )
  // Both sequences eventually reach the exact same footpoints and sprite frames.
  const late = check([0, 0, 0, 0, 1, 2, 3, 4])
  assert(late.issue, 'the first late pair must be flagged')
  assert.equal(late.issue.beat, 1)
  assert.equal(late.issue.clock, 133.3)

  // The Reforge caller also has the native movement events. A correct-looking
  // pair submitted before its own movement or on a different tick cannot qualify.
  const steps = [
    { order: 9, tick: 1 },
    { order: 21, tick: 2 },
    { order: 25, tick: 3 },
    { order: 29, tick: 4 },
  ]
  assert.deepEqual(check(onTime, steps), good)
  for (const first of [
    { order: 11, tick: 1 },
    { order: 9, tick: 0 },
  ]) {
    const { issue } = check(onTime, [first, ...steps.slice(1)])
    assert(issue, 'a matching draw must belong to the movement it claims')
    assert.deepEqual([issue.beat, issue.frame], [1, 2])
  }
})

test('the source landing must paint both envoys before hiding them', () => {
  const player = { atMs: 100, state: { position: [1456, 952] } }
  const hides = [
    { order: 10, atMs: 110 },
    { order: 11, atMs: 112 },
  ]
  const cast = [
    { id: 'party', position: [1456, 952], facing: 'right', frame: 9, asset: 2 },
    { id: 'e171', position: [1476, 930], facing: 'right', frame: 10, asset: 423 },
    { id: 'e172', position: [1512, 948], facing: 'right', frame: 10, asset: 443 },
  ]
  const presentation = {
    engine: 'game',
    worlds: [
      { scene: 's007', camera: [1296, 840], cast: cast.slice(0, 2) },
      { scene: 's007', camera: [1296, 840], cast },
    ],
    pixels: [20, 0].map((luma) => Buffer.alloc(64 * 40, luma).toString('base64')),
    dialogues: [[]],
    frames: [
      { id: 0, atMs: 102, world: 1, painted: true, pixels: 0, dialogue: 0, effects: {} },
      { id: 1, atMs: 107, world: 1, painted: true, pixels: 0, dialogue: 0, effects: {} },
      { id: 2, atMs: 120, world: 0, painted: false, pixels: 1, dialogue: 0, effects: {} },
    ],
  }
  const landing = verifyEnvoyExitLanding(presentation, player, hides)
  assert.deepEqual(landing.findings, [])
  assert.deepEqual([landing.frame, landing.blackout], [0, 2])
  presentation.frames[0].world = 0
  const bad = verifyEnvoyExitLanding(presentation, player, hides)
  assert.equal(bad.frame, 0)
  assert.deepEqual(
    bad.findings.map(({ issue, id }) => [issue, id]),
    [['envoy-missing-or-wrong-on-first-source-landing', 'e172']],
  )
  presentation.frames[0].world = 1
  hides[0].atMs = 101
  assert.deepEqual(
    verifyEnvoyExitLanding(presentation, player, hides).findings.map(({ issue }) => issue),
    ['envoy-source-landing-hide-blackout-order'],
  )
})
