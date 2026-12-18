import assert from 'node:assert/strict'
import { inspectArenaDuel } from './suzhou-arena-duel.mjs'
import { arenaCursors, arenaRefreshes } from './suzhou-city-arena.mjs'
import { cityCycles } from './suzhou-city-cycles.mjs'
import { checkPose, cityExit } from './suzhou-city-exits.mjs'
import { originalClock, pathEvents } from './suzhou-city-paths.mjs'
import { porter } from './suzhou-city-porter.mjs'
import { inspectJinyuanGate } from './suzhou-jinyuan-street.mjs'
import { streetCommands, streetTurns } from './suzhou-street-gestures.mjs'
import { compact, directions, leader, pixel } from './suzhou-world-draws.mjs'

const cycle = [0, 1, 0, 2]

function opening(ctx, id, actor) {
  const { game, story, scene } = ctx
  const saved = game
    ? story.gameRestores[0].payload.gs.allEventObjects[actor.id]
    : story.restoreCommits[0].payload
  if (game)
    return {
      saved,
      point: [saved.x, saved.y],
      dir: directions.indexOf(saved.facing),
      phase: saved.scriptedFrame ?? 0,
    }
  const pos = saved.world.script.entityPos[scene]?.[id]
  const s = saved.sceneRuntime[scene]?.entities?.[id]
  const point = pos ? pixel([pos.col, pos.row, pos.height], false) : [actor.x, actor.y]
  const op = ctx.commands[Number(actor.autoLabel?.slice(2))]
  const home = op?.opcode === 15 && op.operands[0] !== 65535 ? op.operands[0] : actor.direction
  const dir = s?.facing ? directions.indexOf(s.facing) : home
  const phase =
    s?.motion.gait?.phase ?? s?.motion.explicitAnimation ?? s?.fixedFrame ?? actor.currentFrameNum
  return { point, dir, phase }
}

function cues({ game }, calls) {
  const out = []
  for (const { at, tick, command: c } of calls) {
    let dir,
      phase,
      advance = false
    if (game) {
      if (c.opcode === 15) {
        if (c.operands[0] !== 65535) dir = c.operands[0]
        phase = c.operands[1]
      } else if (c.opcode === 20) phase = c.operands[0]
      else if (c.opcode === 135) advance = true
      else continue
    } else {
      if (c.kind === 'setEntityFacing') dir = directions.indexOf(c.facing)
      else if (c.kind === 'setEntityFrame') phase = c.frame
      else if (c.kind === 'animEntity') advance = true
      else continue
    }
    out.push({ at, tick, dir, advance, phase })
  }
  return out
}

// A visit may suspend only the addressed automatic behaviour. Reconstruct
// each actor up to every actual submission, including its clipped prefix.
function traceActor(ctx, id, actor, views, talks) {
  const { game, commands, story } = ctx
  const initial = opening(ctx, id, actor)
  let { point, dir, phase } = initial
  const calls = actor.autoLabel ? streetCommands(story, id, game) : []
  if (calls.length && game) originalClock(ctx, id, calls, initial.saved)
  if (!game) cityCycles(ctx, id, calls)
  if (['e409', 'e427', 'e434'].includes(id) && ctx.report.fragment !== '028-morning')
    streetTurns(id, story, game, commands)
  const gestures = cues(ctx, calls)
  const moves = pathEvents(ctx, id, calls, point, talks)
  const changes = [...moves, ...gestures]
  if (actor.nSpriteFrames) for (const v of talks) changes.push({ at: v.at, dir: v.dir, phase: 0 })
  changes.sort((a, b) => a.at - b.at)
  let i = 0
  for (const v of views) {
    while (changes[i]?.at <= v.pass.atMs) {
      const op = changes[i++]
      point = op.point ?? point
      dir = op.dir ?? dir
      if (op.shift && !game) continue
      phase = op.advance ? (phase + 1) % 4 : (op.phase ?? 0)
    }
    const n = actor.nSpriteFrames
    checkPose(v, game, id, point, dir, dir * n + (n === 3 ? cycle[phase % 4] : phase))
  }
  const result = { steps: moves.length, gestures: gestures.length, samples: views.length }
  if (id === 'e480') result.porter = porter(ctx, initial.point, moves, calls, views)
  if (id === 'e482') {
    const holds = []
    for (const talk of talks) {
      const during = views.filter((x) => x.pass.order > talk.start && x.pass.order < talk.end)
      const previous = views
        .findLast((x) => x.pass.order < talk.start)
        ?.row.cast.find((p) => p.id === id)
      assert(previous && during.length, 'missing e482 before conversation')
      const frame = previous.frame
      for (const { row } of during) {
        assert.equal(row.cast.find((p) => p.id === id)?.frame, frame, 'e482 changed while talking')
        assert(
          row.cast.filter((p) => p.id.startsWith('party')).every((p) => p.frame % 3 === 0),
          'party walking during e482',
        )
      }
      holds.push([talk.frame, frame, during.length])
    }
    result.drink = { holds, actions: gestures.map((g) => [g.tick, g.phase]) }
  }
  return result
}

