import assert from 'node:assert/strict'
import { monkStart, monkStep } from './jade-gate-ambient.mjs'
import { walkEvents } from './suzhou-city-paths.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { activeWorldTicks, directions, pixel } from './suzhou-world-draws.mjs'

const id = 'e939'
const foot = (p) => pixel([p.col, p.row, p.height], false)

// A field landing on a static zone reserves the next two world beats
// for contact and dispatch. No automatic motion or slow-rest bit ages
// there. A direct conversation with another actor does not reserve them.
function roadClock({ story, steps }, source, state) {
  const held = new Set()
  for (const [index, target] of [
    [0, 'e941'],
    [3, 'e937'],
  ]) {
    const zone = source.definitions.s056.entities.find((e) => e.id === target)
    assert(zone.zone && zone.pages[0].triggerActivation.on === 'touch')
    const last = steps.walks[index].at(-1)
    const input = story.events.find((e) => e.order === last.order)
    assert.equal(input.source, 'commit:player.input')
    const dispatch = story.causes.find(
      (c) =>
        c.phase === 'run-started' && c.author?.entity === target && c.author.channel === 'trigger',
    )
    const scans = story.causes.filter(
      (c) =>
        c.phase === 'cadence' &&
        !c.frozen &&
        c.after.tick > c.before.tick &&
        c.order > input.order &&
        c.order < dispatch.order,
    )
    assert.deepEqual(
      scans.map((c) => c.after.tick),
      [input.tick + 1, input.tick + 2],
      `${target} touch lead`,
    )
    for (const c of scans) held.add(c.order)
  }
  let rest = state.rest
  const ticks = []
  for (const c of story.causes) {
    if (
      c.scene !== 's056' ||
      c.phase !== 'cadence' ||
      c.frozen ||
      c.before.tick === c.after.tick ||
      held.has(c.order)
    )
      continue
    if (!rest) ticks.push(c.after.tick)
    rest = !rest
  }
  return ticks
}

function waits(trace, start, reached, state) {
  const stream = trace.causes.filter(
    (c) => c.occurrence?.self?.entity === id && c.occurrence.timing === 'auto',
  )
  const commands = stream.filter((c) => c.phase === 'command')
  // A live patrol does not dispatch the same move again at the segment
  // boundary. Bind it to its original command and still check every slot.
  const { previousTrace, payload } = suzhouEntry(trace, false)
  if (previousTrace) {
    const move = previousTrace.causes.findLast(
      (c) =>
        c.phase === 'command' &&
        c.occurrence?.self?.entity === id &&
        c.occurrence.timing === 'auto',
    )
    const active = (c) => c.phase === 'cadence' && c.scene === 's056'
    const activation = (c) => c.lifecycle.activations.find((a) => a.entity === id)
    const before = activation(previousTrace.causes.findLast(active))
    assert(before && !before.aborted && before.activityId === move.activityId)
    assert.deepEqual(activation(trace.causes.find(active)), before)
    assert.deepEqual(payload.sceneRuntime.s056.automatic[id].cursor.resume.frames, [
      { index: start * 2 },
    ])
    for (const c of commands) {
      assert.deepEqual([c.activityId, c.runId], [move.activityId, move.runId])
    }
    commands.unshift(move)
  }
  const complete = state.leg === state.path.length
  const count = reached.length * 2 + (complete ? 2 : 1)
  assert.equal(commands.length, count, 'road monk command count')
  for (const [i, c] of commands.entries()) {
    const slot = start * 2 + i
    const finalSlot = state.path.length * 2
    const kind =
      slot === finalSlot
        ? 'setEntityState'
        : slot === finalSlot + 1
          ? 'finishStep'
          : slot % 2
            ? 'wait'
            : 'moveEntity'
    assert.deepEqual(c.occurrence.path, ['initial', slot])
    const command = c.occurrence.command.command ?? c.occurrence.command
    assert.equal(command.kind, kind)
    if (kind === 'finishStep') assert.deepEqual(command.next, { kind: 'complete' })
    if (kind === 'moveEntity') {
      assert.deepEqual(
        [command.target.entity, command.speed, foot(command.to)],
        [id, 'slow', state.path[slot / 2]],
      )
    }
    if (kind === 'wait') {
      assert.equal(command.ms, 100)
      const timer = stream.filter((t) => t.occurrence.id === c.occurrence.id)
      const begin = timer.find((t) => t.phase === 'wait-start'),
        end = timer.find((t) => t.phase === 'wait-end')
      const arrived = reached[(i - 1) / 2]
      assert(
        arrived.order < c.order &&
          c.order < begin.order &&
          begin.order < end.order &&
          end.order < commands[i + 1].order,
      )
      assert.deepEqual(
        [begin.tick, begin.ms, begin.deadline, end.waitId, end.reason],
        [arrived.tick, 100, begin.now + 100, begin.waitId, 'deadline'],
      )
      const due = trace.causes.find(
        (t) => t.phase === 'clock' && !t.frozen && t.order > begin.order && t.now >= begin.deadline,
      )
      assert.deepEqual(end.clock, due.clock, 'road monk waypoint deadline')
      assert.deepEqual(commands[i + 1].clock, due.clock, 'road monk resumed too late')
    }
  }
  if (!complete) return
  const exit = commands.at(-2)
  const command = exit.occurrence.command.command
  assert.deepEqual([command.target.scene, command.target.entity, command.state], ['s056', id, 0])
  const commits = trace.events.filter(
    (e) => e.kind === 'actor' && e.id === id && e.before?.visible && !e.state.visible,
  )
  assert.equal(commits.length, 1, 'monk exit commit')
  assert(exit.order < commits[0].order && commits[0].order < commands.at(-1).order)
  return exit.order
}

