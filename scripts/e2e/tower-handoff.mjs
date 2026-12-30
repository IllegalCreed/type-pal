import assert from 'node:assert/strict'
import { releasedStride } from './mountain-dialogue.mjs'
import { actorRenderPasses } from './native-actor-passes.mjs'
import { foot } from './story-world-frames.mjs'
import { caveBeats } from './suzhou-cave-party.mjs'
import { bindSuzhouEntry, suzhouEntry } from './suzhou-stage-entry.mjs'
import { renderPasses } from './suzhou-world-draws.mjs'
import { bridgeRipples } from './tower-ripples.mjs'
import { bridgeWater } from './tower-water.mjs'

// Outside the eight-tile pursuit radius a 0x4c still spends a walk frame.
// L41105 has four such steps, a stand command and three wait/reset ticks.
// Reforge counts all eight in its hostile gait, including the rests.
const stride = (beat) => (beat % 8 < 4 ? beat % 8 : 0)
function chaseStep(step, phase, position) {
  const ip = 41105 + phase
  const next = (phase + 1) % 8
  const pose = (p) => ({
    ip: 41105 + p,
    idle: 0,
    frame: stride(p),
    facing: 'down',
    position,
    layout: 4,
    autoFrames: 16,
  })
  const op = step.occurrence.command
  assert.deepEqual([step.occurrence.ip, step.before, step.after], [ip, pose(phase), pose(next)])
  if (phase < 5) {
    const command = phase < 4 ? [0x4c, [8, 0, 0]] : [0x0f, [65535, 0, 0]]
    assert.deepEqual([op.op, op.opcode, op.operands], ['raw', ...command])
  } else if (phase < 7) assert.deepEqual([op.op, op.advance], ['end', true])
  else assert.deepEqual([op.op, op.reset, op.resetTo, op.idleFrames], ['end', true, 41105, 0])
}

function pursuitClock(story, game, start, guard, beats, limit) {
  const phase = game ? guard.autoIp - 41105 : (guard.frameDebug.gait ?? 0)
  assert(Number.isSafeInteger(phase) && phase >= 0 && (!game || phase < 8))
  assert.equal(guard.frame, stride(phase))
  const events = story.events.filter(
    (e) => e.order < limit && e.kind === 'actor' && e.id === 'e2752',
  )
  const steps = story.causes.filter(
    (c) => c.order < limit && c.actor === 2752 && c.phase === 'auto-step',
  )
  assert.equal(steps.length, game ? beats.length : 0)
  let current = guard
  let cursor = 0
  function check(tick, source, state) {
    const e = events[cursor++]
    assert(e, `missing e2752 ${source} at ${tick}`)
    assert.deepEqual([e.scene, e.sceneVisit, e.tick, e.source], ['s166', 1, tick, source])
    if (cursor > 1) assert.deepEqual(e.before, current)
    assert.deepEqual(e.state, state)
    current = state
    return e
  }
  check(game ? start + 1 : start, 'observe:causal', guard)
  for (const [i, beat] of beats.entries()) {
    const { tick, order } = beat
    assert.equal(tick, start + i + 1)
    const gait = phase + i + 1
    const frame = stride(gait)
    if (game) {
      const step = steps[i]
      assert.deepEqual([step.scene, step.sceneVisit, step.tick], ['s166', 1, tick])
      assert(step.order > order)
      chaseStep(step, (gait - 1) % 8, guard.position)
      if (frame !== current.frame)
        assert.equal(
          check(tick, 'commit:monsterChasePlayer', { ...current, frame }).order,
          step.order - 2,
        )
      const next = check(tick, 'observe:causal', { ...current, autoIp: step.after.ip })
      assert.equal(next.order, step.order - 1)
    } else {
      const debug = current.frameDebug
      const gaitOwner = debug.gaitOwner ?? events[cursor].state.frameDebug.gaitOwner
      assert.equal(gaitOwner.source, 'hostile')
      if (!debug.gaitOwner) assert.equal(gait, 1)
      const advanced = check(tick, 'before:render', {
        ...current,
        frameDebug: { ...debug, gait, gaitOwner, lastMovedWorldTick: tick },
      })
      assert(advanced.order > order)
      if (frame !== current.frame)
        check(tick, 'render:world', { ...current, frame, frameRendered: frame })
    }
  }
  assert.equal(cursor, events.length)
  return phase
}

