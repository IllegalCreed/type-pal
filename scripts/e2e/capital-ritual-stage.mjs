import assert from 'node:assert/strict'
import { altarExit, leaveAltar } from './capital-altar-exit.mjs'
import { poses, walkPoses } from './capital-motion.mjs'
import { verifyReforgeTimerRegistration } from './runtime-wait-history.mjs'
import { asset } from './story-world-frames.mjs'
import { destination, walkEvents } from './suzhou-city-paths.mjs'
import { cycle, settle } from './suzhou-party-clock.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { changeRows, directions, leader, pixel } from './suzhou-world-draws.mjs'

// Read the actual waits and both calls to L20713. A zero wait still
// yields one update. Rewriting a held sprite does not create a new pose.
function dance(commands) {
  const frames = [[0, 0, 0]]
  function group(page, tick, from, to) {
    for (let ip = from; ip <= to; ip++) {
      const c = commands[ip]
      if (c.op === 'end') return tick
      const [a, b] = c.operands
      if (c.opcode === 9) tick += Math.max(1, a)
      else if (c.opcode === 4) {
        assert([20713, 20750].includes(a) && ip <= 20620)
        tick = group(page, tick, a, 20776)
      } else {
        assert.equal(c.opcode, 15)
        assert.equal(a, 0)
        if (b !== frames.at(-1)[2]) frames.push([page, tick, b])
      }
    }
    return tick
  }
  group(0, 8, 20566, 20575)
  group(2, 1, 20580, 20602)
  group(5, 1, 20617, 20628)
  assert.equal(frames.length, 68)
  return frames
}

const altar = [
  [0, 0, 0],
  [5, 178, 1],
  [5, 180, 2],
  [5, 182, 3],
  [5, 184, 4],
  [5, 192, 5],
  [5, 194, 4],
  [5, 204, 5],
  [5, 206, 4],
  [7, 3, 5],
  [7, 5, 4],
  [12, 7, 5],
  [12, 9, 4],
  [14, 7, 5],
  [14, 9, 4],
]
const approach = [
  [1072, 536, 3, 9],
  [1066, 539, 0, 1],
  [1056, 544, 0, 0],
  ...walkPoses(8, 1056, 544, 6, 3, 3),
  [1104, 568, 2, 6],
]
// Game retains the incoming street gait across L20539. Every stationary
// update up to and including Search settles it once. L20635 walks to the
// current tile, so it settles once more without ever taking a step.
// Reforge materializes a new fixed spawn and starts a fresh gait instead.
function offeringStride(story, street, commands, game) {
  if (!game) return 0
  const search = story.events.find(
    (e) =>
      e.scene === 's100' &&
      e.id === 'e1838' &&
      e.kind === 'actor' &&
      e.source === 'commit:tickSceneInput' &&
      e.before?.facing === 'up' &&
      e.state.facing === 'left',
  )
  assert(search)
  const moves = walkEvents(story, 'party').filter(
    (e) => e.scene === 's100' && e.source === 'commit:tickSceneInput' && e.order < search.order,
  )
  const phases = moves.slice(-2).map((m) => {
    const { row } = street.find((v) => v.pass.order > m.order)
    assert.deepEqual(leader(row).position, m.state.position)
    return leader(row).frame % 3
  })
  const [prior, last] = phases
  let phase = last === 0 ? (cycle.indexOf(prior) + 1) % 4 : cycle.indexOf(last)
  assert.deepEqual(phases, [cycle[(phase + 3) % 4], cycle[phase]])
  const move = moves.at(-1)
  assert.deepEqual(move.state.position, [320, 384])
  assert(search.tick > move.tick)
  for (let tick = move.tick; tick < search.tick; tick++) phase = settle(phase)
  assert.deepEqual(destination(commands[20635].operands), [1104, 520])
  return settle(phase)
}
const young = (phase) => [
  [1104, 520, 3, 9],
  ...walkPoses(6, 1104, 520, 8, 4, 3, phase),
  ...[1, 0, 3, 0].map((d) => [1152, 544, d, 3 * d]),
]

