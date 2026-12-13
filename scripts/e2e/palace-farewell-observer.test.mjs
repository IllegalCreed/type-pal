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

test('palace recording preserves foreground action receipts and the complete draw stream', () => {
  const project = createPalaceCauseProjection()
  const ambient = { trackId: 9, state: { source: 'automatic', binding: { loop: true } } }
  const foreground = { trackId: 11, state: { source: 'script', awaited: true } }
  const frame = {
    engine: 'reforge',
    phase: 'action-frame-end',
    installed: [
      { entity: 'e364', base: ambient, override: null },
      { entity: 'e342', base: ambient, override: foreground },
    ],
  }
  assert.deepEqual(project(frame), {
    ...frame,
    installed: [frame.installed[1]],
    ambientTracks: 1,
  })
  const motion = { engine: 'reforge', phase: 'command', cmd: { kind: 'stepEntity' } }
  const drawn = { engine: 'reforge', phase: 'dialogue-presentation', slots: [] }
  assert.deepEqual([motion, drawn].map(project), [motion, drawn])
})
