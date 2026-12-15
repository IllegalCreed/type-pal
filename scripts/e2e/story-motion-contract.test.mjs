import assert from 'node:assert/strict'
import test from 'node:test'
import { authoredMotionStep, verifyStoryMotion } from './story-motion-contract.mjs'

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
