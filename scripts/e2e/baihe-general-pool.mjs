import assert from 'node:assert/strict'
import { asset, compact, hasInk, sprite } from './story-world-frames.mjs'
import { exposure } from './suzhou-cave-stage.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { member } from './suzhou-world-draws.mjs'

function landingOrders({ game, trace, commands }) {
  const moves = trace.causes.filter(
    (c) =>
      c.scene === 's059' &&
      c.phase === 'command' &&
      (game ? c.ip >= 12182 && c.ip <= 12241 : c.occurrence.timing === 'interactive'),
  )

  function commandsOf(kind, ips) {
    const changes = moves.filter((c) =>
      game ? ips.includes(c.ip) : c.occurrence.command.command?.kind === kind,
    )
    assert.equal(changes.length, ips.length, kind)
    if (game)
      assert.deepEqual(
        changes.map((c) => [c.ip, c.command]),
        ips.map((ip) => [ip, commands[ip]]),
      )
    return changes
  }
  const hero = commandsOf('setPartyFacing', [12189, 12191, 12193, 12195, 12197, 12206, 12217])
  const actors = commandsOf('setEntityFacing', [12208, 12210, 12216, 12219, 12221])
  const last = moves.filter((c) =>
    game ? c.ip === 12238 : c.occurrence.command.command?.kind === 'setParty',
  )
  if (!game)
    assert.deepEqual(
      actors.map((c) => c.occurrence.command.command.target.entity),
      ['e984', 'e984', 'e983', 'e983', 'e983'],
    )
  const raw = commands.slice(12190, 12223).filter((c) => c.opcode === 9)
  assert.deepEqual(
    raw.map((c) => c.operands[0]),
    [30, 10, 6, 8, 2, 8, 7, 4, 2, 5, 6, 4],
  )
  return { hero, actors, finish: last.at(-1) }
}
function promptReveal(views, game) {
  assert.deepEqual(
    compact(views.map((v) => v.row.fading)),
    game ? [false, true, false] : [true, false],
  )
  const fade = views.filter((v) => v.row.fading)
  const ms = fade.at(-1).row.atMs - fade[0].row.atMs
  assert(ms >= 490 && ms < 690, 'blood pool reveal')
  assert(fade.length > 1 && fade.every((v) => !hasInk(v.row)))
  let alpha = 1
  for (const { row: q } of views) {
    if (q.fading) {
      if (game) assert.equal(q.effects.paletteFade, 'in')
      else {
        assert(q.effects.paletteFade <= alpha)
        alpha = q.effects.paletteFade
      }
    } else if (q === views[0].row && game) assert(q.black)
    else assert(q.lit && !q.backdropBlack)
  }
  return { first: views[0].row.id, firstLight: views.find((v) => !v.row.black).row.id, ms }
}
export function generalPool(stage) {
  const { config, rooms } = stage
  const { game } = config
  const { hero, actors, finish } = landingOrders(config)
  const pool = rooms.at(-1)
  const first = pool.filter((v) => v.pass.order < hero[5].order)
  const second = pool.slice(first.length)
  const reveals = [promptReveal(first, game), promptReveal(second, game)]
  const frames = []
  for (const [i, view] of pool.entries()) {
    const { row: q, pass } = view
    const key = `blood pool ${q.id}`
    assert.equal(asset(q.effects.music), 83, key)
    if (i === 0 && game) assert(q.black && q.effects.fieldMotion.shift === -4)
    else exposure(q, game)
    const phase = hero.findLastIndex((c) => c.order < pass.order)
    const turn = actors.filter((c) => c.order < pass.order).length
    const united = pass.order > finish.order
    const expected =
      phase < 5
        ? [273, [1744, 1800], 'down', [0, 1, 2, 3, 2][phase]]
        : [2, [1760, 1792], phase === 5 ? 'right' : 'down', phase === 5 ? 9 : 0]
    const lead = sprite(q)
    assert.deepEqual([lead.asset, lead.position, lead.facing, lead.frame], expected, key)
    const members = q.cast.filter((a) => member(a.id))
    assert.equal(members.length, united ? 3 : 1, key)
    if (united) {
      assert(!hasInk(q) && !q.fading)
      for (const j of [1, 2]) {
        const a = sprite(q, `party-member-${j}`)
        assert.deepEqual(
          [a.asset, a.position, a.facing, a.frame],
          [j === 1 ? 3 : 7, [1760 + 16 * j, 1792 - 8 * j], 'down', 0],
          key,
        )
      }
    } else if (phase >= 5) {
      const ling = [1, 1, 1, 0, 3, 0][turn],
        yue = [3, 0, 1, 1, 1, 1][turn]
      assert(checkPose(view, game, 'e983', [1792, 1792], ling, 3 * ling))
      assert(checkPose(view, game, 'e984', [1728, 1808], yue, 3 * yue))
    }
    frames.push([phase, turn, united])
  }
  const flow = compact(frames)
  assert.deepEqual(flow, [
    ...[0, 1, 2, 3, 4, 5].map((n) => [n, 0, false]),
    [5, 1, false],
    [5, 2, false],
    [6, 3, false],
    [6, 4, false],
    [6, 5, false],
    [6, 5, true],
  ])
  return { flow, reveals }
}
