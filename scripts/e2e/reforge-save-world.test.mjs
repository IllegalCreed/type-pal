import assert from 'node:assert/strict'
import test from 'node:test'
import { reforgeSaveWorld } from './reforge-save-world.mjs'

test('checkpoint comparison is read-only and only normalizes explicitly optional/transient fields', () => {
  // This is the comparison DTO, not a fixture claiming to pass the production SAVE12 structural guard.
  const save = {
    version: 12,
    contentVersion: 23,
    projectId: 'pal',
    position: { sceneId: 's001' },
    world: {
      party: [{ id: 'p', hp: 100, poisons: [] }],
      reserve: [{ id: 'q', extraStatuses: [] }],
      inventory: [],
      money: 7,
    },
  }
  const before = structuredClone(save),
    normalized = reforgeSaveWorld(save)
  assert.deepEqual(save, before)
  assert.deepEqual(normalized.world.party, [{ id: 'p', hp: 100 }])
  assert.deepEqual(normalized.world.reserve, [{ id: 'q' }])
  assert.deepEqual(normalized.world.skillUseCounts, {})
  const used = { p: { fire: 1 } }
  assert.deepEqual(
    reforgeSaveWorld({ ...save, world: { ...save.world, skillUseCounts: used } }).world
      .skillUseCounts,
    used,
  )
  for (const skillUseCounts of [null, [], 0]) {
    assert.throws(
      () => reforgeSaveWorld({ ...save, world: { ...save.world, skillUseCounts } }),
      /skillUseCounts/,
    )
  }
  for (const [group, field, value] of [
    ['party', 'poisons', [{ poisonId: 'p1' }]],
    ['party', 'poisons', {}],
    ['reserve', 'extraStatuses', null],
    ['reserve', 'extraPoisonRes', 0],
  ]) {
    const altered = structuredClone(save)
    altered.world[group][0][field] = value
    assert.throws(() => reforgeSaveWorld(altered), /actor conditions/)
  }
  for (const [key, actual, expected] of [
    ['version', 11, 12],
    ['contentVersion', 22, 23],
    ['projectId', 'other', 'pal'],
  ]) {
    assert.throws(() => reforgeSaveWorld({ ...save, [key]: actual }), { actual, expected })
  }
})
