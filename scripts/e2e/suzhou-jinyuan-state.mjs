import assert from 'node:assert/strict'

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i)
const pixels = ({ col, row }) => [16 * (col - row), 8 * (col + row)]
const actorStates = {
  s023: {
    ...Object.fromEntries(range(438, 452).map((n) => [n, 0])),
    427: 0,
    429: 0,
    428: 2,
    430: 2,
    436: 0,
    431: 0,
    432: 0,
  },
  s025: Object.fromEntries(range(482, 491).map((n) => [n, 0])),
  s026: { 503: 1, 504: 1, 505: 0, 506: 0, 507: 1, 509: 0 },
  s028: { 524: 0 },
}
const triggers = [
  ['s023', 425, 6958, 'legacy-001'],
  ['s025', 481, 6458, 'legacy-001'],
  ['s025', 486, 7579, 'legacy-001'],
  ['s025', 487, 7583, 'legacy-001'],
  ['s025', 492, 6961, 'legacy-002'],
]

export function assertFarewellSave(engine, save) {
  assert(['game', 'reforge'].includes(engine))
  const game = engine === 'game'
  const gs = save.gs
  const s = save.world?.script
  const actors = gs?.allEventObjects
  for (const [scene, entries] of Object.entries(actorStates))
    for (const [id, expected] of Object.entries(entries))
      assert.equal(
        game ? actors[id].sState : s.entityState[scene][`e${id}`],
        expected,
        `${scene} e${id} after the next morning`,
      )
  for (const [scene, id, ip, key] of triggers) {
    if (game) assert.equal(actors[id].triggerLabel, `L_${ip}`)
    else
      assert.deepEqual(s.behaviors.entities[scene][`e${id}`].trigger.selection, {
        kind: 'use',
        value: key,
      })
  }
  if (game) {
    assert.deepEqual(gs.partyMembers, [0])
    assert.deepEqual(gs.party, { x: 640, y: 464, facing: 'down' })
    assert.deepEqual(gs.camera, { x: 480, y: 352 })
    assert.deepEqual(
      [
        gs.mode,
        gs.wNumScene,
        gs.wNumMusic,
        gs.nightPalette,
        gs.sceneLoading,
        gs.partyLeaderSpriteId,
      ],
      ['explore', 27, 71, false, false, 2],
    )
    assert.deepEqual([gs.sceneOnEnterIp[27], gs.sceneOnEnterOverride[24]], [6865, 6866])
    assert.equal(actors[524].autoLabel, undefined)
    assert.equal(actors[524].scriptedFrame, 2)
    assert.equal(actors[425].autoLabel, undefined)
    assert.equal(actors[425].scriptedFrame, 0)
    assert.equal(actors[507].triggerLabel, 'L_6969')
    assert.equal(actors[507].spriteNum, 239)
    assert.equal(actors[508].sState, 0)
    assert.equal(actors[509].scriptedFrame, 0)
    assert.equal(gs.PlayerRolesRuntime.rgwHP[0], gs.PlayerRolesRuntime.rgwMaxHP[0])
    assert.equal(gs.PlayerRolesRuntime.rgwMP[0], gs.PlayerRolesRuntime.rgwMaxMP[0])
  } else {
    assert.deepEqual(save.position, {
      sceneId: 's026',
      pos: { col: 49, row: 9, height: 0 },
      facing: 'down',
    })
    assert.deepEqual(
      save.world.party.map((x) => x.id),
      ['li-xiaoyao'],
    )
    assert.deepEqual(
      save.world.reserve.map((x) => x.id),
      ['zhao-linger'],
    )
    const leader = save.world.party[0]
    assert.deepEqual(
      [leader.appearance.spriteId, leader.hp, leader.mp],
      ['li-xiaoyao', leader.maxHP, leader.maxMP],
    )
    assert.deepEqual([save.world.audio.currentMusic, save.world.ambience], ['music.pal.071', 'day'])
    assert.equal(s.behaviors.scenes.s026.onEnter.cursor.at.kind, 'completed')
    assert.deepEqual(s.behaviors.scenes.s023.onEnter.selection, {
      kind: 'use',
      value: 'legacy-001',
    })
    assert.deepEqual(s.behaviors.entities.s028.e524.auto.selection, { kind: 'disabled' })
    assert.equal(save.sceneRuntime.s028.entities.e524.fixedFrame, 2)
    assert.deepEqual(s.behaviors.entities.s023.e425.auto.selection, { kind: 'disabled' })
    assert.equal(save.sceneRuntime.s023.entities.e425.fixedFrame, 0)
    assert.equal(s.behaviors.entities.s026.e509?.auto, undefined)
    assert.equal(s.behaviors.entities.s026.e505?.auto, undefined)
    assert.equal(s.behaviors.entities.s026.e507?.trigger, undefined)
    assert.equal(s.entityState.s026.e508, undefined)
  }
  for (const [scene, id, x, y] of [
    ['s023', 425, 1168, 808],
    ['s026', 507, 640, 320],
    ['s026', 509, 576, 496],
  ]) {
    const actor = actors?.[id]
    const key = `e${id}`
    const xy = game ? [actor.x, actor.y] : pixels(s.entityPos[scene][key])
    assert.deepEqual(xy, [x, y], `${scene} ${key} position`)
    const facing = game ? actor.facing : (save.sceneRuntime[scene].entities[key].facing ?? 'down')
    assert.equal(facing, 'down', `${scene} ${key} facing`)
  }
  return {
    entityStates: Object.values(actorStates).reduce((n, x) => n + Object.keys(x).length, 0),
    triggers: triggers.length,
  }
}