// The contact scan blocks automatic scripts on the landing frame. The next
// two world updates still paint the source while e545 starts the transfer.
function arenaExit(story, ringside, commands) {
  const party = story.events.filter((e) => e.scene === 's032')
  const landing = party.findLast(
    (e) => e.id === 'party' && e.kind === 'actor' && e.source === 'commit:player.input',
  )
  const lock = party.find((e) => e.kind === 'control' && e.order > landing.order && !e.state)
  const gate = story.causes.find(
    (c) => c.occurrence?.self?.entity === 'e547' && c.phase === 'gate-wait' && c.order > lock.order,
  )
  const end = story.causes.find((c) => c.phase === 'gate-rejected' && c.gateId === gate?.gateId)
  const exit = story.causes.find(
    (c) => c.phase === 'run-started' && c.timing === 'interactive' && c.author?.entity === 'e545',
  )
  assert.deepEqual(landing.state.position, [102, 11, 0], 'arena exit footprint')
  assert(
    gate &&
      end &&
      exit &&
      gate.order < exit.order &&
      exit.order < end.order &&
      landing.tick === lock.tick &&
      gate.tick === lock.tick,
    'arena exit gate',
  )
  assert(
    !story.causes.some(
      (c) => c.order > gate.order && c.phase === 'command' && c.occurrence?.self?.entity === 'e547',
    ),
    'arena activity after exit gate',
  )
  return arenaRefreshes(story, ringside, commands)
}

export function cityPatrol(ctx, audit, sources, visits) {
  const result = { exits: {} }
  const { report, game, commands, story } = ctx
  if (report.fragment === '028-morning') {
    const ringside = new Map(
      audit.frames.filter((o) => o.pass.scene === 's032').map((v) => [v.row, v.pass]),
    )
    if (game) arenaCursors(ctx)
    result.duel = inspectArenaDuel(
      ringside,
      story,
      commands,
      game,
      true,
      game ? undefined : arenaExit(story, ringside, commands),
    )
  }
  const actors =
    report.fragment === '027-dog'
      ? ['e466', 'e467']
      : report.fragment === '027-pawn'
        ? ['e536']
        : []
  for (const id of actors) {
    result[id] = cityExit(ctx, audit, visits, id)
    result.exits[id] = result[id].route
  }
  const gate = audit.frames.filter((v) => v.pass.scene === 's022').map((v) => v.row)
  const crossing = gate.length && report.route.legs[1].scene === 's023'
  if (crossing) Object.assign(result, inspectJinyuanGate(gate, commands, story, game))
  for (const [id, views] of audit.actors) {
    if (id === 'e547' || id === 'e549' || result[id]) continue
    const scene = views[0].pass.scene

    const actor = sources.get(scene).get(id)
    result[id] =
      !game && ambient[id]
        ? animation({ ...ctx, scene }, id, actor, views)
        : traceActor(
            { ...ctx, scene },
            id,
            actor,
            views,
            visits.filter((v) => v.id === id),
          )
  }
  if (audit.actors.has('e460'))
    result.streetDog = streetDog(ctx, audit, sources.get('s023').get('e460'))
  return result
}

