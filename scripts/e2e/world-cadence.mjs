import assert from 'node:assert/strict'

// Absolute RAF timestamps can cross a binary precision boundary. Only a gap
// below one picosecond counts as an exact beat. A real 99.9 ms is still early.
// Recompute from the input delta, independently of the runtime and its output.
export function expectedWorldCadence({ before, dt, stepMs, frozen }) {
  assert.equal(stepMs, 100, 'world motion interval changed')
  if (frozen) return { step: false, accumulator: before.accumulator }
  const total = before.accumulator + dt
  const carry = total - stepMs
  if (Math.abs(carry) < 1e-9) return { step: true, accumulator: 0 }
  if (carry < 0) return { step: false, accumulator: total }
  return { step: true, accumulator: carry > stepMs ? 0 : carry }
}

export function verifyWorldCadence(story) {
  const beats = story.causes.filter((c) => c.phase === 'cadence')
  assert(beats.length, 'missing world cadence')
  for (const beat of beats) {
    const { step, accumulator } = expectedWorldCadence(beat)
    assert.deepEqual(
      beat.after,
      { tick: beat.before.tick + Number(step), accumulator },
      `world cadence at frame ${beat.clock.frameId}`,
    )
  }
}
