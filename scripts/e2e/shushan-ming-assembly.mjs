import assert from 'node:assert/strict'
import { admitsEventSprite } from './native-actor-passes.mjs'
import { originalRun } from './shushan-pillar-script.mjs'
import { asset } from './story-world-frames.mjs'
import { compact, directions, pixel, renderPasses } from './suzhou-world-draws.mjs'

const close = ([x, y], [a, b]) => Math.abs(x - a) < 1e-7 && Math.abs(y - b) < 1e-7
const heading = (x, y) => (y < 0 ? (x < 0 ? 1 : 2) : x < 0 ? 0 : 3)

// L24660 exits obliquely. PAL snaps both coordinates as soon as one axis is close.
// Reforge follows the line at constant speed. Both must submit the actual waypoints.
function expectWalk(route, command, game, patrol = true) {
  const [u, v, half] = command.operands
  const target = [32 * u + 16 * half, 16 * v + 8 * half]
  const speed = command.opcode === 0x7c ? 4 : 3
  const stride = Math.hypot(2 * speed, speed)
  for (let step = 1; step < 64; step++) {
    const [x, y] = route.at(-1).at
    const dx = target[0] - x
    const dy = target[1] - y
    const length = Math.hypot(dx, dy)
    const face = heading(dx, dy)
    const diagonal = Math.abs(Math.abs(dx) - 2 * Math.abs(dy)) < 1e-7
    const finish =
      game || (patrol && diagonal && speed === 3)
        ? Math.min(Math.abs(dx), Math.abs(dy)) < 2 * speed || length <= stride + 1e-7
        : length <= stride + 1e-7
    let at = target
    if (!finish)
      at = game
        ? [x + Math.sign(dx) * speed * 2, y + Math.sign(dy) * speed]
        : [x + (dx * stride) / length, y + (dy * stride) / length]
    route.push({ at, face, frame: finish ? 0 : [0, 1, 0, 2][step % 4] })
    if (finish) return
  }
  assert.fail('unbounded assembly movement')
}

function plan(source, foreground, actor, game) {
  const { commands } = source
  const number = actor.id + 1
  const cues = foreground.filter((ip) => commands[ip].operands?.[0] === number)
  const leave = cues.filter((ip) => commands[ip].opcode === 0x24)
  assert.equal(leave.length, 1)
  const entry = Number(actor.autoLabel.slice(2))
  const exit = commands[leave[0]].operands[1]
  const route = [{ at: [actor.x, actor.y], face: actor.direction, frame: 0 }]
  const visits = []
  const turns = []
  const steps = []
  for (const ip of [entry, exit]) {
    for (const pc of originalRun(source, ip)) {
      const c = commands[pc]
      if (ip === exit && c.op === 'end') break
      steps.push(pc)
      if (c.opcode === 0x10 || c.opcode === 0x7c) {
        expectWalk(route, c, game)
        visits.push([pc, route.length - 1])
      } else if (c.opcode === 0x0f && ip === entry) turns.push(directions[c.operands[0]])
      else if (c.opcode === 0x49 && ip === exit) assert.deepEqual(c.operands, [65535, 0, 0])
      else assert.equal(c.op, 'end')
    }
  }
  assert.equal(commands[steps.at(-1)].opcode, 0x49)
  const stop = visits.findLast(([pc]) => pc < exit)[1]
  turns.unshift(directions[route[stop].face])
  for (const ip of cues)
    if (commands[ip].opcode === 0x16) turns.push(directions[commands[ip].operands[1]])
  return { entry, exit, steps, visits, route, stop, turns: compact(turns, (x) => x) }
}

