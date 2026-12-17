import assert from 'node:assert/strict'
import { continuousGrid } from './continuous-route.mjs'

export function islandInventory(payload, engine) {
  const items = engine === 'game' ? payload.gs.inventory : payload.world.inventory
  const inventory = new Map(items.map(({ itemId, count }) => [String(itemId), count]))
  assert.equal(inventory.size, items.length, 'duplicate inventory entry at the island boundary')
  return inventory
}

// Game stores world pixels. Reforge's continuous snapshot omits the save file's
// nested pos key. The reported stop must agree with the durable or live state.
export function verifyIslandStop({ report, terminal }, { scene, position, facing }) {
  const { engine, endWorld } = report
  const game = engine === 'game'
  const native = terminal.position?.pos ?? terminal.position
  const point = game
    ? [terminal.gs.party.x, terminal.gs.party.y]
    : [native.col, native.row, native.height]
  if (game) assert.equal(terminal.gs.wNumScene, Number(scene.slice(1)) + 1, 'Game terminal scene')
  else {
    assert.equal(terminal.position.sceneId, scene, 'Reforge terminal scene')
    assert.equal(native.height, 0, 'island terminal height')
  }
  assert.deepEqual(continuousGrid(point, engine), position, 'island terminal position')
  assert.equal(
    game ? terminal.gs.party.facing : terminal.position.facing,
    facing,
    'island terminal facing',
  )
  assert.equal(endWorld.controlReturned, true, 'terminal control not restored')
  assert.equal(endWorld.scene, scene, 'reported terminal scene')
  assert.equal(endWorld.facing, facing, 'reported terminal facing')
  assert.deepEqual(endWorld.position, point, 'reported terminal position')
}
