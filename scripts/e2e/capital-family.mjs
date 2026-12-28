import assert from 'node:assert/strict'
import { stride } from './capital-patrol.mjs'
import { verifyReforgeTimerRegistration } from './runtime-wait-history.mjs'
import { destination, walkEvents } from './suzhou-city-paths.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { changeRows, pixel } from './suzhou-world-draws.mjs'

const ids = ['e2002', 'e2003', 'e2004', 'e2005']
const word = (x) => (x << 16) >> 16

// Derive a full sequence, including positions outside the camera, from
// the original directed orders. Nudges advance the gait without turning.
// Slow (0x11) and fast (0x7c) motion share the two-tick clock.
function plan(actor, commands, game) {
  const id = `e${actor.id}`
  let pos = [actor.x, actor.y],
    dir = actor.direction,
    phase = 0
  const sequence = [],
    moves = []
  const record = (beats, nudgeStep) =>
    sequence.push({ pos, dir, frame: dir * 3 + cycle[phase % 4], beats, nudgeStep })
  function face(d, beats) {
    dir = d
    phase = 0
    record(beats)
  }
  function nudge(ip, clock) {
    const {
      opcode,
      operands: [, dx, dy],
    } = commands[ip]
    assert.equal(opcode, 108)
    pos = [pos[0] + word(dx), pos[1] + word(dy)]
    moves.push(pos)
    phase++
    record(clock, id === 'e2005' && clock ? { dx: word(dx), dy: word(dy) } : undefined)
  }
  function walk(ip) {
    const q = commands[ip]
    const speed = { 16: 3, 17: 2, 124: 4 }[q.opcode]
    assert(speed)
    const to = destination(q.operands)
    let beats
    do {
      const step = stride(pos, { ip, speed, to }, game)
      pos = step.pos
      dir = step.dir
      phase = step.advance ? phase + 1 : 0
      moves.push(pos)
      record(beats)
      beats = speed === 3 ? 1 : 2
    } while (pos !== to)
  }
  record()
  if (id === 'e2005') {
    face(1)
    walk(19214)
    walk(19215)
    nudge(19082)
    nudge(19084, 1)
    nudge(19110)
    nudge(19112, 1)
    walk(19233)
    walk(19234)
  } else {
    for (let i = 19217; i < 19225; i++) nudge(i, 1)
    if (id === 'e2002') {
      for (const ip of [19126, 19139, 19141, 19143, 19156, 19158, 19167]) {
        const {
          opcode,
          operands: [owner, d],
        } = commands[ip]
        assert.deepEqual([opcode, owner], [22, 2003])
        face(d, { 19141: 1, 19143: 8, 19158: 2 }[ip])
      }
      walk(19242)
      face(1)
      face(2)
      for (let i = 19247; i <= 19250; i++) walk(i)
      face(2, 1)
      face(0)
    } else {
      const first = id === 'e2003'
      walk(first ? 19226 : 19229)
      face(first ? 3 : 1, 1)
      if (first) walk(19238)
      walk(19239)
    }
  }
  return { sequence, moves }
}
function pagePoses(room, pages, game) {
  for (const [j, page] of pages.entries()) {
    const v = room.find((s) => s.row.id === page.frame)
    const i = j + 1
    const ask = i >= 20
    const clouds = ask
      ? [672, 1264, 0]
      : i >= 16
        ? [704, 1472, i === 16 ? 2 : 1]
        : [656, 1496, i <= 10 || i === 15 ? 2 : 0]
    const stand = (id, [x, y, d]) => assert(checkPose(v, game, id, [x, y], d, d * 3))
    stand('e2002', clouds)
    if (i <= 15) {
      stand('e2003', i === 15 ? [672, 1472, 3] : [592, 1512, 2])
      stand('e2004', i === 15 ? [704, 1488, 1] : [624, 1528, 2])
      stand('e2005', i >= 4 && i <= 8 ? [672, 1488, 0] : [688, 1480, 0])
    } else for (const id of ids.slice(1)) assert(!v.pass.actors.get(id).visible)
    const party = v.row.cast
      .filter((a) => a.id.startsWith('party'))
      .sort((a, b) => a.id.localeCompare(b.id))
    assert.deepEqual(
      party.map((a) => [...a.position, a.frame]),
      ask
        ? [
            [656, 1272, 6],
            [608, 1296, 6],
          ]
        : [
            [672, 1456, i >= 18 ? 9 : 0],
            [624, 1432, 0],
          ],
    )
  }
}
// Each of Jin Yuan's two-step repeats waits between nudges. A gameplay
// frame may finish a timer and advance the walk tick before resuming the
// flow. Bind both commands and paints to the actual timer on that frame.
function timedNudges(calls, timer, end, last, next, step, key) {
  const target = { scene: 's108', entity: 'e2005' }
  const body = [
    { kind: 'nudgeEntity', target, ...step },
    { kind: 'animEntity', target },
    { kind: 'wait', ms: timer.ms },
  ]
  const path = timer.occurrence.path.slice(0, -1)
  assert.equal(path.at(-1), 'body', key)
  const leaves = calls.filter(
    (c) =>
      c.phase === 'command' &&
      c.runId === timer.runId &&
      c.occurrence.path[1] === path[1] &&
      c.occurrence.command.kind === 'leaf',
  )
  assert.equal(leaves.length, 2 * body.length, key)
  assert.equal(leaves[2].occurrence.id, timer.occurrence.id, key)
  assert.equal(end.occurrence.id, timer.occurrence.id, key)
  assert(leaves[2].order < timer.order && end.order < leaves[3].order, key)
  for (const [i, call] of leaves.entries()) {
    const first = i < body.length
    const index = i % body.length
    assert.deepEqual(call.occurrence.path, [...path, index], key)
    assert.deepEqual(call.occurrence.command.command, body[index], key)
    assert.deepEqual(call.clock, first ? timer.clock : end.clock, key)
    assert.equal(call.tick, first ? last.tick : next.tick, key)
  }
}

