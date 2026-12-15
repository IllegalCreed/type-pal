import assert from 'node:assert/strict'
import { sha256 } from './browser-journey.mjs'

// Node-side projection of a Game checkpoint. The independent browser readWorld
// observes live state. Presentation counters are not persistent actor identity.
export function gameSaveWorld(gs) {
  for (const key of [
    'party',
    'partyMembers',
    'PlayerRolesRuntime',
    'inventory',
    'rgScene',
    'rgObject',
    'rgEventObject',
    'allEventObjects',
  ])
    assert(gs[key] !== undefined, `missing game save ${key}`)
  return JSON.parse(
    JSON.stringify({
      scene: gs.wNumScene,
      party: gs.party,
      members: gs.partyMembers,
      roles: gs.PlayerRolesRuntime,
      cash: gs.dwCash,
      inventory: gs.inventory,
      scenes: gs.rgScene,
      objects: gs.rgObject,
      eventObjects: gs.rgEventObject,
      actors: gs.allEventObjects.map(
        ({
          id,
          x,
          y,
          sState,
          facing,
          triggerLabel,
          triggerResume,
          triggerMode,
          spriteNum,
          autoTriggerOnce,
        }) => ({
          id,
          x,
          y,
          sState,
          facing,
          triggerLabel,
          triggerResume,
          triggerMode,
          spriteNum,
          autoTriggerOnce,
        }),
      ),
    }),
  )
}

export const summarizeGameWorld = (world) => ({
  sha256: sha256(JSON.stringify(world)),
  scene: world.scene,
  party: world.party,
  members: world.members,
  cash: world.cash,
  inventory: world.inventory,
  levels: world.roles.rgwLevel,
  hp: world.roles.rgwHP,
  persistentActors: world.actors.length,
})
