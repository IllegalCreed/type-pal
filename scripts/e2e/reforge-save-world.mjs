import assert from 'node:assert/strict'

// The early journey compares checkpoints, not arbitrary saves. SAVE12 supplies an
// absent skill-use map. Restoration clears party and reserve conditions, which
// these fragments must not carry. Reject any such change before comparing.
function emptyOrAbsent(items) {
  return items === undefined || (Array.isArray(items) && items.length === 0)
}

export function reforgeSaveWorld(payload) {
  assert.equal(payload.version, 12)
  assert.equal(payload.contentVersion, 23)
  assert.equal(payload.projectId, 'pal')
  const value = structuredClone(payload)
  if (!Object.hasOwn(value.world, 'skillUseCounts')) value.world.skillUseCounts = {}
  const counts = value.world.skillUseCounts
  assert(
    counts && typeof counts === 'object' && !Array.isArray(counts),
    'invalid skillUseCounts container',
  )
  for (const actor of [...value.world.party, ...(value.world.reserve ?? [])]) {
    assert(
      emptyOrAbsent(actor.poisons) &&
        emptyOrAbsent(actor.extraStatuses) &&
        actor.extraPoisonRes === undefined,
      'early checkpoint unexpectedly carries actor conditions; do not silently erase them from comparison',
    )
    delete actor.poisons
    delete actor.extraStatuses
    delete actor.extraPoisonRes
  }
  return value
}
