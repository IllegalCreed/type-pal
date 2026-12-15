import assert from 'node:assert/strict'
import test from 'node:test'
import {
  verifyOpeningMotionCadence,
  verifyReforgeWorldPaintInterval,
} from './opening-hold-intent.mjs'

function paintInterval() {
  const causes = [],
    worldRenders = []
  for (const [frameId, now] of [
    [1, 500],
    [2, 516],
  ]) {
    const clock = { engine: 'reforge', frameId, now, realNow: now, frozen: false, stepping: false }
    causes.push({ phase: 'clock', order: 3 * frameId, clock })
    worldRenders.push({
      scene: 's001',
      sceneVisit: 1,
      order: 3 * frameId + 2,
      atMs: now + 1,
      causalFrame: { ...clock },
    })
  }
  return { causes, worldRenders }
}

test('an increasing gameplay clock cannot prove that the actual world paints are in order', () => {
  const trace = paintInterval()
  const [a, b] = trace.worldRenders
  assert.deepEqual(verifyReforgeWorldPaintInterval(trace, a, b), {
    frames: 2,
    activeMs: 16,
    drawMs: 16,
  })
  a.atMs = b.atMs + 1
  assert.throws(() => verifyReforgeWorldPaintInterval(trace, a, b), /world paint clock/)
})

test('movement cadence must use the observed frame clock, even when its number matches', () => {
  const { causes, worldRenders } = paintInterval()
  const cadence = {
    phase: 'cadence',
    order: 7,
    clock: { ...causes[1].clock },
    dt: 16,
    frozen: false,
    stepMs: 100,
    before: { tick: 3, accumulator: 30 },
    after: { tick: 3, accumulator: 46 },
  }
  causes.push(cadence)
  const verify = () => verifyOpeningMotionCadence(causes, worldRenders, [], 5, 8)
  assert.deepEqual(verify(), { fromOrder: 5, throughOrder: 8, steps: 0, frames: 1 })
  cadence.clock.frozen = true
  assert.throws(verify, /cadence clock/)
})
