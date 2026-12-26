import assert from 'node:assert/strict'
import { asset, compact, hasInk } from './story-world-frames.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { directions, member } from './suzhou-world-draws.mjs'

function turns(raw, a) {
  const path = []
  let tick = 0
  for (let i = Number(a.autoLabel.slice(2)); raw[i].op !== 'end'; i++) {
    const cmd = raw[i]
    tick++
    if (cmd.opcode === 9) tick += cmd.operands[0] - 1
    else {
      assert.equal(cmd.opcode, 15)
      path.push({ tick, dir: cmd.operands[0], ip: i })
    }
  }
  assert.equal(path.length, 4)
  return path
}
function auditTurns({ trace, game, commands }, a, room) {
  const id = `e${a.id}`
  const plan = turns(commands, a)
  const actual = trace.causes.filter((c) =>
    game
      ? c.phase === 'auto-step' && c.actor === a.id && c.occurrence.command?.opcode === 15
      : c.scene === 's066' &&
        c.phase === 'command' &&
        c.occurrence.command.command?.kind === 'setEntityFacing' &&
        c.occurrence.command.command.target.entity === id,
  )
  assert.deepEqual(
    actual.map((c) => (game ? c.occurrence.ip : c.occurrence.command.command.facing)),
    plan.map((q) => (game ? q.ip : directions[q.dir])),
  )
  const first = room[0].row
  const seen = new Set()
  for (const view of room) {
    const { row, pass } = view
    const count = actual.filter((c) => c.order < pass.order).length
    const dir = count ? plan[count - 1].dir : a.direction
    if (!seen.has(count)) {
      const tick = count ? plan[count - 1].tick : 0
      assert(Math.abs(row.atMs - first.atMs - 100 * tick) < 65, `${id} turn ${tick}`)
      if (game) assert.equal(row.id - first.id, tick)
      seen.add(count)
    }
    assert(checkPose(view, game, id, [a.x, a.y], dir, dir))
  }
  assert.deepEqual([...seen], [0, 1, 2, 3, 4])
  return plan.map((q) => [q.tick, q.dir])
}
export function generalQuake(stage, film) {
  const { config, sources, rooms } = stage
  const { game, commands } = config
  const room = rooms[1].filter((v) => !v.row.cinematic)
  const handoff = room[0].row
  assert.deepEqual(
    commands.slice(12170, 12176).map((c) => [c.opcode, ...c.operands]),
    [
      [53, 90, 0, 0],
      [54, 0, 0, 0],
      [67, 26, 0, 0],
      [9, 25, 0, 0],
      [71, 117, 0, 0],
      [55, 0, 0, 14],
    ],
  )
  const phases = compact(room.map((v) => v.row.effects.fieldMotion.shift))
  assert.deepEqual(
    phases,
    Array.from({ length: 25 }, (_, i) => (i % 2 ? -4 : 4)),
  )
  if (game) assert.equal(room.length, 25)
  for (const [i, { row: q }] of room.entries()) {
    const fx = q.effects
    assert(q.lit && !q.fading && !hasInk(q) && !fx.wave && !fx.dither && !q.backdropBlack)
    assert.equal(asset(fx.music), 26)
    assert.deepEqual(q.world.camera, [320, 176])
    assert.deepEqual(
      q.cast.filter((a) => member(a.id)).map((a) => [a.asset, a.position, a.facing, a.frame]),
      [[232, [480, 288], 'down', 0]],
    )
    if (game)
      assert.deepEqual(
        [fx.caller, fx.shake, fx.paletteNumber, fx.nightPalette],
        [12173, 89 - i, 0, false],
      )
    else assert.deepEqual([fx.shake, fx.tint], [4, [255, 255, 255]])
  }
  const poses = []
  for (const a of sources.get('s066').values()) poses.push([a.id, auditTurns(config, a, room)])
  assert(Math.abs(film.startAtMs - handoff.atMs - 2500) < 70, 'wrong prelude duration')
  return { phases, poses }
}
