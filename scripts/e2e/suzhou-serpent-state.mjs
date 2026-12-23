import assert from 'node:assert/strict'

const retired = {
  s034: [573, 575, 577, 578, 581],
  s035: [596, 597, 598, 599],
  s037: [616, 617, 618, 619],
  s039: [633],
}
export function checkSerpentSave(engine, save) {
  const { world, gs } = save
  const game = engine === 'game'
  const state = (scene, id) =>
    game ? gs.allEventObjects[id].sState : world.script.entityState[scene][`e${id}`]
  for (const [scene, ids] of Object.entries(retired))
    for (const id of ids) assert.equal(state(scene, id), 0, `retired ${scene}/${id}`)
  assert.equal(state('s036', 602), 2)
  const party = ['lin-yueru', 'li-xiaoyao']
  if (game) {
    assert.deepEqual(
      [gs.mode, gs.wNumScene, gs.wNumMusic, gs.partyMembers, gs.nightPalette, gs.dwCash],
      ['explore', 40, 82, [2, 0], true, 2196],
    )
    assert.deepEqual(gs.party, { x: 768, y: 912, facing: 'up' })
    assert.deepEqual(
      gs.trail,
      Array.from({ length: 5 }, (_, i) => ({ x: 752 - 16 * i, y: 920 + 8 * i, dir: 'up' })),
    )
    assert.deepEqual(gs.followerFrozenOffset, [])
    assert.deepEqual(gs.camera, { x: 608, y: 800 })
    assert.equal(gs.allEventObjects[589].triggerLabel, 'L_7677')
    for (const scene of [38, 40]) assert.equal(gs.sceneOnEnterOverride[scene], undefined)
  } else {
    // The native history includes the leader. Game keeps only the five past positions.
    assert.deepEqual(save.formation, {
      trail: Array.from({ length: 6 }, (_, i) => ({
        pos: { col: 81, row: 33 + i, height: 0 },
        dir: 'up',
      })),
      frozen: [],
    })
    assert.deepEqual(save.position, {
      sceneId: 's039',
      pos: { col: 81, row: 33, height: 0 },
      facing: 'up',
    })
    assert.deepEqual(
      world.party.map((p) => p.id),
      party,
    )
    assert.deepEqual(
      world.reserve.map((p) => p.id),
      ['zhao-linger'],
    )
    assert.deepEqual(
      [world.ambience, world.audio.currentMusic, world.money],
      ['night', 'music.pal.082', 2196],
    )
    const { entities, scenes } = world.script.behaviors
    assert.deepEqual(entities.s035.e589.trigger.selection, { kind: 'use', value: 'legacy-001' })
    assert.deepEqual(scenes.s037.onEnter.selection, { kind: 'use', value: 'legacy-002' })
    assert.deepEqual(scenes.s037.onEnter.cursor.at, { kind: 'stage', stage: 'legacy-002' })
    assert.deepEqual(scenes.s039.onEnter.cursor.at, { kind: 'stage', stage: 'after-checkpoint' })
  }
  return { retired, party }
}
