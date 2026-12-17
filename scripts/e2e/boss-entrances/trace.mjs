import assert from 'node:assert/strict'
import { createSeedableRng } from '../../../packages/game/src/core/rng.ts'
import { observesForeground } from './scenarios.mjs'

export function verifyBossTrace(raw, engine, spec) {
  assert.equal(raw.engine, engine)
  assert.equal(raw.overflow, false)
  assert.deepEqual(raw.errors, [])
  assert.equal(raw.seed, spec.seed)
  const game = engine === 'game'
  const events = raw.events
  assert(events.length > 0)
  const resources = raw.resources ?? []
  if (observesForeground(spec)) {
    assert(resources.length > 0, 'actual decoded sprites')
    const orders = new Set(resources.map(({ order }) => order))
    for (const [index, { kind, seq, width, height, pixels, opaque }] of resources.entries()) {
      assert.equal(kind, 'sprite-frame')
      assert.equal(seq, index, 'sprite sequence')
      assert(
        width > 0 &&
          height > 0 &&
          pixels.length === width * height &&
          opaque.length === pixels.length,
      )
    }
    for (const { actors } of events.filter(({ kind }) => kind === 'world-drawn'))
      assert(
        Object.values(actors).every(({ resource }) => orders.has(resource)),
        'missing draw receipt',
      )
  }
  assert(
    events.every(({ seq }, i) => seq === i),
    'truncated event stream',
  )
  const nativeOrder = [...events, ...resources].sort((left, right) => left.order - right.order)
  assert(
    nativeOrder.every(
      ({ order, atMs }, i) =>
        order === i && Number.isFinite(atMs) && (i === 0 || atMs >= nativeOrder[i - 1].atMs),
    ),
    'unbound or out-of-order native evidence',
  )
  assertBossDraws(events, game, spec.seed)
  return events
}

export function assertBossDraws(events, game, seed) {
  // Each native launch restarts the seeded generator, including the two palace battles.
  let random
  let draws = 0
  for (const [index, event] of events.entries()) {
    if (event.kind === 'script-op' && (game ? event.opcode === 7 : event.op === 'startBattle')) {
      if (random) assert(draws > 0, 'missing boss random draws')
      random = createSeedableRng(seed)
      draws = 0
    } else if (event.kind === 'rng') {
      assert(random, 'random draw before battle launch')
      draws++
      assert.equal(event.value, random.next(), `boss seeded draw ${draws}`)
    } else if (event.kind === 'drop-sample') {
      const previous = events[index - 1]
      assert(
        previous?.kind === 'rng' && previous.value === event.value,
        'drop has no matching random draw',
      )
    }
  }
  assert(draws > 0, 'missing boss random draws')
}
