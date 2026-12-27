// L35624 and contact poses use the existing cave clocks. The swordsman's
// L16521 continues offscreen. It must remain independent of the hostile clock.
import assert from 'node:assert/strict'
import { admitFixedTiming } from './mountain-fights.mjs'
import { autoClock, stillClock } from './suzhou-cave-entities.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { leader, pixel } from './suzhou-world-draws.mjs'

export const fixedMountain = (a) =>
  [591, 625, 626].includes(a.spriteNum) && (!a.autoLabel || a.autoLabel === 'L_35624')

function flightClock({ game, commands, trace }, scene, a, id) {
  const entry = suzhouEntry(trace, game).payload
  const saved = game ? entry.gs.allEventObjects[a.id] : entry.world.script.entityPos[scene][id]
  const point = game ? [saved.x, saved.y] : pixel([saved.col, saved.row], false)
  if (game) assert([16521, 16522].includes(saved.autoCursor.ip))
  assert(point[0] > a.x && point[1] === a.y + 12 * 8)
  const receipts = trace.causes.filter(
    (c) =>
      c.scene === scene &&
      (game
        ? c.phase === 'auto-step' && c.actor === a.id
        : c.phase === 'leaf-completed' &&
          c.occurrence?.command.command?.kind === 'nudgeEntity' &&
          c.occurrence.command.command.target.entity === id),
  )
  let index = 0
  return (pass) => {
    while (receipts[index]?.order < pass.order) {
      const r = receipts[index++]
      if (game) {
        assert.deepEqual(
          [r.occurrence.ip, r.occurrence.command, r.before.position, r.before.frame],
          [16521, commands[16521], point, 1],
        )
        point[0] += 16
        assert.deepEqual([r.after.ip, r.after.position, r.after.frame], [16522, point, 1])
      } else {
        const op = r.occurrence.command.command
        assert.deepEqual([op.target, op.dx, op.dy], [{ scene, entity: id }, 16, 0])
        point[0] += 16
      }
    }
    return [point, 1]
  }
}

// The handoff inspects only the first and last room. Its frames can
// precede a fight in the same visit, so it has no battle frame index.
// Bind the stop to the trigger and hide command, then check every
// remaining batch still visits the hidden actor without advancing it.
export function stationaryUpdates({ trace, story, report, commands }, scene, a, down) {
  const id = `e${a.id}`
  const causes = trace.causes.filter((c) => c.scene === scene)
  const batches = causes.filter((c) => c.phase === 'auto-batch-start')
  const fights =
    trace === story ? report.encounters.filter((e) => e.id === id && e.scene === scene) : []
  if (!fights.length) {
    assert(!down)
    return batches
  }
  assert.equal(fights.length, 1)
  const actor = causes.filter((c) => c.actor === a.id)
  const script = actor.filter((c) => c.phase === 'command' && c.channel === 'trigger')
  const [start, , hide] = script
  assert.deepEqual(
    script.map((c) => c.ip),
    [start.ip, start.ip + 1, 41127, 41128, 41129],
  )
  assert.deepEqual([start.command, hide.command], [commands[start.ip], commands[41127]])
  assert.deepEqual(
    [a.triggerLabel, start.command.opcode, start.command.operands, hide.command.opcode],
    [`L_${start.ip}`, 7, [fights[0].team, 41075, 41073], 82],
  )
  const changes = trace.events.filter(
    (e) => e.kind === 'actor' && e.id === id && e.before?.state === 2 && e.state.state === -2,
  )
  assert.equal(changes.length, 1)
  const [change] = changes
  assert(change.order > hide.order && change.order < script[3].order)
  assert.equal(change.state.visible, false)
  const visits = actor.filter((c) => c.phase === 'auto-visit')
  assert.equal(visits.length, batches.length)
  for (const [i, batch] of batches.entries()) {
    const v = visits[i]
    assert.deepEqual([v.batchId, v.tick], [batch.batchId, batch.tick])
    const alive = batch.order < start.order
    if (down) assert.equal(alive, batch.order < down.turn)
    assert(batch.order < v.order && (alive ? v.order < start.order : batch.order > change.order))
    assert.equal(v.state, alive ? 2 : -2)
    assert(alive ? v.vanish === 0 : v.vanish > 0)
  }
  return batches.filter((b) => b.order < start.order)
}

function stationaryClock(config, scene, a, id, down) {
  const { game, commands, trace, definitions } = config
  const point = [a.x, a.y]
  if (id === 'e1884') return flightClock(config, scene, a, id)
  if (!a.autoLabel) return () => [point, a.currentFrameNum]
  admitFixedTiming(
    commands,
    definitions[scene].entities.find((e) => e.id === id),
    scene,
  )
  const calls = trace.causes.filter(
    (e) =>
      e.scene === scene &&
      (game
        ? e.phase === 'auto-step' && e.actor === a.id
        : e.occurrence?.timing === 'auto' && e.occurrence.self?.entity === id),
  )
  if (game) {
    const updates = stationaryUpdates(config, scene, a, down)
    assert.deepEqual(
      calls.map((c) => c.tick),
      updates.map((c) => c.tick),
      id,
    )
  }
  const frame = game
    ? stillClock(config, id, a, calls, a.nSpriteFrames)
    : autoClock(config, scene, id, calls, a.nSpriteFrames)
  return (pass) => [point, frame(pass)]
}

export function fixedMountainClocks(config, visits, trace, sources, active, battles) {
  const { game } = config
  const result = {}
  for (const room of visits) {
    const scene = room[0].pass.scene
    for (const [id, a] of sources.get(scene)) {
      if (!(id === 'e1884' || fixedMountain(a)) || !active(id, room[0].row)) continue
      const down = battles.find((f) => f.id === id)
      const sample = stationaryClock({ ...config, trace }, scene, a, id, down)
      let drawn = 0
      for (const view of room) {
        if (!active(id, view.row)) continue
        const [point, phase] = sample(view.pass)
        const turn = down?.before === view.row.id
        const [x, y] = leader(view.row).position
        const dir = turn
          ? x > point[0]
            ? y > point[1]
              ? 3
              : 2
            : y > point[1]
              ? 0
              : 1
          : a.direction
        const frame = dir * a.nSpriteFrames + (turn ? 0 : phase)
        if (checkPose(view, game, id, point, dir, frame)) {
          if (id === 'e1884') assert.fail('departed swordsman on screen')
          config.onStripPose?.(view.row.id, id, frame)
          drawn++
        }
      }
      result[id] = { drawn }
    }
  }
  return result
}
