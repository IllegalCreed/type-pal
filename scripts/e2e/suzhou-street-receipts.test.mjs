import assert from 'node:assert/strict'
import { test } from 'node:test'
import { verifyStreetReceipts } from './suzhou-street-receipts.mjs'

// 027-chest, fresh Reforge visit, first two world frames. Keep the actual
// fractional timing and track, with only the fields used by this comparison.
function chest() {
  const actor = { entity: 'e517', trackId: 44 }
  const binding = { sprite: 'sprite-402', action: 'pal-auto-v1-843d53e8d0b7d0da', loop: true }
  const before = {
    binding,
    source: 'automatic',
    owner: null,
    awaited: false,
    finished: false,
    pendingLoopStartAtMs: null,
    stepIndex: 1,
    elapsedInStepMs: 166.5,
  }
  const after = { ...before, elapsedInStepMs: 183.0999999999999 }
  const installed = (state) => [{ entity: 'e517', base: { trackId: 44, state }, override: null }]
  const visit = { engine: 'reforge', scene: 's027', sceneVisit: 4 }
  const first = { ...visit, clock: { frameId: 1, now: 1754.2 } }
  const second = { ...visit, clock: { frameId: 2, now: 1770.8 } }
  const zero = { ...first, dtMs: 0, actionFrameId: 1, playerId: 1, installed: installed(before) }
  const dtMs = 16.59999999999991
  const frame = { ...second, dtMs, actionFrameId: 2, playerId: 1 }
  const advance = { ...actor, ...second, dtMs, advanceId: 1 }
  const inputs = {
    entity: 'e517',
    source: 'automatic',
    owner: null,
    present: true,
    visible: true,
    entryHeld: false,
    sourceExitHeld: false,
    battle: false,
    fixed: false,
    gait: false,
    explicit: false,
    held: false,
    ownerHeld: false,
  }
  return [
    { ...visit, phase: 'action-installed', order: 106, playerId: 1, installed: installed(before) },
    { ...first, phase: 'clock', order: 136, now: 1754.2 },
    { ...zero, phase: 'action-frame-start', order: 138 },
    { ...zero, phase: 'action-frame-end', order: 139, failed: false },
    { ...second, phase: 'clock', order: 171, now: 1770.8 },
    { ...frame, phase: 'action-frame-start', order: 173, installed: installed(before) },
    { ...second, ...actor, phase: 'action-gate', order: 174, dtMs, paused: false, inputs },
    { ...advance, phase: 'action-advance-start', order: 175, state: before },
    { ...advance, phase: 'action-advance-end', order: 176, state: after, failed: false },
    { ...frame, phase: 'action-frame-end', order: 177, installed: installed(after), failed: false },
  ]
}

test('a zero-time opening and one active frame advance the installed track once', () => {
  const causes = chest()
  const advances = verifyStreetReceipts({ causes })
  assert.deepEqual(
    advances.get('e517').map(({ begin, end }) => [begin.order, end.order]),
    [[175, 176]],
  )
  const begin = causes.find((c) => c.phase === 'action-advance-start')
  begin.trackId = 43
  assert.throws(() => verifyStreetReceipts({ causes }), /track changed/)
})

test('the same track cannot advance with a previous visit or a different duration', () => {
  const causes = chest()
  const end = causes.find((c) => c.phase === 'action-advance-end')
  end.sceneVisit = 3
  assert.throws(() => verifyStreetReceipts({ causes }), /changed visit/)
  end.sceneVisit = 4
  end.dtMs = 17
  assert.throws(() => verifyStreetReceipts({ causes }), /duration changed/)
})

test('a held street actor cannot advance even if the two frame snapshots agree', () => {
  const causes = chest()
  causes.find((c) => c.phase === 'action-gate').inputs.held = true
  assert.throws(() => verifyStreetReceipts({ causes }), /eligibility/)
})
