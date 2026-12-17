import assert from 'node:assert/strict'
import { continuousGrid } from './continuous-route.mjs'

export function islandInventory(payload, engine) {
  const items = engine === 'game' ? payload.gs.inventory : payload.world.inventory
  const inventory = new Map(items.map(({ itemId, count }) => [String(itemId), count]))
  assert.equal(inventory.size, items.length, 'duplicate inventory entry at the island boundary')
  return inventory
}

// Both fragments end facing north on the ground in s016. Game stores world
// pixels. Reforge's continuous snapshot omits the save file's nested pos key.
export function verifyPeachGroveStop({ report, terminal }, expected) {
  const { engine, endWorld } = report
  const game = engine === 'game'
  const reforgePosition = terminal.position?.pos ?? terminal.position
  const pos = game
    ? continuousGrid([terminal.gs.party.x, terminal.gs.party.y], engine)
    : [reforgePosition.col, reforgePosition.row]
  assert.equal(game ? terminal.gs.wNumScene : terminal.position.sceneId, game ? 17 : 's016')
  assert.deepEqual(pos, expected, 'island terminal position')
  assert.equal(game ? terminal.gs.party.facing : terminal.position.facing, 'up')
  if (!game) assert.equal(reforgePosition.height, 0, 'island terminal height')
  assert.equal(endWorld.controlReturned, true)
  assert.equal(endWorld.scene, 's016', 'reported terminal scene')
  assert.equal(endWorld.facing, 'up')
  assert.deepEqual(
    endWorld.position,
    game ? [terminal.gs.party.x, terminal.gs.party.y] : [...pos, 0],
  )
  return pos
}
