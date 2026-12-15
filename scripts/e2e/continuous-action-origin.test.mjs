import assert from 'node:assert/strict'
import test from 'node:test'
import { readCarriedActionBase } from './continuous-action-origin.mjs'

// 003 stores the hall doors. The first 004 visit prepares their base actions from that cache.
// Local order restarts on entry, while the snapshot identity and browser clock span both segments.
function restoredDoor() {
  const input = {
    binding: { sprite: 'sprite-54', action: 'open', loop: false },
    source: 'automatic',
    awaited: false,
    stepIndex: 0,
    elapsedInStepMs: 100,
    finished: true,
  }
  const saved = {
    entities: {},
    automatic: {},
    chaseClaims: [],
    actions: [{ entity: 'e69', base: input }],
  }
  const snapshot = { scene: 's003', snapshotId: 5 }
  const store = {
    ...snapshot,
    phase: 'runtime-stored',
    destination: 'cache',
    saved,
    order: 7660,
    atMs: 128916,
  }
  const preparation = {
    ...snapshot,
    phase: 'action-preparing',
    saved: structuredClone(saved),
    order: 1664,
    atMs: 144166,
  }
  const track = {
    phase: 'action-track',
    trackId: 5,
    order: 1665,
    atMs: 144167,
    origin: {
      kind: 'restored',
      slot: 'base',
      entity: 'e69',
      preparation: { ...snapshot },
      input: structuredClone(input),
    },
  }
  const read = (later = []) =>
    readCarriedActionBase(
      [{ causes: [store] }, { causes: later }],
      { causes: [preparation, track] },
      track,
    )
  return { read, store, preparation, track }
}

test('restored base uses the latest cache in this scene before preparation', () => {
  const { read, store, preparation } = restoredDoor()
  const newer = { ...store, snapshotId: 9, atMs: 141000, order: 18 }
  assert.deepEqual(
    read([
      { ...newer, destination: 'save' },
      { ...newer, scene: 's001', order: 19, atMs: 141001, snapshotId: 10 },
    ]),
    {
      base: store.saved.actions[0].base,
      snapshotId: 5,
      storedAtMs: 128916,
      storedOrder: 7660,
      preparingAtMs: 144166,
      preparingOrder: 1664,
      trackId: 5,
    },
  )
  assert.equal(read([newer]), null)
  preparation.saved.actions[0].base.elapsedInStepMs = 99
  assert.equal(read(), null)
})

test('three missing snapshot identities cannot establish a cache handoff', () => {
  const { read, store, preparation, track } = restoredDoor()
  delete store.snapshotId
  delete preparation.snapshotId
  delete track.origin.preparation.snapshotId
  assert.equal(read(), null)
})

test('a restored override cannot borrow the recorded base', () => {
  const { read, track } = restoredDoor()
  track.origin.slot = 'override'
  assert.equal(read(), null)
})

test('the track must actually consume the cached input phase', () => {
  const { read, track } = restoredDoor()
  track.origin.input.elapsedInStepMs = 99
  assert.equal(read(), null)
})