function resumePursuit(head, story, game, result) {
  const { previousTrace: prior, previousPresentation: film, startTick } = suzhouEntry(story, game)
  if (!prior) return result
  const id = 'e2752'
  const guard = prior.final.actors[id]
  const pixel = (p) => (game ? p : foot(p))
  const position = pixel(guard.position)
  const party = pixel(prior.final.actors.party.position)
  assert.deepEqual([prior.final.tick, party, position], [startTick, [1024, 720], [928, 832]])
  assert.deepEqual([guard.facing, guard.visible, guard.state, guard.sprite], ['down', true, 2, 470])
  if (game) assert.equal(guard.auto, 'L_41105')
  const last = film.worlds[film.frames.at(-1).world].cast.find((a) => a.id === id)
  assert.deepEqual([last.frame, last.position, last.facing], [guard.frame, position, guard.facing])
  const limit = story.inputs[0].order
  const beats = (caveBeats(story, game, []).get(1) ?? []).filter((b) => b.order < limit)
  const phase = pursuitClock(story, game, startTick, guard, beats, limit)
  const draws = new Map()
  const leader = new Map()
  for (const [k, e] of actorRenderPasses(story)) {
    if (e.id === 'party') leader.set(k, e.state.position)
    if (e.id === id) {
      assert(!draws.has(k))
      draws.set(k, e.state)
    }
  }
  const projection = new Map()
  for (const pass of story.worldRenders) {
    if (pass.order >= limit) break
    const count = beats.filter((b) => b.order < pass.order).length
    assert.deepEqual([pass.scene, pass.sceneVisit, pass.tick], ['s166', 1, startTick + count])
    const a = draws.get(pass.renderId)
    assert.deepEqual(leader.get(pass.renderId), prior.final.actors.party.position)
    assert.deepEqual([a.drawOrder, a.geometry.worldRect], [2, [911, 801, 34, 38]])
    const frame = stride(phase + count)
    assert.deepEqual(
      [a.position, a.facing, a.drawStatus, a.frameSource, a.frame],
      [guard.position, guard.facing, 'drawn', 'drawn', frame],
    )
    assert.equal(a.assetId, game ? 470 : 'sprite-470')
    projection.set(pass.renderId, frame)
  }
  const frames = result ?? new Map()
  for (const row of head) {
    const pass = story.worldRenders.findLast((p) => p.atMs <= row.atMs)
    assert(projection.has(pass.renderId))
    const claims = frames.get(row.id) ?? new Map()
    assert(!claims.has(id))
    claims.set(id, projection.get(pass.renderId))
    frames.set(row.id, claims)
  }
  return frames
}

// Leaves on separate automatic runners can reach the same barrier at
// once. The runtime then writes the party for each runner before delivering
// their completion callbacks. Require ordered, disjoint batches, not just
// equal counts. A batch may not straddle two frames or reuse a runner.
function checkBatch(batch, start, write, end) {
  assert.deepEqual(start.clock, end.clock)
  for (const key of ['runId', 'runnerId', 'activityId']) {
    assert(Number.isSafeInteger(end[key]))
    assert.equal(start[key], end[key])
  }
  assert.equal(end.clock.engine, 'reforge')
  assert(Number.isSafeInteger(end.clock.frameId))
  if (batch) {
    assert(
      batch.start.order < start.order &&
        batch.write.order < write.order &&
        batch.end.order < end.order,
    )
  }
  if (!batch || batch.end.order < write.order) {
    return {
      firstWrite: write.order,
      firstEnd: end.order,
      runners: new Set([end.runId]),
      start,
      write,
      end,
    }
  }
  assert(start.order < batch.firstWrite && write.order < batch.firstEnd)
  assert.equal(batch.start.phase, start.phase)
  assert.deepEqual(batch.end.clock, end.clock)
  assert(!batch.runners.has(end.runId))
  batch.runners.add(end.runId)
  return { ...batch, start, write, end }
}

