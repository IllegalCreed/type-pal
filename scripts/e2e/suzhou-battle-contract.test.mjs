import assert from 'node:assert/strict'
import { test } from 'node:test'
import { battleEvents, bindBattleSounds } from './suzhou-battle-contract.mjs'

test('one recording must replay the Suzhou seed through the last observed draw', () => {
  // The first two values from the 025 Reforge recording, before comparing with Game.
  const first = { kind: 'rng', value: 0.9236361971125007 }
  const second = { kind: 'rng', value: 0.33304587937891483 }
  const visit = {
    engine: 'reforge',
    overflow: false,
    errors: [],
    seed: 4,
    events: [first, second],
  }
  const read = (recording) => battleEvents(recording, 'reforge').of('rng')
  assert.deepEqual(read(visit), [first, second])
  assert.throws(() => read({ ...visit, seed: 5 }), /battle seed/)
  assert.throws(() => read({ ...visit, events: [first, first] }), /battle draw 2/)
})

// The visit starts at contact. Even a replay skipped by the mixer has its own cue.
const request = { kind: 'sfx-request', cue: 1, asset: 409, order: 1, atMs: 100 }
const start = {
  kind: 'sfx-start',
  cue: 1,
  asset: 409,
  order: 2,
  atMs: 100,
  context: 'running',
  frames: 39510,
}

test('a suppressed repeat keeps its own request number without a second start', () => {
  const repeat = { ...request, cue: 2, order: 3, atMs: 850 }
  const { requests, sounds } = bindBattleSounds([request, start, repeat])
  assert.deepEqual(
    requests.map((event) => event.cue),
    [1, 2],
  )
  assert.deepEqual(
    sounds.map((event) => event.cue),
    [1],
  )
  assert.throws(() => bindBattleSounds([request, start, { ...repeat, cue: 1 }]), /sound request 2/)
})

test('a native start must follow its request in the stream and on the clock', () => {
  const early = { ...start, order: 0 }
  assert.throws(() => bindBattleSounds([early, request]), /sound start before request 1/)
  assert.throws(() => bindBattleSounds([request, early]), /sound event order/)
  assert.throws(() => bindBattleSounds([request, { ...start, atMs: 99 }]), /sound event time/)
})

test('the same cue cannot start a different sound or play twice', () => {
  assert.throws(() => bindBattleSounds([request, { ...start, asset: 16 }]), /sound asset for cue 1/)
  assert.throws(
    () => bindBattleSounds([request, start, { ...start, order: 3 }]),
    /duplicate sound start 1/,
  )
})
