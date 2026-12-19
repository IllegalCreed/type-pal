import assert from 'node:assert/strict'
import { test } from 'node:test'
import { battleEvents, bindBattleSounds, verifyEntryBands } from './suzhou-battle-contract.mjs'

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

test('each of the six reveal bands belongs to the transition before the command menu', () => {
  const source = { order: 1, atMs: 10, pixels: [10, 11, 12, 13, 14, 15] }
  const end = { order: 9, atMs: 500, pixels: [20, 21, 22, 23, 24, 25] }
  const menu = { order: 10, atMs: 510 }
  // Per-lane digests stand in for the native observer. Each row is the
  // complete submitted picture at one step, including the unchanged lanes.
  const rows = [
    [10, 11, 12, 13, 14, 15],
    [20, 11, 12, 13, 14, 15],
    [20, 11, 12, 23, 14, 15],
    [20, 21, 12, 23, 14, 15],
    [20, 21, 12, 23, 14, 25],
    [20, 21, 22, 23, 14, 25],
    [20, 21, 22, 23, 24, 25],
  ].map((pixels, band) => ({ band, pixels, order: 2 + band, atMs: 20 + 60 * band }))
  const check = (bands, complete = end) =>
    verifyEntryBands(
      (kind) => (kind === 'entry-band' ? bands : []),
      (kind) => ({ 'entry-source': source, 'entry-complete': complete })[kind],
      menu,
    )
  assert.equal(check(rows), source)
  assert.throws(() => check(rows.with(6, { ...rows[6], order: 11 })), /battle reveal order/)
  assert.throws(() => check(rows.with(4, { ...rows[4], atMs: 199 })), /battle reveal order/)
  assert.throws(() => check(rows, { ...end, pixels: [...end.pixels, 26] }), /six lanes/)
  assert.throws(() => check(rows.with(2, { ...rows[2], pixels: rows[1].pixels })), /reveal band 2/)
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
