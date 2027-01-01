import assert from 'node:assert/strict'
import test from 'node:test'
import { authoredMotionStep, verifyStoryMotion } from './story-motion-contract.mjs'
import { storyRuntime } from './story-runtime-test-fixture.mjs'

test('a cadence cannot borrow a frame id with a different observed clock', () => {
  const clock = {
    engine: 'reforge',
    frameId: 1,
    realNow: 90,
    now: 90,
    frozen: false,
    stepping: false,
  }
  const cadence = {
    phase: 'cadence',
    scene: 's005',
    sceneVisit: 1,
    order: 2,
    clock: { ...clock },
    frozen: false,
    dt: 0,
    stepMs: 100,
    before: { tick: 0, accumulator: 0 },
    after: { tick: 0, accumulator: 0 },
  }
  const causes = [{ phase: 'clock', scene: 's005', sceneVisit: 1, clock, order: 1 }, cadence]
  const check = () => verifyStoryMotion({ causes }, { slots: new Map(), dropped: [] }, [], () => [])
  assert.equal(check().length, 0)
  cadence.clock.frozen = true
  assert.throws(check, /cadence clock/)
})

test('a missing speed or direction cannot be supplied by an inherited property', () => {
  const origin = [10, 12, 2]
  assert.throws(
    () =>
      authoredMotionStep(origin, {
        kind: 'moveEntity',
        to: { col: 10, row: 14, height: 2 },
        speed: 'constructor',
      }),
    /unclassified authored motion speed/,
  )
  assert.throws(
    () => authoredMotionStep(origin, { kind: 'stepEntity', dir: 'constructor' }),
    /unclassified step direction/,
  )
})

test('scripted strides follow the projected line at each speed, changing height only on arrival', async (t) => {
  const server = await storyRuntime(t)
  const { walkTick } = await server.ssrLoadModule('/src/entity-walk.ts')
  const vector = (p) => [p.col, p.row, p.height]
  for (const speed of ['slow', 'normal', 'fast', 'run']) {
    let from = { col: 10, row: 12, height: 2 },
      to = { col: 11.25, row: 11.75, height: 1 }
    for (let i = 0; i < 20; i++) {
      const actual = walkTick(from, to, speed),
        proof = authoredMotionStep(vector(from), { kind: 'moveEntity', to, speed })
      assert.deepEqual(proof, {
        to: vector(actual.pos),
        facing: actual.facing,
        arrived: actual.done,
      })
      from = actual.pos
      if (actual.done) break
    }
    assert.deepEqual(from, to)
  }
})

test('an oblique party walk exhausts the short projected axis before finishing the long one', async (t) => {
  const server = await storyRuntime(t)
  const { partyWalkTick, walkTick } = await server.ssrLoadModule('/src/entity-walk.ts')
  // L25703. Move 48 pixels west and 8 south, at most (8,4) per world beat.
  const to = { col: 75, row: 13, height: 0 }
  let from = { col: 76, row: 11, height: 0 }
  const poses = [
    [76, 11.5],
    [76, 12],
    [75.75, 12.25],
    [75.5, 12.5],
    [75.25, 12.75],
    [75, 13],
  ]
  assert.notDeepEqual(walkTick(from, to, 'fast').pos, { col: 76, row: 11.5, height: 0 })
  for (const [i, [col, row]] of poses.entries()) {
    const command = { kind: 'moveParty', speed: 'fast', to }
    const actual = partyWalkTick(from, to, command.speed)
    const proof = authoredMotionStep([from.col, from.row, from.height], command)
    const done = i === poses.length - 1
    assert.deepEqual(actual, { pos: { col, row, height: 0 }, facing: 'down', done })
    assert.deepEqual(proof, { to: [col, row, 0], facing: 'down', arrived: done })
    from = actual.pos
  }
})
