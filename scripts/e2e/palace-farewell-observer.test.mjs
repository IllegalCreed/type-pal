import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPalaceCauseProjection } from './palace-farewell-observer.mjs'

test('palace recording retains each ambient pose transition and a terminal action failure', () => {
  const project = createPalaceCauseProjection()
  const first = {
    engine: 'reforge',
    sceneVisit: 2,
    phase: 'action-advance-end',
    trackId: 1,
    state: { source: 'automatic', binding: { loop: true }, stepIndex: 6, elapsedInStepMs: 0 },
  }
  const advance = { ...first, phase: 'action-advance-start' }
  assert.equal(project(advance), null)
  const owned = { ...advance, trackId: 2, state: { ...advance.state, owner: 'e342' } }
  assert.equal(project(owned)?.state.owner, 'e342')
  const unchanged = { ...first, state: { ...first.state, elapsedInStepMs: 40 } }
  const changed = { ...first, state: { ...first.state, stepIndex: 7 } }
  const failed = { ...changed, failed: true }
  const nextVisit = { ...changed, sceneVisit: 3 }
  assert.deepEqual([first, unchanged, changed, failed, nextVisit].map(project), [
    first,
    null,
    changed,
    failed,
    nextVisit,
  ])
})

test('palace recording preserves foreground overrides, motion commands and dialogue submissions', () => {
  const project = createPalaceCauseProjection()
  const base = { source: 'automatic', binding: { loop: true }, owner: null, awaited: false }
  const ambient = { trackId: 9, state: base }
  const foreground = {
    trackId: 11,
    state: { source: 'script', binding: { loop: false }, awaited: true },
  }
  const frame = {
    engine: 'reforge',
    phase: 'action-frame-end',
    installed: [
      { entity: 'e364', base: ambient, override: null },
      { entity: 'e342', base: { trackId: 10, state: base }, override: foreground },
    ],
  }
  assert.deepEqual(project(frame), {
    ...frame,
    installed: [frame.installed[1]],
    ambientTracks: 1,
  })
  const motion = {
    engine: 'reforge',
    phase: 'command',
    occurrence: { command: { command: { kind: 'stepEntity', entity: 'e342', dir: 'up' } } },
  }
  const drawn = { engine: 'reforge', phase: 'dialogue-presentation', slots: [] }
  assert.deepEqual([motion, drawn].map(project), [motion, drawn])
})

test('automatic gate receipts retain each track and each distinct reason for pausing', () => {
  const project = createPalaceCauseProjection()
  const gate = {
    engine: 'reforge',
    phase: 'action-gate',
    scene: 's020',
    sceneVisit: 2,
    entity: 'e364',
    trackId: 91,
    paused: true,
    inputs: { entity: 'e364', source: 'automatic', owner: null, fixed: true, gait: false },
  }
  const gait = { ...gate, inputs: { ...gate.inputs, fixed: false, gait: true } }
  const replacement = { ...gait, trackId: 92 }
  const controlled = { ...replacement, trackId: 93, inputs: { ...gait.inputs, owner: 'e342' } }
  // Only repeated gates on the same unowned track can be elided.
  const rows = [gate, gate, gait, replacement, controlled, controlled]
  const retained = rows.map((row, i) => project({ ...row, dtMs: 16 + (i % 2), order: i + 1 }))
  assert.deepEqual(
    retained.map((row) => row?.order ?? null),
    [1, null, 3, 4, 5, 6],
  )
})