function keyTimes({ steps }) {
  const times = [...steps.delivered]
    .filter(([a]) => a.reason.startsWith('confirm'))
    .map(([, b]) => b.atMs)
  assert.equal(times.length, 14)
  return times
}
function checkTime(time, origin, tick, where) {
  const diff = time - origin - 100 * tick
  assert(Math.abs(diff) < 90, `${where} off beat by ${diff.toFixed(1)}ms`)
}

// Closing the altar has three consecutive deadlines: one beat, an
// eleven-beat timeline and one final beat. Only those three boundaries
// round to the next gameplay frame. Cues inside the timeline share an
// origin, so rounding one cue must never shift the following cues.
function altarRestart(story, key, frame, audio) {
  const calls = story.causes.filter(
    (c) =>
      c.atMs >= key &&
      c.scene === 's115' &&
      c.occurrence?.self?.entity === 'e2145' &&
      c.occurrence.timing === 'interactive',
  )
  const music = calls.filter(
    (c) => c.phase === 'command' && c.occurrence.command.command?.kind === 'playMusic',
  )
  assert.equal(music.length, 1)
  const [command] = music
  assert.deepEqual(
    [command.occurrence.command.command.asset, audio.kind, audio.track],
    ['music.pal.032', 'music-start', 32],
  )
  const timers = calls.filter((c) => c.phase === 'wait-start')
  const ends = calls.filter((c) => c.phase === 'wait-end')
  const clocks = story.causes.filter((c) => c.phase === 'clock')
  assert.deepEqual([timers.length, ends.length], [13, 13])
  let rounding = 0
  for (const [i, timer] of timers.entries()) {
    verifyReforgeTimerRegistration(timer, clocks[0])
    const due = clocks.find((c) => c.order > timer.order && !c.frozen && c.now >= timer.deadline)
    const end = ends[i]
    assert(due && due.order < end.order && end.order < command.order)
    assert.deepEqual(
      [timer.runId, end.runId, end.waitId, end.reason, end.clock],
      [command.runId, command.runId, timer.waitId, 'deadline', due.clock],
    )
    if (i) {
      assert(timer.order > ends[i - 1].order)
      assert.deepEqual(timer.clock, ends[i - 1].clock)
    }
    if (i === 0 || i === 12) assert.equal(timer.ms, 100)
    else assert.equal(timer.deadline, timers[1].now + i * 100)
    if (i === 0 || i === 11 || i === 12) rounding += due.now - timer.deadline
  }
  assert.deepEqual(command.clock, ends.at(-1).clock)
  checkTime(command.atMs, key, 13, 'altar music command')
  checkTime(frame.atMs, key, 13, 'altar music frame')
  assert(command.atMs <= frame.atMs && command.atMs <= audio.atMs)
  checkTime(frame.atMs, command.atMs, 0, 'altar frame dispatch')
  checkTime(audio.atMs, command.atMs, 0, 'altar audio dispatch')
  return rounding
}

