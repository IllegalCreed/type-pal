import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { denParty } from './capital-den-party.mjs'
import { memoryCamera } from './capital-memories.mjs'
import { beat, poses } from './capital-motion.mjs'
import { cameraAt, hasInk } from './story-world-frames.mjs'
import { changeRows, compact, leader, member } from './suzhou-world-draws.mjs'

const pan = [
  ...Array.from({ length: 28 }, (_, i) => [1184, 1212 - 4 * i]),
  ...Array.from({ length: 8 }, (_, i) => [1184, 1118 + 14 * i]),
]
const dive = Array.from({ length: 19 }, (_, i) => [1184, 400 + 24 * i])
const climbers = [
  [1200, 1208],
  [1216, 1200],
  [1216, 1184],
  [1200, 1176],
  [1184, 1168],
  [1168, 1160],
  [1168, 1144],
  [1184, 1136],
  [1200, 1128],
  [1216, 1120],
  [1232, 1112],
]
export function denCamera(q) {
  if (/^s14[0-3]$/u.test(q.world.scene)) return memoryCamera(q)
  const who = leader(q)
  return (
    (who && same(q.world.camera, cameraAt(who.position))) ||
    (q.world.scene === 's138' && [...pan, ...dive].some((c) => same(c, q.world.camera)))
  )
}
export function denPresence(rows, flash, cut) {
  const first = rows.find((q) => q.cast.some((a) => a.id === 'e2343'))
  const kill = rows.find((q) => q.id > first.id && !q.cast.some((a) => a.id === 'e2338'))
  assert(first.id > cut.at(-1).id && kill && kill.id > first.id)
  return (id, q) => {
    const sword = dive.some((c) => same(c, q.world.camera))
    switch (id) {
      case 'e2337':
        return q.id < flash[0].id
      case 'e2338':
        return q.id >= flash[0].id && q.id < kill.id
      case 'e2339':
      case 'e2340':
        return (
          q.id < cut[0].id && !sword && q.id < rows.find((v) => same(v.world.camera, dive[0])).id
        )
      case 'e2342':
        return sword
      case 'e2343':
        return q.id > cut.at(-1).id
    }
  }
}
const focus = (v) => v.row.world.camera
const frame = (v) => v.row
// L21693 writes to global object 44, the forgotten-flower pickup at the
// Yuhang inn. Keep the original evidence, and keep the den local in Reforge.
function innPickup({ r, original, save, story }, { commands }) {
  const before = JSON.parse(original)
  const raw = commands[21693]
  assert.deepEqual([raw.opcode, raw.operands, commands[38415].itemId], [19, [44, 85, 0], 127])
  const steps = story.causes.filter((c) => c.phase === 'command')
  if (r.engine === 'game') {
    const start = before.gs.allEventObjects[43]
    assert.deepEqual(
      [start.id, start.triggerLabel, start.sState, start.x, start.y],
      [43, 'L_38412', 1, 1456, 696],
    )
    assert.deepEqual(
      steps
        .filter((c) => c.ip === 21693)
        .map((c) => [c.scene, c.actor, c.command.opcode, c.command.operands]),
      [['s138', 2341, 19, [44, 85, 0]]],
    )
    assert.deepEqual(save.gs.allEventObjects[43], { ...start, x: 85, y: 0 })
    return
  }
  assert.equal(r.engine, 'reforge')
  const start = before.world.script.entityPos.s002.e43
  assert.deepEqual(start, { col: 89, row: -2, height: 0 })
  const den = steps.filter((c) => c.scene === 's138' && c.occurrence.self?.entity === 'e2341')
  assert(den.length)
  for (const c of den) {
    const op = c.occurrence.command.command ?? c.occurrence.command
    for (const target of [op.target, ...(op.targets ?? [])]) {
      if (target?.entity) assert.equal(target.scene, 's138', 'foreign entity in den')
    }
  }
  assert.deepEqual(save.world.script.entityPos.s002.e43, start, 'inn pickup moved')
}

export function den(ctx, source, room) {
  innPickup(ctx, source)
  const game = ctx.r.engine === 'game'
  const { sword, descent, approach } = source.poisonLady
  const cameras = changeRows(room, focus)
  assert.deepEqual(cameras.map(focus), [
    ...Array.from({ length: 13 }, (_, i) => [1392 - 16 * i, 1320 - 8 * i]),
    ...pan,
    ...climbers,
    ...sword.map((q) => q.camera),
    ...Array.from({ length: 5 }, (_, i) => [1232 - 4 * i, 1112 - 2 * i]),
  ])
  const order = cameras.map(frame)
  beat(order, 13, 40)
  beat(order, 41, 48)
  beat(order, 49, 59)
  beat(order, 60, 79)
  beat(order, 80, 83)
  const cut = order[60]
  const spell = poses(
    room,
    game,
    'e2342',
    sword.map((q) => [...q.position, 0, 0]),
  )
  assert.deepEqual(
    spell.map((q) => q.id),
    order.slice(60, 79).map((q) => q.id),
  )
  for (const q of spell) assert(!hasInk(q) && !q.cast.some((a) => member(a.id)))
  for (const [id, p] of [
    ['e2337', [1280, 1168, 3, 9]],
    ['e2339', [1424, 1240, 1, 1]],
    ['e2340', [1424, 1256, 0, 0]],
  ])
    poses(room, game, id, [p])
  const demon = poses(room, game, 'e2338', [
    [1264, 1192, 0, 1],
    [1264, 1192, 0, 0],
    [1280, 1200, 0, 1],
    [1296, 1208, 0, 0],
    [1312, 1216, 0, 1],
    [1312, 1216, 0, 0],
    [1312, 1216, 0, 2],
    [1312, 1216, 0, 3],
  ])
  beat(demon, 2, 5, 200)
  const impact = ctx.recording.events.filter((e) => e.kind === 'sfx-start' && e.atMs > cut.atMs)
  assert.deepEqual(
    impact.map((e) => e.asset),
    [95, 269],
  )
  beat(impact, 0, 1, 800)
  for (const [i, e] of impact.entries()) assert(Math.abs(e.atMs - demon[6 + i].atMs) < 90)
  const master = poses(room, game, 'e2343', [
    [1344, 1040, 1, 3],
    ...[...descent, ...approach].map(([pos, f]) => [...pos, 1, f]),
    [1328, 1192, 0, 0],
    [1328, 1192, 3, 9],
  ])
  beat(master, 0, descent.length)
  beat(master, descent.length + 1, descent.length + 4, 200)
  const cleared = room.find(
    (v) => v.row.id > master[0].id && !v.pass.actors.get('e2338').visible,
  ).row
  assert(cleared.id > master.at(-3).id && cleared.id < order[80].id)
  const teams = compact(room, (v) => v.row.cast.filter((a) => member(a.id)).map((a) => a.asset))
  assert.deepEqual(teams, [[7, 2], [7], [7, 2], [2, 7], [], [2, 7]])
  const { positions, stance, exitPhase } = denParty(ctx, source, room, order)
  return {
    shared: { teams, positions, stance },
    frames: {
      exitPhase,
      sword: spell.map((q) => q.id),
      master: master.map((q) => q.id),
      demon: demon.map((q) => q.id),
    },
  }
}
