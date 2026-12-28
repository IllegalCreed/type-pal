import assert from 'node:assert/strict'
import { test } from 'node:test'
import { battleEvents, bindBattleSounds, defeatedNotices } from './suzhou-battle-contract.mjs'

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

test('a defeated enemy owns its drop notice on the recorded side of the victory commit', () => {
  // 033, first drop at e727. Game draws after the slot closes. Reforge
  // has already recorded victory when its defeated script starts.
  const slot = { id: 'enemy-404', slot: 0 }
  const start = { ...slot, kind: 'defeated-script-start' }
  const end = { ...slot, kind: 'defeated-script-end' }
  const note = { kind: 'defeated-note-drawn', text: '得到蜂王蜜' }
  const reward = { ...note, kind: 'reward-note-drawn' }
  const won = { kind: 'battle-finished' }
  const read = (engine, rows, hashes = {}) => {
    const events = rows.map((e, order) => ({ ...e, order }))
    const { of, one } = battleEvents(
      { engine, events, seed: 4, errors: [], overflow: false },
      engine,
    )
    return defeatedNotices({ engine, hashes }, of, one('battle-finished'))
  }
  const previous = {
    'scripts/e2e/boss-entrances/observe.mjs':
      'd65970e375ee20e82a92deed3bb839259bcee68bd6b6997b065c3f6001d683f2',
  }
  assert.deepEqual(read('game', [start, end, note, won]), [{ ...note, order: 2 }])
  assert.deepEqual(read('game', [start, end, reward, won], previous), [{ ...reward, order: 2 }])
  assert.deepEqual(read('reforge', [won, start, note, end]), [{ ...note, order: 2 }])
  assert.throws(() => read('game', [start, end, reward, won]), { code: 'ERR_ASSERTION' })
  assert.throws(() => read('game', [start, end, won, reward], previous), /Game drop phase/)
  assert.throws(() => read('reforge', [won, start, end, note]), /Reforge drop phase/)
  assert.throws(() => read('reforge', [won, start, note, { ...end, slot: 1 }]), /drop owner/)
})