export function ritualMusic(ctx) {
  const keys = keyTimes(ctx)
  const events = ctx.recording.events.filter((e) => e.kind.startsWith('music-')).slice(-3)
  const changes = changeRows(
    ctx.rows.filter((q) => q.lit && q.world.scene === 's115'),
    (q) => asset(q.effects.music) ?? 0,
  )
  assert.deepEqual(
    changes.map((q) => asset(q.effects.music) ?? 0),
    [32, 64, 0, 32],
  )
  for (const [i, [page, tick]] of [
    [5, 1],
    [5, 209],
    [14, 13],
  ].entries()) {
    const e = events[i],
      q = changes[i + 1]
    const key = keys[page - 1]
    const rounding = i === 2 && ctx.r.engine === 'reforge' ? altarRestart(ctx.story, key, q, e) : 0
    checkTime(e.atMs, key + rounding, tick, `music ${i}`)
    assert(Math.abs(e.atMs - q.atMs) < 90, `unbound music change ${q.id}`)
  }
  return (q, i) => {
    if (i) return 32
    if (q.world.scene === 's100') return 53
    if (q.id < changes[1].id) return 32
    if (q.id < changes[2].id) return 64
    return q.id < changes[3].id ? 0 : 32
  }
}
export function altarDeparture(room, game, story) {
  // A free world step can precede the E2E marker or the menu. Count
  // every stride after the actual return of control separately from the
  // scripted departure. No extra beat can be hidden inside the timeline.
  const ready = story.events.findLast(
    (e) =>
      e.kind === 'control' && e.state && e.scene === 's115' && e.order <= room.at(-1).pass.order,
  )
  assert(ready)
  const tail = walkEvents(story, 'e2146').filter((e) => e.order > ready.order)
  for (const [i, m] of tail.entries()) {
    assert.equal(m.tick, ready.tick + i + 1)
    assert.deepEqual(pixel(m.state.position, game), leaveAltar[11 + i].slice(0, 2))
  }
  for (const v of room) {
    if (v.pass.order < ready.order) continue
    const index = tail.filter((m) => m.order < v.pass.order).length
    const [x, y, d, f] = leaveAltar[10 + index]
    checkPose(v, game, 'e2146', [x, y], d, f)
  }
  return tail
}

export function altarCast(ctx, source, views) {
  const room = views[0].rooms.at(-1),
    game = ctx.r.engine === 'game'
  const times = [room[0].row.atMs, ...keyTimes(ctx)]
  function actor(n, x, y, plan) {
    const frames = poses(
      room,
      game,
      `e${n}`,
      plan.map(([, , f]) => [x, y, 0, f]),
    )
    for (const [i, [p, t]] of plan.entries()) checkTime(frames[i].atMs, times[p], t, `e${n} #${i}`)
  }
  const master = dance(source.commands)
  actor(2145, 1184, 544, master)
  actor(2136, 1152, 576, altar)
  const route = [...approach, ...leaveAltar.slice(0, 11)]
  const tail = altarDeparture(room, game, ctx.story)
  const lin = poses(
    room.filter((v) => !tail.length || v.pass.order < tail[0].order),
    game,
    'e2146',
    route,
  )
  for (const [i, r] of lin.entries()) {
    if (i)
      checkTime(
        r.atMs,
        i < approach.length ? times[12] : times[14],
        i < approach.length ? i + 1 : i - 10,
        `Lin ${i}`,
      )
  }
  const pose = (q) => [...leader(q).position, directions.indexOf(leader(q).facing), leader(q).frame]
  const li = changeRows(
    room.map((x) => x.row),
    pose,
  )
  const phase = offeringStride(ctx.story, views[0].rooms.at(-2), source.commands, game)
  const path = young(phase)
  assert.deepEqual(li.map(pose), path)
  for (const [i, [page, t]] of [
    [10, 1],
    [12, 9],
    [14, 6],
    [14, 12],
  ].entries())
    checkTime(li[i + 7].atMs, times[page], t, `Li ${i}`)
  for (const v of views.flatMap((view) => view.rooms.at(-1))) {
    for (let n = 2137; n <= 2144; n++) {
      const a = source.scenes.s115.eventObjects.find((a) => a.id === n),
        st = v.pass.actors.get(`e${n}`)
      assert(st.visible)
      assert.deepEqual(pixel(st.position, game), [a.x, a.y])
    }
  }
  if (views.length > 1) {
    const fresh = views[1].rooms[0]
    altarExit(fresh, game, ctx.fresh, ctx.save, false, false)
  }
  return { master, altar, route, young: path.map(([x, y, d]) => [x, y, d]) }
}