// Timelines and wait commands use gameplay milliseconds, not the phase
// of the independent 100 ms locomotion clock. actingRun already binds
// each cue to the first clock at its deadline. Compare its authored
// interval with the native script and require the corresponding paints.
function sceneBeats(story) {
  const cues = new Map()
  const commands = story.causes.filter(
    (c) => c.phase === 'command' && c.occurrence?.timing === 'interactive',
  )
  for (const [index, c] of commands.entries()) {
    const q = c.occurrence.command
    if (q.kind !== 'sceneTimeline' || c.scene !== 's108') continue
    let i = index
    for (const cue of q.cues) {
      for (const leaf of cue.body) {
        const call = commands[++i]
        assert.deepEqual(call.occurrence.command.command, leaf.command)
        const id = leaf.command.target?.entity
        if (!ids.includes(id)) continue
        if (!cues.has(id)) cues.set(id, [])
        cues.get(id).push({ order: call.order, origin: c, at: cue.atMs })
      }
    }
  }
  const clocks = story.causes.filter((c) => c.phase === 'clock')
  return (id, changes, j, beats, key, nudgeStep) => {
    const v = changes[j],
      last = changes[j - 1]
    const elapsed = v.row.atMs - last.row.atMs
    assert(Math.abs(elapsed - 100 * beats) < 90, key)
    const events = cues.get(id)
    const latest = (p) => events.findLast((a) => a.order < p.pass.order)
    const start = latest(last),
      stop = latest(v)
    if (stop && stop.order > last.pass.order) {
      assert.equal(start?.origin, stop.origin, key)
      assert.equal(stop.at - start.at, 100 * beats, key)
      return
    }
    if (nudgeStep || (id === 'e2002' && (j === 11 || j === 12))) {
      const prev = changes[j - 2].pass
      const calls = story.causes.filter(
        (c) =>
          c.order > prev.order && c.order < v.pass.order && c.occurrence?.self?.entity === 'e2005',
      )
      const timer = calls.findLast((c) => c.phase === 'wait-start' && c.order < last.pass.order)
      assert(timer, key)
      verifyReforgeTimerRegistration(timer, clocks[0])
      assert.equal(timer.ms, 100 * beats, key)
      const due = clocks.find((c) => c.order > timer.order && !c.frozen && c.now >= timer.deadline)
      const end = calls.find((c) => c.phase === 'wait-end' && c.waitId === timer.waitId)
      assert(end && due && end.order > last.pass.order && end.reason === 'deadline', key)
      assert.deepEqual(end.clock, due.clock, key)
      if (nudgeStep) timedNudges(calls, timer, end, last.pass, v.pass, nudgeStep, key)
      return
    }
    assert.equal(v.pass.tick - last.pass.tick, beats, key)
  }
}
export function family(ctx, source, views, actors, pages) {
  const room = views[0].rooms.at(-1),
    game = ctx.r.engine === 'game'
  const result = {}
  const schedule = game ? null : sceneBeats(ctx.story)
  for (const id of ids) {
    const actor = actors.get('s108').get(id)
    const { sequence, moves } = plan(actor, source.commands, game)
    const events = walkEvents(ctx.story, id)
    assert.deepEqual(
      events.map((m) => pixel(m.state.position, game)),
      moves,
      `${id} path`,
    )
    const seen = room.filter((v) => v.pass.actors.get(id).visible)
    const changes = changeRows(seen, (v) => {
      const a = v.pass.actors.get(id)
      return [a.position, a.facing]
    })
    assert.equal(changes.length, sequence.length, `${id} pose count`)
    let j = 0,
      drawn = 0
    for (const v of seen) {
      if (v === changes[j + 1]) j++
      const { pos, dir, frame, beats, nudgeStep } = sequence[j]
      if (beats && v === changes[j]) {
        const span = v.pass.tick - changes[j - 1].pass.tick
        const key = `${id} pose ${j} at frame ${v.row.id}`
        if (schedule) schedule(id, changes, j, beats, key, nudgeStep)
        else assert.equal(span, beats, key)
      }
      if (checkPose(v, game, id, pos, dir, frame)) drawn++
    }
    assert(drawn > 0)
    result[id] = { steps: moves.length, poses: sequence.length, drawn }
  }
  pagePoses(room, pages, game)
  if (views[1]) for (const v of views[1].rooms[0]) checkPose(v, game, 'e2002', [672, 1264], 0, 0)
  return result
}