function bind(row, pass, actor, game) {
  const id = `e${actor.id}`
  const key = `${id} at frame ${row.id}`
  const s = pass.actors.get(id)
  assert(s, `missing render ${key}`)
  const poses = row.cast.filter((q) => q.id === id)
  const at = pixel(s.position, game)
  if (!s.visible) {
    assert(!poses.length && s.drawStatus === 'not-drawn', `hidden draw ${key}`)
    return { at, visible: false, id: row.id }
  }
  const rect = s.geometry.worldRect
  const [x, y, w, h] = rect
  const camera = pass.view.camera
  assert(close([x + Math.floor(w / 2), y + h], [at[0], at[1] + 7]), `anchor ${key}`)
  const admitted = admitsEventSprite(rect, camera)
  assert.equal(s.drawStatus === 'drawn', admitted, `native draw ${key}`)
  // Edge-only contact can enqueue a blit without a pixel inside the final viewport.
  const inside = admitted && x + w > camera.x && y + h > camera.y
  assert.equal(poses.length, Number(inside), `submitted draw ${key}`)
  if (inside) {
    const [p] = poses
    assert(close(p.position, at), `foot ${key}`)
    assert.deepEqual(
      [p.asset, p.rect, p.drawOrder, p.frameResourceId, p.facing, p.frame],
      [actor.spriteNum, rect, s.drawOrder, s.frameResourceId, s.facing, s.frame],
      `pose ${key}`,
    )
    assert.equal(asset(s.assetId), actor.spriteNum, `asset ${key}`)
    assert.equal(Math.floor(p.frame / 3), directions.indexOf(s.facing), `facing ${key}`)
  }
  return { at, visible: true, inside, facing: s.facing, frame: s.frame, id: row.id }
}

function movementTicks(commands, visits, stop, moves, passes, game, id) {
  let start = 0
  for (const [pc, end] of visits) {
    const cadence = commands[pc].opcode === 0x7c ? 2 : 1
    for (let k = start + 1; k <= end; k++) {
      if (k === stop + 1) continue
      const elapsed = passes[moves[k]].tick - passes[moves[k - 1]].tick
      // PAL alternates fast walks by object parity. Authored automatic tracks
      // have a one-beat wait between consecutive waypoints.
      if (k === 1 && game && cadence === 2) assert(elapsed === 1 || elapsed === 2, id)
      else if (k === start + 1) assert.equal(elapsed, !game && start > 0 ? 2 : 1, id)
      else assert.equal(elapsed, cadence, `${id} L${pc} cadence`)
    }
    start = end
  }
}

function inspect(actor, source, front, part, passes, actions, game) {
  const id = `e${actor.id}`
  assert.deepEqual([actor.sState, actor.nSpriteFrames, actor.currentFrameNum], [1, 3, 0], id)
  const { entry, exit, steps, visits, route, stop, turns } = plan(source, front, actor, game)
  let expectedDeparture
  if (game) {
    const calls = actions.filter((c) => c.actor === actor.id && c.phase === 'command')
    assert.equal(calls[0]?.tick, passes[0].tick + 1, `entry activation ${id}`)
    expectedDeparture = calls.find((c) => c.ip === exit)?.tick
    assert.deepEqual(
      compact(calls, (c) => c.ip),
      steps,
      `auto commands ${id}`,
    )
  } else {
    const runs = actions.filter(
      (c) => c.phase === 'run-started' && c.author?.entity === id && c.author.channel === 'auto',
    )
    assert.deepEqual(
      runs.map((c) => c.author.behavior),
      ['default', 'legacy-001'],
      `auto starts ${id}`,
    )
    assert.equal(runs[0].tick, passes[0].tick, `entry activation ${id}`)
    expectedDeparture = runs[1].tick + 1
  }
  const samples = part.map((q, i) => bind(q, passes[i], actor, game))
  const hide = samples.findIndex((s) => !s.visible)
  assert(hide > 0 && samples.slice(hide).every((s) => !s.visible), `exit ${id}`)
  const moves = samples.flatMap((s, i) => (!i || !close(s.at, samples[i - 1].at) ? [i] : []))
  assert.equal(moves.length, route.length, `path length ${id}`)
  for (const [step, index] of moves.entries()) {
    const pose = samples[index]
    const expected = route[step]
    const key = `${id} at frame ${pose.id}`
    assert(close(pose.at, expected.at), `step ${key}`)
    assert(pose.visible, `hidden waypoint ${key}`)
    assert.equal(pose.facing, directions[expected.face], `move facing ${key}`)
    if (pose.inside) assert.equal(pose.frame % 3, expected.frame, `walk frame ${key}`)
  }
  const arrive = moves[stop]
  const depart = moves[stop + 1]
  movementTicks(source.commands, visits, stop, moves, passes, game, id)
  assert.equal(passes[depart].tick, expectedDeparture, `departure activation ${id}`)
  const lineup = samples.slice(arrive, depart)
  assert(
    lineup.every((p) => p.inside && p.frame % 3 === 0),
    `standing draw ${id}`,
  )
  const seen = compact(lineup, (p) => p.facing)
  assert.deepEqual(seen, turns, `lineup turns ${id}`)
  const first = samples.findIndex((s) => s.inside)
  const last = samples.findLastIndex((s) => s.inside)
  assert(first < arrive && last >= depart, `partial march ${id}`)
  assert(
    samples.slice(first, last + 1).every((s) => s.inside),
    `interrupted march ${id}`,
  )
  return {
    program: [entry, exit],
    waypoints: visits.map(([pc, k]) => [pc, samples[moves[k]].id, ...samples[moves[k]].at]),
    first: samples[first].id,
    firstMove: samples[moves[1]].id,
    departureTick: passes[depart].tick,
    arrive: samples[arrive].id,
    turns: seen,
    depart: samples[depart].id,
    last: samples[last].id,
    hidden: samples[hide].id,
    poses: moves.length,
    draws: last - first + 1,
  }
}

