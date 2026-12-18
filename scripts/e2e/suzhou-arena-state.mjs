import assert from 'node:assert/strict'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'

// Inspect the persisted world, before any readback movement could change Liu's trigger.
export function assertArenaSave(engine, save) {
  const hidden = [507, 508, 509]
  if (engine === 'game') {
    const { gs } = save
    const actors = gs.allEventObjects
    assert.deepEqual(
      [gs.mode, gs.wNumScene, gs.wNumMusic, gs.partyMembers],
      ['explore', 33, 14, [0, 1]],
    )
    assert.deepEqual(gs.party, { x: 1216, y: 784, facing: 'left' })
    assert.deepEqual(gs.camera, { x: 1056, y: 672 })
    assert.deepEqual(
      [gs.sceneOnEnterIp[24], gs.sceneOnEnterOverride[24], gs.sceneOnEnterIp[33]],
      [6941, undefined, 9041],
    )
    assert.deepEqual(
      hidden.map((id) => actors[id].sState),
      [0, 0, 0],
    )
    assert.equal(actors[508].scriptedFrame, 1)
    assert.deepEqual(
      [actors[425].triggerLabel, actors[425].autoLabel, actors[492].triggerLabel],
      ['L_6958', 'L_7039', 'L_6519'],
    )
    const a = actors[550]
    assert.deepEqual(
      [a.x, a.y, a.facing, a.spriteNum, a.sState, a.triggerLabel, a.triggerMode],
      [1200, 760, 'left', 405, 2, 'L_7703', 5],
    )
  } else {
    const { world, sceneRuntime } = save
    assert.deepEqual(save.position, {
      sceneId: 's032',
      pos: { col: 87, row: 11, height: 0 },
      facing: 'left',
    })
    assert.deepEqual(
      world.party.map((x) => x.id),
      ['li-xiaoyao', 'zhao-linger'],
    )
    assert.deepEqual(world.reserve, [])
    assert.deepEqual([world.audio.currentMusic, world.ambience], ['music.pal.014', 'day'])
    const {
      entityState,
      entityPos,
      behaviors: { scenes, entities },
    } = world.script
    assert.deepEqual(
      hidden.map((id) => entityState.s026[`e${id}`]),
      [0, 0, 0],
    )
    for (const [id, hook] of [
      ['s023', 'legacy-001'],
      ['s032', 'default'],
    ]) {
      assert.deepEqual(scenes[id].onEnter.cursor, { hook, at: { kind: 'completed' } })
    }
    for (const trigger of [entities.s025.e492.trigger, entities.s023.e425.trigger])
      assert.deepEqual(trigger.selection, { kind: 'use', value: 'legacy-001' })
    assert.equal(entities.s032?.e550, undefined)
    assert.deepEqual(entityPos.s032.e550, { col: 85, row: 10, height: 0 })
    assert.deepEqual(sceneRuntime.s032.entities.e550, { facing: 'left', motion: {} })
  }
  return { hidden, party: ['li-xiaoyao', 'zhao-linger'], greetingPending: true }
}

export function verifyFreshDialogue(rows, fresh, marker, { commands }, engine) {
  const game = engine === 'game'
  const first = rows.find((r) => r.slots.length)
  const at = rows.find((r) => r.id === marker.frameId)
  assert(first && at && at.atMs === marker.atMs && first.id <= at.id)
  assert.deepEqual(marker.position, [1200, 776])
  const { actors, routeDialogue, control, routeReady } = fresh.final
  assert.deepEqual([routeDialogue, control, routeReady], [true, false, false])
  const liu = actors.e550
  assert.deepEqual([liu.facing, liu.visible, liu.sprite, liu.state], ['down', true, 405, 2])
  if (game) assert.equal(liu.triggerMode, 2)
  else
    assert.deepEqual(liu.behavior.triggerActivation, {
      kind: 'use',
      value: { on: 'interact', range: 2 },
    })
  const line = commands[7706].text
  assert.equal(line, '咦，这不是刘兄吗？')
  let prior = ''
  for (const row of rows) {
    assert.equal(dialogueCursorIssue(row, row.marks), null)
    if (row.id < first.id) {
      assert(!row.marks.length)
      continue
    }
    assert(row.lit && !row.fading && !row.backdropBlack)
    assert.deepEqual(row.world.camera, [1040, 664])
    assert.equal(row.slots.length, 1)
    const [{ speaker, portrait, slot, lines, ids }] = row.slots
    assert.deepEqual([speaker, portrait, slot], [game ? '李逍遥∶' : 'spk.李逍遥', 1, 'bottom'])
    if (!game) assert.deepEqual(ids, ['dlg.2728'])
    const text = lines.join('')
    assert(line.startsWith(text) && text.startsWith(prior))
    assert.deepEqual(
      row.marks.filter((m) => m[0] !== 'cursor' && m[1] !== ''),
      [
        ['portrait', game ? 1 : 'portrait.pal.001', 231, game ? 99 : 98.5, 78, 91],
        ['title', game ? '李逍遥∶' : '李逍遥：', 4, 108],
        ...(text ? [['text', text, 20, 126]] : []),
      ],
    )
    if (row.id === marker.frameId) assert(text.length)
    prior = text
  }
}
