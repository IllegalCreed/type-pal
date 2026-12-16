import assert from 'node:assert/strict'
import test from 'node:test'
import { tsImport } from 'tsx/esm/api'
import events from '../../data/extracted/data/event-objects.json' with { type: 'json' }
import roles from '../../data/extracted/data/player-roles.json' with { type: 'json' }
import { readGame, readWorld } from './game-observer.mjs'
import { gameSaveWorld } from './game-save-world.mjs'
import { isControllableRoom } from './opening-policy.mjs'

// page.evaluate serializes the reader without its module scope.
function observe(reader, state) {
  return new Function('window', 'document', `return (${reader})();`)(
    { __tpgs: state },
    { querySelector: () => null },
  )
}

async function openingState() {
  const { createInitialGameState, loadDefaultGame, npcFromEventObject } = await tsImport(
    '../../packages/game/src/core/game-state.ts',
    import.meta.url,
  )
  const gs = createInitialGameState({ x: 688, y: 1080, facing: 'up' })
  loadDefaultGame(gs, roles)
  gs.wNumScene = 2
  gs.inventory = [{ itemId: 272, count: 2 }]
  gs.rgScene[1] = { wMapNum: 12, wScriptOnEnter: 3545, wScriptOnTeleport: 0, wEventObjectIndex: 0 }
  gs.rgEventObject[0] = {
    sState: 0,
    x: 512,
    y: 800,
    sLayer: 0,
    wTriggerScript: 251,
    wAutoScript: 0,
    wTriggerMode: 5,
    wSpriteNum: 0,
    nSpriteFrames: 0,
    wDirection: 0,
    wCurrentFrameNum: 0,
    nScriptIdleFrame: 0,
    wSpritePtrOffset: 0,
    nSpriteFramesAuto: 0,
    wScriptIdleFrameCountAuto: 0,
    sVanishTime: 0,
  }
  gs.allEventObjects = events.eventObjects.map((record) => npcFromEventObject(record))
  // At the end of 003, event 56 has advanced past the stop at 369.
  Object.assign(gs.allEventObjects[56], {
    x: 1008,
    y: 1480,
    sState: 0,
    triggerLabel: 'L_355',
    triggerMode: 2,
    triggerResume: { ip: 370 },
  })
  return gs
}

test('live world agrees with a V1 checkpoint, isolating actor resume and excluding animation counters', async () => {
  const gs = await openingState()
  const { serializeSave, parseImportedSave } = await tsImport(
    '../../packages/game/src/tools/save-io.ts',
    import.meta.url,
  )
  const before = structuredClone(gs)
  const saved = parseImportedSave(serializeSave(gs))
  const result = observe(readWorld, gs)
  assert.equal(result.scene, 2)
  assert.equal(result.cash, 0)
  assert.deepEqual(result.inventory, [{ itemId: 272, count: 2 }])
  assert.deepEqual(result.scenes, gs.rgScene)
  assert.deepEqual(result.eventObjects, gs.rgEventObject)
  assert.deepEqual(result.actors[56], {
    id: 56,
    x: 1008,
    y: 1480,
    sState: 0,
    facing: 'left',
    triggerLabel: 'L_355',
    triggerResume: { ip: 370 },
    triggerMode: 2,
    spriteNum: 21,
  })
  assert.deepEqual(result, gameSaveWorld(saved))
  result.actors[56].triggerResume.ip++
  result.roles.rgwLevel[0]++
  assert.deepEqual(gs, before, 'observation and edits to the snapshot must leave live state intact')
  delete gs.allEventObjects
  assert.throws(() => observe(readWorld, gs), /missing world field: allEventObjects/)
})

test('pending auto fade blocks room control even before paletteFadeState is installed', () => {
  const gs = { needToFadeIn: true, menuStack: [], wNumScene: 2, mode: 'explore' }
  const pending = observe(readGame, gs)
  assert.equal(pending.fading, true)
  assert.equal(isControllableRoom(pending), false)
  gs.needToFadeIn = false
  const ready = observe(readGame, gs)
  assert.equal(ready.fading, false)
  assert.equal(isControllableRoom(ready), true)
})