// Reforge republishes the party after every completed background leaf,
// including a wait that began in the preceding fragment. Match these writes
// one for one. Only a proven republication can be absent from the motion
// sequence. The original commits and every native draw remain in the trace.
function strideView(story) {
  const { previousTrace, previousPresentation, startTick, stepFrame, payload } = suzhouEntry(
    story,
    false,
  )
  const prior = previousTrace?.final.actors.party
  if (!prior) return story
  const limit = story.inputs[0].order
  const party = story.events.filter(
    (e) => e.order < limit && e.kind === 'actor' && e.id === 'party',
  )
  const writes = party.filter((e) => e.source === 'commit:refreshRuntimeProjection')
  const causes = story.causes.filter((c) => c.order < limit)
  const ends = causes.filter((c) => c.phase === 'leaf-completed')
  assert.equal(writes.length, ends.length)
  if (!writes.length) return story
  const refresh = new Set()
  let last = party[0]
  assert.deepEqual(last.state, prior)
  for (const event of party.slice(1)) {
    assert.deepEqual(event.before, last.state)
    last = event
  }
  let batch
  for (const [i, end] of ends.entries()) {
    const event = writes[i]
    const { occurrence, scene, sceneVisit, tick } = end
    const { self, timing, command } = occurrence
    assert.deepEqual(
      [event.scene, event.sceneVisit, event.tick, end.source],
      [scene, sceneVisit, tick, 'script-runner-core'],
    )
    assert.deepEqual([sceneVisit, scene, timing, command.kind], [1, self.scene, 'auto', 'leaf'])
    assert(/^e\d+$/u.test(self.entity))
    const action = command.command
    const wait = action.kind === 'wait'
    if (!wait) {
      assert(['animEntity', 'setEntityFrame', 'setEntityFacing'].includes(action.kind))
      assert.deepEqual(action.target, self)
    }
    const start = causes.find(
      (c) =>
        c.runId === end.runId &&
        c.occurrence?.id === occurrence.id &&
        c.phase === (wait ? 'wait-end' : 'command'),
    )
    assert(start && start.order < event.order && event.order < end.order)
    assert.deepEqual(
      [start.scene, start.sceneVisit, start.occurrence],
      [scene, sceneVisit, occurrence],
    )
    batch = checkBatch(batch, start, event, end)
    if (wait) {
      const armed =
        causes.find((c) => c.phase === 'wait-start' && c.waitId === start.waitId) ??
        previousTrace.causes.find((c) => c.phase === 'wait-start' && c.waitId === start.waitId)
      assert(armed && armed.deadline <= start.now)
      assert.deepEqual([armed.runnerId, armed.activityId], [end.runnerId, end.activityId])
      assert.deepEqual(
        [start.reason, armed.runId, armed.occurrence],
        ['deadline', end.runId, occurrence],
      )
    }
    assert.deepEqual(event.state, event.before)
    refresh.add(event)
  }
  if (!prior.walking) return story
  const motion = { ...story, events: story.events.filter((e) => !refresh.has(e)) }
  bindSuzhouEntry(motion, payload, stepFrame, previousTrace, previousPresentation, startTick)
  return motion
}

