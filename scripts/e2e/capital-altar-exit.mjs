import assert from 'node:assert/strict'
import { walkPoses } from './capital-motion.mjs'
import { actorRenderPasses } from './native-actor-passes.mjs'
import { walkEvents, zoneBarriers } from './suzhou-city-paths.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { pixel } from './suzhou-world-draws.mjs'

export const leaveAltar = [...walkPoses(25, 1104, 568, -6, 3, 0), [944, 648, 0, 0]]

// A menu save runs another world update. The first post-load draw can
// also follow several automatic strides. Require the exact prefix from
// the predecessor, including strides that precede any visible render.
function entry(seed, game, id) {
  if (game) {
    const { x, y, scriptedFrame } = seed.gs.npcs.find((a) => a.id === id)
    return { point: [x, y], phase: scriptedFrame }
  }
  const { col, row, height } = seed.world.script.entityPos.s115[`e${id}`]
  const s = seed.sceneRuntime.s115.entities[`e${id}`]
  const point = pixel([col, row, height], false)
  if (id === 2136) return { point, phase: s.fixedFrame }
  // The eleventh scripted nudge hands Lin to the auto walk. markGait
  // consumes explicitAnimation on the first actual step, not at launch.
  const { explicitAnimation, gait, move } = s.motion
  assert.deepEqual(
    [s.facing, move.owner, pixel([move.to.col, move.to.row, move.to.height], false)],
    ['down', 'e2146', leaveAltar.at(-1).slice(0, 2)],
  )
  if (explicitAnimation !== undefined) {
    assert.deepEqual([point, explicitAnimation, gait], [leaveAltar[10].slice(0, 2), 11, undefined])
    return { point, phase: explicitAnimation }
  }
  assert.deepEqual([gait.source, gait.owner], ['auto', 'e2146'])
  assert(gait.phase > 11)
  return { point, phase: gait.phase }
}
// Opening the save menu can span the bubble's short fifth pose. The
// resume cursor, not the time of the last dialogue, owns its next edge.
function resume(t, game, seed, live) {
  if (game) {
    const { ip, idleFrameCount: idle = 0 } = seed.gs.npcs.find((a) => a.id === 2136).autoCursor
    assert(ip >= 20707 && ip <= 20711 && Number.isInteger(ip))
    assert(Number.isInteger(idle) && idle >= 0 && idle <= (ip === 20710 ? 7 : 0))
    const first = t.causes.find((c) => c.phase === 'command' && c.actor === 2136)
    assert.equal(first.ip, ip)
    const ticks = [0, 1, 0, 9 - idle, 1][ip - 20707]
    return { phase: ip === 20708 || ip === 20709 ? 5 : 4, next: first.atMs + 100 * ticks }
  }
  const { cursor, wait } = seed.sceneRuntime.s115.automatic.e2136
  const frames = cursor.resume.frames
  const index = frames.at(-1).index
  const duration = new Map([
    [0, 600],
    [1, 200],
    [3, 1000],
  ]).get(index)
  assert(duration && cursor.behavior === 'legacy-001')
  assert.deepEqual(
    frames,
    index === 0 ? [{ index }] : [{ index: 1, control: { kind: 'loop', phase: 'body' } }, { index }],
  )
  assert.equal(wait.durationMs, duration)
  assert(wait.remainingMs > 0 && wait.remainingMs <= duration)
  const start = live
    ? t.causes[0]
    : t.causes.find(
        (c) =>
          c.phase === 'command' &&
          c.occurrence?.self?.entity === 'e2136' &&
          c.occurrence.command.command?.kind === 'wait',
      )
  return { phase: index === 1 ? 5 : 4, next: start.atMs + wait.remainingMs }
}
function altarClock(t, game, seed, room, full, scenes, live) {
  const { point, phase } = entry(seed, game, 2136)
  const clock = resume(t, game, seed, live)
  assert.deepEqual([point, phase], [[1152, 576], clock.phase])
  const bubble = t.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (game
        ? c.actor === 2136 && c.command.opcode === 20
        : c.occurrence?.self?.entity === 'e2136' &&
          c.occurrence.command.command?.kind === 'setEntityFrame'),
  )
  const times = bubble.map((c) => c.atMs)
  if (full) assert(times.length >= 2)
  const pose = (n) => (n % 2 ? 9 - phase : phase)
  let tail = clock.next
  for (const [i, c] of bubble.entries()) {
    const frame = pose(i + 1)
    assert.equal(game ? c.command.operands[0] : c.occurrence.command.command.frame, frame)
    assert(Math.abs(c.atMs - tail) < 90, 'altar resume timing')
    if (i === 0) tail = c.atMs
    tail += frame === 5 ? 200 : 1000
  }
  if (times.length) tail = times.at(-1) + (pose(times.length) === 5 ? 200 : 1000)
  // At contact e2134 owns the scene before the two scanning
  // updates and the fade. The waiting loop cannot resume past that lock.
  let until = room.at(-1).row.atMs
  if (full && !game) {
    const barriers = zoneBarriers({ story: t, scene: 's115', scenes })
    assert.equal(barriers.size, 2)
    const lock = t.events.findLast(
      (e) => e.kind === 'control' && e.scene === 's115' && e.order < Math.min(...barriers),
    )
    assert.equal(lock.state, false)
    assert(lock.order > bubble.at(-1).order)
    until = lock.atMs
  }
  assert(tail > until - 90, 'missed active altar beat')
  for (const v of room) {
    const count = bubble.filter((c) => c.order <= v.pass.order).length
    checkPose(v, game, 'e2136', point, 0, pose(count))
    checkPose(v, game, 'e2145', [1184, 544], 0, 23)
  }
  return times
}
// The first resumed world draw can precede the presentation collector.
// Prove each stride from the native draws up to the first composite.
function initialStrides(story, game, id, start, moves, first) {
  let last = start
  const actors = new Map(actorRenderPasses(story).filter(([, a]) => a.id === id))
  for (const pass of story.worldRenders) {
    if (pass.order > first.order) break
    const index = start + moves.filter((m) => m.order < pass.order).length
    const [x, y, , frame] = leaveAltar[index]
    const actor = actors.get(pass.renderId)
    assert(actor && actor.scene === 's115' && actor.state.visible)
    const state = actor.state
    assert.deepEqual(
      [pixel(state.position, game), state.facing, state.frame, state.drawStatus],
      [[x, y], 'down', frame, 'drawn'],
    )
    assert(index === last || index === last + 1, 'undrawn initial exit stride')
    last = index
  }
  assert.equal(last, start + moves.filter((m) => m.order < first.order).length)
}
export function altarExit(room, game, story, seed, full, live, scenes) {
  const id = 'e2146'
  const { point, phase } = entry(seed, game, 2146)
  const start = leaveAltar.findIndex(([x, y]) => x === point[0] && y === point[1])
  assert(start >= (live ? 10 : 11) && start < leaveAltar.length - 1, 'invalid exit cursor')
  assert.equal(phase, game ? (start + 1) % 4 : start + 1, 'Lin exit phase')
  const moves = walkEvents(story, id)
  assert(moves.length)
  const exit = []
  for (const [i, m] of moves.entries()) {
    const next = leaveAltar[start + i + 1]
    assert(next)
    assert.deepEqual(pixel(m.before.position, game), leaveAltar[start + i].slice(0, 2))
    assert.deepEqual(pixel(m.state.position, game), next.slice(0, 2))
    if (i) assert.equal(m.tick, moves[0].tick + i, 'missing exit stride')
  }
  if (full) assert.equal(start + moves.length, leaveAltar.length - 1)
  if (live && full) initialStrides(story, game, id, start, moves, room[0].pass)
  let last
  for (const v of room) {
    const { pass, row } = v
    const index = start + moves.filter((m) => m.order < pass.order).length
    const visible = !full || pass.tick <= moves.at(-1).tick
    assert.equal(pass.actors.get(id).visible, visible, 'Lin exit beat')
    if (!visible) {
      assert(!row.cast.some((a) => a.id === id))
      continue
    }
    if (last !== index) {
      if (last !== undefined) assert.equal(index, last + 1, 'undrawn exit stride')
      exit.push(row.id)
      last = index
    }
    const [x, y, d, f] = leaveAltar[index]
    checkPose(v, game, id, [x, y], d, f)
  }
  if (full) assert.equal(last, leaveAltar.length - 1)
  return { exit, bubbles: altarClock(story, game, seed, room, full, scenes, live) }
}