// Prove the six visible crossings separately from the chance-dependent
// blink sequence. None of these paths may enter the original touch radius.
function streetDog(ctx, audit, actor) {
  const { story, game, report } = ctx
  const views = audit.actors.get('e460')
  const distance = ({ row }) => {
    const [x, y] = leader(row).position
    return Math.abs(x - actor.x) + 2 * Math.abs(y - actor.y)
  }
  const nearest = Math.min(...views.map(distance))
  assert(nearest >= 32 * (actor.triggerMode - 4) + 16, 'e460 contact in pass-by route')
  const groups = Map.groupBy(audit.visible.get('e460') ?? [], (v) => v.pass.sceneVisit)
  const path = [...groups.values()].map((rows) => compact(rows, (q) => leader(q.row).position))
  const visible = [
    '027-applicants',
    '027-credit',
    '027-decline',
    '027-dog',
    '027-help',
    '027-pearl',
  ].includes(report.fragment)
  assert.equal(visible, path.length > 0, 'unexpected e460 visibility')
  const calls = streetCommands(story, 'e460', game)
  const armed = calls.filter(({ ip, command: c }) =>
    game ? ip === 36488 : c.kind === 'setEntityTriggerActivation',
  )
  const bark = calls.filter(({ ip, command: c }) =>
    game ? ctx.commands[ip].opcode === 135 : c.kind === 'animEntity',
  )
  const windows = [...groups.values()].map((rows) => ({
    first: rows[0].row.id,
    last: rows.at(-1).row.id,
    poses: compact(rows, (q) => q.pose.frame),
  }))
  return { path, nearest, windows, animationSteps: bark.length, touchResets: armed.length }
}

// Page animations have no automatic VM. Start from the persisted fractional
// phase, consume only unpaused native action advances, then require the pose
// on both the clipped and visible spans, not just one sample per cycle.
const ambient = {
  e407: [[0, 1, 2, 3, 0], [1, 2, 2, 2, 1], 0],
  e416: [[0, 0, 1, 2, 3, 2, 1], [1, 9, 3, 3, 21, 2, 2], 1],
  e417: [[0, 1, 2, 3], [1, 1, 1, 1], 0],
  e517: [[0, 1, 0], [1, 2, 1], 0],
}
export const ambientPose = (id, index) => ambient[id][0][index]
function animation({ story, scene }, id, actor, views) {
  const [frames, lengths, loop] = ambient[id]
  const events = story.causes.filter((c) => c.entity === id && c.phase.startsWith('action-'))
  const loading = story.restoreCommits[0].payload.sceneRuntime[scene]?.actions?.find(
    (a) => a.entity === id,
  )?.base
  let index = loading?.stepIndex ?? 0
  let elapsed = loading?.elapsedInStepMs ?? 0
  let cursor = 0,
    count = 0
  function check(e) {
    const s = e.state
    assert(
      !s.finished &&
        s.source === 'automatic' &&
        s.binding.loop &&
        s.binding.sprite === `sprite-${actor.spriteNum}`,
      `wrong ambient binding ${id}`,
    )
    assert.equal(s.stepIndex, index, `wrong action step ${id}`)
    assert(Math.abs(s.elapsedInStepMs - elapsed) < 1e-6, `wrong action time ${id}`)
  }
  for (const v of views) {
    while (events[cursor]?.order < v.pass.order) {
      const e = events[cursor++]
      if (e.phase !== 'action-gate' || e.paused) continue
      const begin = events[cursor++],
        end = events[cursor++]
      assert(
        begin?.phase === 'action-advance-start' &&
          end?.phase === 'action-advance-end' &&
          !end.failed &&
          end.order < v.pass.order,
        `missing action advance ${id}`,
      )
      assert.deepEqual([e.trackId, e.dtMs, begin.advanceId], [end.trackId, end.dtMs, end.advanceId])
      check(begin)
      elapsed += e.dtMs
      index = end.state.stepIndex
      // Use the native boundary comparison to resolve a sub-nanosecond
      // rounding tie only; both accumulated time and the next paint must agree.
      const prev = begin.state.stepIndex
      if (index !== prev) {
        assert.equal(index, prev === frames.length - 1 ? loop : prev + 1)
        elapsed -= lengths[prev] * 100
      }
      assert(
        elapsed >= -1e-6 && elapsed <= lengths[index] * 100 + 1e-6,
        `wrong action boundary ${id}`,
      )
      check(end)
      count++
    }
    checkPose(v, false, id, [actor.x, actor.y], actor.direction, ambientPose(id, index))
  }
  assert(count > 0, `frozen ambient action ${id}`)
  return { advances: count, samples: views.length }
}
