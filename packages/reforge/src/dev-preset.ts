import type { CharacterInstance, WorldState } from '@type-pal/content'
import { installWorldSnapshot } from './world-snapshot.js'

export interface WorldPreset {
  party: CharacterInstance[]
  learnedSkills?: Record<string, string[]>
  inventory?: { itemId: string; count: number }[]
}

/** Roll back a DEV battle even when launch fails or the panel cancels it. */
export async function withWorldPreset<T>(
  world: WorldState,
  preset: WorldPreset,
  fn: () => Promise<T>,
): Promise<T> {
  const boundScript = world.script
  const saved = structuredClone(world)
  world.party = preset.party
  if (preset.learnedSkills)
    world.learnedSkills = Object.fromEntries(
      Object.entries(preset.learnedSkills).map(([actorId, skillIds]) => [actorId, [...skillIds]]),
    )
  if (preset.inventory) world.inventory = preset.inventory
  try {
    return await fn()
  } finally {
    installWorldSnapshot(world, saved, boundScript)
  }
}
