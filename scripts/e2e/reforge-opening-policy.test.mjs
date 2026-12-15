import assert from 'node:assert/strict'
import test from 'node:test'
import {
  assertReforgeOpening,
  reforgeRoomReady,
  reforgeStateKey,
  reforgeStoryAction,
} from './reforge-opening-policy.mjs'

const room = {
  projectId: 'pal',
  sceneId: 's001',
  dialogue: null,
  scriptRunning: false,
  presentationBusy: false,
  menuActive: false,
  battleActive: false,
  fadeBlack: 0,
  ditherActive: false,
}
test('Reforge driver only confirms a rendered input wait, never a typing page or auto tail', () => {
  for (const phase of ['typing', 'auto-advance'])
    assert.equal(reforgeStoryAction({ ...room, dialogue: { phase } }), 'wait')
  assert.equal(reforgeStoryAction({ ...room, dialogue: { phase: 'waiting-input' } }), 'confirm')
  assert.throws(
    () => reforgeStoryAction({ ...room, dialogue: { phase: 'mystery' } }),
    /unknown dialogue/,
  )
  assert.throws(() => reforgeStoryAction({ ...room, sceneId: 's002' }), /unexpected scene/)
  assert.throws(() => reforgeStoryAction({ ...room, battleActive: true }), /unexpected battle/)
})
test('room is not accepted during presentation, transition, dialogue or script execution', () => {
  assert(reforgeRoomReady(room))
  for (const field of [
    'presentationBusy',
    'menuActive',
    'battleActive',
    'ditherActive',
    'scriptRunning',
    'dialogue',
  ])
    assert.equal(reforgeRoomReady({ ...room, [field]: true }), false, field)
  assert.equal(reforgeRoomReady({ ...room, fadeBlack: 0.01 }), false)
})
test('player position and fade progress do not acknowledge a dialogue key or create frame logs', () => {
  const wrap = (r) => ({ boot: {}, video: null, runtime: r })
  assert.equal(
    reforgeStateKey(wrap({ ...room, position: { col: 1 } })),
    reforgeStateKey(wrap({ ...room, position: { col: 2 } })),
  )
  assert.equal(
    reforgeStateKey(wrap({ ...room, fadeBlack: 0.1 })),
    reforgeStateKey(wrap({ ...room, fadeBlack: 0.8 })),
  )
  assert.notEqual(
    reforgeStateKey(wrap(room)),
    reforgeStateKey(wrap({ ...room, dialogue: { phase: 'typing' } })),
  )
})
test('future declared rows and typing pages cannot fake a displayed story anchor', () => {
  const events = [
    ['s000', 'dlg.2', '作恶多端的罗煞鬼婆'],
    ['s001', 'dlg.1373', '真没意思'],
    ['s001', 'dlg.1383', '现在被发现就惨了'],
  ].map(([sceneId, id, pageText]) => ({
    state: {
      runtime: {
        ...room,
        sceneId,
        dialogue: { phase: 'waiting-input', rowTextIds: [id], pageTextIds: [id], pageText },
      },
    },
  }))
  const proof = { videos: [{ path: '/intro', kind: 'ended' }], events }
  assertReforgeOpening(proof, '/intro')
  for (const patch of [
    { pageTextIds: ['dlg.1382'] },
    { phase: 'typing' },
    { phase: 'retained' },
    { pageText: 'dlg.1383' },
  ]) {
    const bad = structuredClone(proof)
    Object.assign(bad.events[2].state.runtime.dialogue, patch)
    assert.throws(() => assertReforgeOpening(bad, '/intro'), /missing s001\/dlg.1383/)
  }
  assert.throws(() => assertReforgeOpening({ ...proof, videos: [] }, '/intro'), /video/)
})