export function mingAssembly(ctx, source, part) {
  const game = ctx.r.engine === 'game'
  const lookup = renderPasses(ctx.story)
  const passes = part.map(lookup)
  const visit = passes[0].sceneVisit
  const actions = ctx.story.causes.filter((c) => c.scene === 's153' && c.sceneVisit === visit)
  const front = originalRun(source, 24148)
  for (const [i, p] of passes.entries()) {
    assert.equal(p.sceneVisit, visit)
    assert.equal(p.renderId, passes[0].renderId + i, 'missing native pass')
    assert.equal(part[i].id, part[0].id + i, 'interrupted s153')
    assert.deepEqual(part[i].world.camera, [1520, 296])
  }
  const result = {}
  for (let n = 2479; n <= 2488; n++) {
    const actor = source.scenes.s153.eventObjects.find((e) => e.id === n)
    result[`e${n}`] = inspect(actor, source, front, part, passes, actions, game)
  }
  // L24559–72 dispatches five groups separated by four one-beat waits.
  let wave = 0
  const base = result.e2480.departureTick
  for (let ip = 24559; ip <= 24572; ip++) {
    const c = source.commands[ip]
    if (c.opcode === 9) wave += Math.max(1, c.operands[0])
    else {
      const id = `e${c.operands[0] - 1}`
      assert.equal(result[id].departureTick, base + wave, `exit wave ${id}`)
    }
  }
  const dots = Object.values(result)
  assert(
    Math.max(...dots.map((a) => a.arrive)) < Math.min(...dots.map((a) => a.depart)),
    'incomplete lineup',
  )
  return result
}

// L24057 and L24082 launch PAL's automatic walk. Reforge authors both moves in
// the foreground, whose constant speed preserves the two short final strides.
export function linApproach(source, poses, game) {
  const { commands } = source
  const lin = source.scenes.s145.eventObjects.find((a) => a.id === 2401)
  const route = [{ at: [lin.x, lin.y], face: lin.direction, frame: lin.currentFrameNum }]
  const stops = [route[0].at]
  for (const [cue, target] of [
    [24057, 23914],
    [24082, 23917],
  ]) {
    assert.deepEqual([commands[cue].opcode, ...commands[cue].operands], [0x24, 2402, target, 0])
    assert.equal(commands[target].opcode, 0x10)
    expectWalk(route, commands[target], game, false)
    const at = route.at(-1).at
    stops.push(at)
    const turn = commands[target + 1]
    assert.deepEqual([turn.opcode, ...turn.operands], [0x0f, 2, 0, 0])
    route.push({ at, face: 2, frame: 0 })
  }
  const expected = compact(route, ({ at, face, frame }) => [
    lin.spriteNum,
    face * 3 + frame,
    directions[face],
    ...at,
  ])
  assert.deepEqual(poses, expected, 'Yueru approach poses')
  return stops
}