function stored(save, game, state, exited) {
  if (game) {
    const a = save.gs.allEventObjects[939]
    assert.deepEqual(
      [[a.x, a.y], a.scriptedFrame, a.facing, a.autoCursor.ip, a.sState, a.triggerResume.ip],
      [state.point, state.phase, directions[state.dir], 11760 + state.leg, exited ? 0 : 2, 11802],
    )
    return
  }
  const world = save.world.script
  const actor = world.behaviors.entities.s056.e939
  const current = save.sceneRuntime.s056.entities.e939
  assert.deepEqual(
    [foot(world.entityPos.s056.e939), current.facing, actor.trigger.cursor.at.stage],
    [state.point, directions[state.dir], 'legacy-002'],
  )
  const cursor = actor.auto.cursor
  if (exited) {
    assert.deepEqual(
      [world.entityState.s056.e939, cursor.at, cursor.resume, current.motion],
      [0, { kind: 'completed' }, undefined, {}],
    )
  } else {
    assert.deepEqual(
      [
        cursor.at,
        cursor.resume.frames,
        foot(current.motion.move.to),
        current.motion.gait.phase % 4,
      ],
      [
        { kind: 'stage', stage: 'initial' },
        [{ index: state.leg * 2 }],
        state.path[state.leg],
        state.phase,
      ],
    )
  }
}

export function courtyardMonk(ctx, source) {
  const { story, save } = ctx
  const game = ctx.r.engine === 'game'
  const state = monkStart(story, game, source, true)
  const { leg } = state
  const initial = structuredClone(state)
  const op = source.commands[11776]
  assert.deepEqual([op.opcode, op.operands], [73, [65535, 0, 0]])
  const ticks = game
    ? [...activeWorldTicks(story, true, 's056')].filter((t) => t % 2 === 1)
    : roadClock(ctx, source, state)
  const moves = walkEvents(story, id)
  const reached = []
  let count = 0
  for (const t of ticks) {
    if (state.leg === state.path.length) break
    const move = moves[count++]
    assert.equal(move?.tick, t, 'road monk pace')
    const previous = state.leg
    monkStep(state, move, game)
    if (previous !== state.leg) reached.push(move)
  }
  assert.equal(count, moves.length, 'unaccounted road monk movement')
  const exit = game
    ? story.causes.find(
        (c) => c.phase === 'command' && c.actor === 939 && c.channel === 'auto' && c.ip === 11776,
      )?.order
    : waits(story, leg, reached, state)
  assert.equal(Boolean(exit), state.leg === state.path.length)
  if (!game) {
    for (const c of story.causes) {
      if (c.scene !== 's056' || c.phase !== 'cadence' || c.frozen || c.before.tick === c.after.tick)
        continue
      const live = c.lifecycle.activations.filter((a) => a.entity === id && !a.aborted)
      assert.equal(live.length, exit && c.order >= exit ? 0 : 1, 'monk automatic activation')
    }
  }
  stored(save, game, state, !!exit)
  const active = (order) => !exit || order < exit
  function poses(room) {
    let seen = 0,
      i = 0
    for (const view of room) {
      while (moves[i]?.order < view.pass.order) monkStep(initial, moves[i++], game)
      if (active(view.pass.order)) {
        if (
          checkPose(
            view,
            game,
            id,
            initial.point,
            initial.dir,
            3 * initial.dir + cycle[initial.phase],
          )
        )
          seen++
      } else assert(!view.row.cast.some((c) => c.id === id))
    }
    return { moves: count, seen, exit: exit ?? null, point: state.point, leg: state.leg }
  }
  return { active, poses }
}
