import assert from 'node:assert/strict'
import test from 'node:test'
import { assertCutscenes } from './dragon-pillar/observe-collapse.mjs'
import { partyTurnEvidence } from './dragon-pillar/party-turns.mjs'

// Reforge can repaint the same frame and keep its last frame after playback stops.
function films() {
  const events = []
  for (const [chunk, count] of [
    [5, 82],
    [2, 93],
  ]) {
    const scene = 's149'
    events.push({
      kind: 'animation-begin',
      scene,
      chunk,
      count,
      startFrame: 0,
      endFrame: count - 1,
    })
    for (let index = 0; index < count; index++) {
      events.push({ kind: 'animation-frame-draw', chunk, scene, index, mode: 'playing' })
    }
    events.push({ kind: 'animation-end', chunk, scene, succeeded: true })
    events.push({ kind: 'animation-frame-draw', scene, chunk, index: count - 1, mode: 'held' })
  }
  events.push({ kind: 'first-world-flush', scene: 's150' })
  return { events: events.map((row, i) => ({ ...row, at: 100 * i })) }
}

test('pillar films allow adjacent redraws but never resume a previous frame', () => {
  const presentation = films()
  const first = presentation.events[1]
  const repeat = { ...first, at: 250, index: 1 }
  presentation.events.splice(3, 0, repeat)
  assertCutscenes(presentation, 'reforge')
  repeat.index = 0
  assert.throws(() => assertCutscenes(presentation, 'reforge'), /frames drawn in order/)
})

test('a complete frame list cannot conceal a reversed presentation timestamp', () => {
  const presentation = films()
  presentation.events[3].at = 150
  assert.throws(() => assertCutscenes(presentation, 'reforge'), /presentation clock/)
})

test('each observed party draw in the red hallway must show all three roles', () => {
  const party = ['zhao-linger', 'li-xiaoyao', 'lin-yueru'].map((id, slot) => ({
    id,
    slot,
    world: [480 - 16 * slot, 720 + 8 * slot],
    frame: [8, 6, 6][slot],
    spriteId: ['sprite-534', 'sprite-532', 'sprite-533'][slot],
  }))
  const events = ['shakeScreen', ...Array(8).fill('setPartyFacing'), 'fade'].map((op, index) => ({
    kind: 'script-op',
    op,
    atMs: index * 200,
  }))
  const full = {
    renders: Array.from({ length: 19 }, (_, i) => ({ atMs: 100 * i, party })),
    overflow: false,
  }
  const snapshot = () => partyTurnEvidence({ events }, 'reforge', full)
  assert.equal(snapshot().samples[0].renderCount, 2)
  full.renders[0].party = party.slice(0, 2)
  assert.throws(snapshot, /incomplete party draw/)
})