// L23626 moves the party back one cell without clearing Game's input
// walking flag. The last key closes the guardian's dialogue. Both poses
// already show standing frames, so no frame substitution is allowed.
export function towerEntry(head, report, story, source) {
  if (report.engine !== 'game' || report.fragment !== '130') {
    const motion = report.engine === 'game' ? story : strideView(story)
    const result = releasedStride(head, report, motion, source)
    return source.spec.start.scene === 's166'
      ? resumePursuit(head, story, report.engine === 'game', result)
      : result
  }
  const { previousTrace: prior, previousPresentation: film, startTick } = suzhouEntry(story, true)
  const { scene, facing, position } = source.spec.start
  const party = prior.final.actors.party
  const move = prior.causes.find((c) => c.phase === 'command' && c.ip === 23626)
  assert.deepEqual([move.scene, move.actor, move.occurrence.command.opcode], [scene, 2404, 0x6e])
  const moves = prior.events.filter(
    (e) => e.kind === 'actor' && e.id === 'party' && e.order > move.order,
  )
  const step = moves[0]
  assert.deepEqual([step.order, step.source], [move.order + 1, 'commit:applyRawOpcode'])
  const [x, y] = step.before.position
  assert(step.before.walking)
  assert.deepEqual(step.state, { ...step.before, position: [x - 16, y + 8] })
  assert.deepEqual(
    moves.map((e) => e.state),
    party.walking ? [party] : [step.state, { ...step.state, walking: false }],
  )
  assert.deepEqual(moves.at(-1).state, party)
  const end = film.worlds[film.frames.at(-1).world]
  assert.deepEqual(
    [end.scene, prior.final.tick, party.position, party.facing],
    [scene, startTick, foot(position), facing],
  )
  for (const id of ['party', 'party-member-1']) {
    const actor = end.cast.find((a) => a.id === id)
    assert.deepEqual([actor.facing, actor.frame], ['up', 6])
  }
  const release = prior.inputs.at(-1)
  const first = story.inputs[0]
  assert(release.trusted && !release.repeat && first.trusted && !first.repeat)
  assert.deepEqual(
    [release.type, release.key, first.type, first.key],
    ['keyup', 'Space', 'keydown', 'ArrowUp'],
  )
  const passes = story.worldRenders.filter((p) => p.order < first.order)
  const visit = passes[0].sceneVisit
  const idle = (caveBeats(story, true, []).get(visit) ?? []).filter((b) => b.order < first.order)
  for (const [i, b] of idle.entries()) assert.equal(b.tick, startTick + i + 1)
  const changes = story.events.filter(
    (e) => e.kind === 'actor' && e.id === 'party' && e.order < first.order,
  )
  assert.deepEqual(changes[0].state, party)
  assert.equal(changes.length, party.walking && idle.length ? 2 : 1)
  if (changes[1]) {
    const stop = changes[1]
    assert.equal(stop.tick, idle[0].tick)
    assert(stop.order > idle[0].order)
    assert.deepEqual(stop.before, party)
    assert.deepEqual(stop.state, { ...party, walking: false })
  }
  const draws = new Map()
  for (const [id, e] of actorRenderPasses(story)) if (e.id === 'party') draws.set(id, e.state)
  for (const pass of passes) {
    const a = draws.get(pass.renderId)
    assert.deepEqual([pass.scene, pass.sceneVisit, a.position], [scene, visit, party.position])
    assert.deepEqual(
      [a.facing, a.drawStatus, a.frameSource, a.frame],
      [facing, 'drawn', 'drawn', 6],
    )
  }
  for (const row of head)
    assert(story.worldRenders.findLast((p) => p.atMs <= row.atMs).order < first.order)
}

// The marker and the native park can be several world draws apart.
// Project only poses proven by this actor's complete local clock.
export function towerHandoff(project) {
  assert.equal(typeof project, 'function')
  return (head, report, story, source, pool, tail, inspected) => {
    const result = project(head, report, story, source, pool, tail, inspected) ?? new Map()
    const render = renderPasses(story)
    const config = { ...source, game: report.engine === 'game', report }
    const groups = Map.groupBy([...head, ...tail], (row) => row.world.scene)
    for (const scene of ['s156', 's168']) {
      const frames = groups.get(scene)
      if (!frames) continue
      const room = frames.map((row) => ({ row, pass: render(row) }))
      const water = bridgeWater(config, story, room)
      const ids = new Set(water.phases.keys())
      if (scene === 's156') {
        const ripples = bridgeRipples(config, story, room)
        for (const id of ripples.phases.keys()) {
          assert(!ids.has(id))
          ids.add(id)
        }
      }
      for (const { row, pass } of room) {
        const claims = result.get(row.id) ?? new Map()
        for (const id of ids) {
          const state = pass.actors.get(id)
          const visible = row.cast.filter((a) => a.id === id)
          assert.equal(visible.length, Number(state.drawStatus === 'drawn'))
          if (!visible.length) continue
          assert(!claims.has(id))
          assert.equal(state.frame, visible[0].frame)
          claims.set(id, state.frame)
        }
        result.set(row.id, claims)
      }
    }
    return result
  }
}
