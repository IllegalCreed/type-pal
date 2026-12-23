import assert from 'node:assert/strict'
import { checkSerpentSave } from './suzhou-serpent-state.mjs'

// The continuation must survive a real load, not just be visible in the
// last dialogue. Keep the distinct native history layouts on each side.
export function checkXiaohuiSave({ engine, save, original }) {
  const start = JSON.parse(original)
  const { retired } = checkSerpentSave(engine, start)
  const { world, gs } = save
  const game = engine === 'game'
  const actors = game ? gs.allEventObjects : world.script.entityState
  for (const [scene, ids] of Object.entries(retired))
    for (const id of ids)
      assert.equal(game ? actors[id].sState : actors[scene][`e${id}`], 0, `retired ${scene}/${id}`)
  const party = ['li-xiaoyao', 'lin-yueru']
  if (game) {
    assert.deepEqual(
      [gs.mode, gs.wNumScene, gs.wNumMusic, gs.partyMembers, gs.nightPalette, gs.dwCash],
      ['explore', 45, 78, [0, 2], true, 2196],
    )
    assert.deepEqual(gs.party, { x: 1824, y: 1872, facing: 'left' })
    assert.deepEqual(gs.camera, { x: 1664, y: 1760 })
    assert.deepEqual(
      gs.trail,
      Array.from({ length: 5 }, (_, i) => ({ x: 1824 + i * 16, y: 1872 + i * 8, dir: 'left' })),
    )
    assert.deepEqual(gs.followerFrozenOffset, [])
    const elder = actors[696],
      gate = actors[687]
    assert.deepEqual(
      [elder.sState, elder.triggerMode, elder.triggerLabel, elder.triggerResume?.ip],
      [2, 2, 'L_9277', 9313],
    )
    assert.deepEqual(
      [gate.sState, gate.triggerMode, gate.triggerLabel, gate.triggerResume?.ip],
      [1, 5, 'L_9139', 9176],
    )
    for (const name of [
      'inventory',
      'Exp',
      'PlayerRolesRuntime',
      'rgPoisonStatus',
      'rgPlayerStatus',
    ])
      assert.deepEqual(gs[name], start.gs[name], name)
  } else {
    assert.deepEqual(save.formation, {
      trail: Array.from({ length: 6 }, (_, i) => ({
        pos: { col: 174 + i, row: 60, height: 0 },
        dir: 'left',
        ...(i === 0 && { formationSeed: true }),
      })),
      frozen: [],
    })
    assert.deepEqual(save.position, {
      sceneId: 's044',
      pos: { col: 174, row: 60, height: 0 },
      facing: 'left',
    })
    assert.deepEqual(
      [world.ambience, world.audio.currentMusic, world.money],
      ['night', 'music.pal.078', 2196],
    )
    assert.deepEqual(
      world.party.map((p) => p.id),
      party,
    )
    assert.deepEqual(world.party, start.world.party.toReversed())
    for (const name of ['reserve', 'inventory', 'learnedSkills', 'skillUseCounts'])
      assert.deepEqual(world[name], start.world[name], name)
    const { entities } = world.script.behaviors
    const elder = entities.s043.e696
    assert.deepEqual(elder.triggerActivation, { kind: 'use', value: { on: 'interact', range: 2 } })
    for (const [actor, stage] of [
      [elder, 'legacy-003'],
      [entities.s042.e687, 'after-checkpoint'],
    ])
      assert.deepEqual(actor.trigger.cursor, { behavior: 'default', at: { kind: 'stage', stage } })
  }
  return { party, elder: 'interact-warning', entrance: 'return' }
}
