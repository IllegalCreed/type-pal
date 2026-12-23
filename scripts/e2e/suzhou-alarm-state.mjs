import assert from 'node:assert/strict'
import { pixel } from './suzhou-world-draws.mjs'

const hidden = { s034: [574], s035: [590, 591, 592, 593, 594], s036: [601, 603] }
const active = { s034: [577, 578, 581], s035: [596, 597, 598, 599], s036: [602] }
const repeat = [
  ['s036', 601, 8534, 'legacy-002'],
  ['s035', 590, 8634, 'legacy-002'],
  ['s035', 594, 8653, 'legacy-002'],
  ['s034', 573, 8759, 'servant-reaction'],
]

// Check the serialized state before the independent step, especially the
// inactive rooms. The next trip west must enter the alarm, not the sickbed.
export function checkAlarmSave(engine, save) {
  const game = engine === 'game'
  const objects = save.gs?.allEventObjects
  const script = save.world?.script
  for (const [map, state] of [
    [hidden, 0],
    [active, 2],
  ]) {
    for (const [s, ids] of Object.entries(map)) {
      for (const id of ids) {
        assert.equal(
          game ? objects[id].sState : script.entityState[s][`e${id}`],
          state,
          `saved ${s}/e${id}`,
        )
      }
    }
  }
  for (const [scene, id, ip, stage] of repeat) {
    if (game) assert.equal(objects[id].triggerResume.ip, ip)
    else
      assert.deepEqual(script.behaviors.entities[scene][`e${id}`].trigger.cursor.at, {
        kind: 'stage',
        stage,
      })
  }
  const position = (id) => {
    if (game) return [objects[id].x, objects[id].y, objects[id].facing]
    const { col, row, height } = script.entityPos.s034[`e${id}`]
    return [...pixel([col, row, height], false), save.sceneRuntime.s034.entities[`e${id}`].facing]
  }
  assert.deepEqual(position(573), [1152, 1248, 'down'])
  assert.deepEqual(position(581), [1088, 1264, 'right'])
  // The steward keeps walking off-screen during capture tail and native save.
  const [x, y, facing] = position(575)
  assert.equal(facing, 'left')
  assert(
    x <= 948 && x > 688 && (948 - x) % 6 === 0 && 2 * y - x === 1600,
    'steward left the route to the gate',
  )
  if (game) {
    const { gs } = save
    assert.deepEqual(
      [gs.mode, gs.wNumScene, gs.wNumMusic, gs.partyMembers],
      ['explore', 35, 34, [0]],
    )
    assert.deepEqual(gs.party, { x: 1120, y: 1264, facing: 'down' })
    assert.deepEqual(gs.camera, { x: 960, y: 1152 })
    assert.deepEqual([gs.sceneOnEnterOverride[37], gs.sceneOnEnterOverride[38]], [36203, 36203])
    assert.deepEqual(
      [objects[573].triggerMode, objects[594].triggerMode, objects[575].autoCursor.ip],
      [2, 2, 9028],
    )
    for (const id of [604, 605, 606])
      assert.deepEqual([objects[id].autoLabel, objects[id].scriptedFrame], [undefined, 0])
  } else {
    const { world, sceneRuntime } = save
    assert.deepEqual(save.position, {
      sceneId: 's034',
      pos: { col: 114, row: 44, height: 0 },
      facing: 'down',
    })
    assert.deepEqual(
      [
        world.party.map((p) => p.id),
        world.reserve.map((p) => p.id),
        world.audio.currentMusic,
        world.ambience,
      ],
      [['li-xiaoyao'], ['zhao-linger'], 'music.pal.034', 'day'],
    )
    const { scenes, entities } = script.behaviors
    for (const id of ['s036', 's037'])
      assert.deepEqual(scenes[id].onEnter.selection, { kind: 'use', value: 'legacy-001' })
    for (const e of [entities.s034.e573, entities.s035.e594])
      assert.deepEqual(e.triggerActivation, { kind: 'use', value: { on: 'interact', range: 2 } })
    for (const id of ['e604', 'e605', 'e606']) {
      assert.deepEqual(entities.s036[id].auto.selection, { kind: 'disabled' })
      assert.equal(sceneRuntime.s036.entities[id].fixedFrame, 0)
    }
    assert.deepEqual(entities.s034.e581.auto.cursor.at, { kind: 'completed' })
    assert.deepEqual(sceneRuntime.s034.entities.e575.motion.move.to, {
      col: 93,
      row: 50,
      height: 0,
    })
  }
  return { hidden, active, party: ['li-xiaoyao'], steward: [x, y], alarmPending: true }
}
