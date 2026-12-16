import assert from 'node:assert/strict'
import test from 'node:test'
import { verifyDialoguePresentation } from './dialogue-presentation-contract.mjs'

// 001, first centre cue. Its first paint can legitimately precede the first visible glyph.
function firstCue() {
  const scene = { scene: 's000', sceneVisit: 2 }
  const owner = { runId: 2, occurrence: { id: 6 } }
  const slot = {
    slot: 'center',
    presentationId: 1,
    active: true,
    pageIndex: 0,
    pageTextIds: ['dlg.0'],
    speaker: null,
    portraitAsset: null,
  }
  const opened = {
    ...scene,
    ...owner,
    engine: 'reforge',
    phase: 'dialogue',
    order: 26,
    source: 'open',
    lifetime: 'script',
    after: { slot: 'center' },
    beforeSlots: [],
    afterSlots: [{ ...slot, visibleText: null }],
  }
  const world = { ...scene, source: 'render:world', renderId: 1, order: 30 }
  const draw = {
    ...scene,
    engine: 'reforge',
    phase: 'dialogue-presentation',
    order: 32,
    source: 'draw',
    renderId: 1,
    slots: [{ ...slot, owner, visibleText: '' }],
  }
  return { opened, world, draw }
}

function check({ opened, world, draw }) {
  return verifyDialoguePresentation([opened, draw], [world])
}

test('one visible slot still needs an identity at opening and paint', () => {
  const trace = firstCue()
  assert.deepEqual(check(trace), { status: 'proved', draws: 1, lifecycle: 1 })
  delete trace.opened.afterSlots[0].presentationId
  delete trace.draw.slots[0].presentationId
  assert.throws(() => check(trace), /missing dialogue slot identity/)
})

test('matching gaps cannot bind a dialogue paint to a world pass', () => {
  for (const name of ['scene', 'sceneVisit', 'renderId']) {
    const trace = firstCue()
    delete trace.world[name]
    delete trace.draw[name]
    assert.throws(() => check(trace), /missing dialogue world draw identity/, name)
  }
})
