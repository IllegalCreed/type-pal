import assert from 'node:assert/strict'
import {
  baiheEvents,
  baihePatrol,
  checkBaiheActor,
  observeBaiheActor,
} from './baihe-background.mjs'
import { checkFork, checkRoadMonk } from './jade-gate-ambient.mjs'
import { destination, originalClock, quadrant, walkEvents } from './suzhou-city-paths.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { streetCommands } from './suzhou-street-gestures.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { activeWorldTicks, directions, pixel } from './suzhou-world-draws.mjs'

// These two villagers stay by the empty bed in their 040 farewell pose.
// The bridge guard has a single frame, even while addressing the party.
const fixed = {
  s053: [
    ['e905', [1392, 584], 3, 9],
    ['e908', [1456, 616], 3, 9],
  ],
  s049: [['e813', [912, 632], 0, 0]],
}
const assigned = new Set([
  'e904',
  'e819',
  ...Object.values(fixed)
    .flat()
    .map(([id]) => id),
])
const patrols = new Set([9882, 9890, 35624, 35858, 35931])

// Reforge schedules a step one beat before its landing. Synchronous
// nudges and their wing changes have to share a single issued beat.
function flightClock(id, calls, moves) {
  const ticks = []
  let next = calls[0].tick
  for (const [i, { tick, command }] of calls.entries()) {
    const key = `${id} flight at ${tick}`
    assert.equal(tick, next, key)
    if (command.kind === 'stepEntity') ticks.push(++next)
    if (command.kind === 'wait') {
      assert(command.ms === 100 || command.ms === 200, key)
      next += command.ms / 100
    }
    if (command.kind === 'nudgeEntity') {
      const after = calls[i + 1]
      assert.deepEqual([after?.tick, after?.command.kind], [tick, 'animEntity'], key)
    }
  }
  const landed = moves.filter((e) => e.source === 'commit:meta.entity.pos')
  assert.deepEqual(
    landed.map((e) => e.tick),
    ticks,
    `${id} wing step cadence`,
  )
  return landed
}

// L9884–87 moves continuously up to the randomized turn. L9891/93/96
// interleave moves with one turn, two turns and three idle beats.
function riderClock(story, game, source, id, moves, turns) {
  const ticks = [...activeWorldTicks(story, game, 's049')]
  const legs = id === 'e816' ? [9884, 9885, 9886, 9887] : [9891, 9893, 9896]
  const waypoints = legs.map((ip) => destination(source.commands[ip].operands))
  return moves.map((m, i) => {
    const [x, y] = pixel(m.before.position, game)
    const [u, v] = pixel(m.state.position, game)
    const landing = waypoints.findIndex(([px, py]) => px === u && py === v)
    const next = moves[i + 1]
    if (next) {
      const gap = ticks.indexOf(next.tick) - ticks.indexOf(m.tick)
      let held = 0
      if (id === 'e817') held = landing + 1
      else if (landing === 3) {
        const attempts = turns.filter((c) => m.order < c.order && c.order < next.order)
        assert(attempts.length, 'missing rider turn')
        held = attempts.length + 1
      }
      assert.equal(gap, 1 + held, `${id} after ${m.tick} at ${u},${v}`)
    }
    return { order: m.order, dir: quadrant(u - x, v - y), reset: landing >= 0 }
  })
}

function actorClock(story, game, source, payload, id, { actor, scene }) {
  const ip = Number(actor.autoLabel?.slice(2))
  if (!patrols.has(ip)) return
  const saved = game
    ? payload.gs.allEventObjects[actor.id]
    : payload.sceneRuntime[scene]?.entities[id]
  const calls = streetCommands(story, id, game)
  if (game) originalClock({ commands: source.commands, story, scene }, id, calls, saved)
  const commands = story.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (game
        ? c.actor === actor.id && c.channel === 'auto'
        : c.occurrence?.self?.entity === id && c.occurrence.timing === 'auto'),
  )
  const moves = walkEvents(story, id)
  const size = actor.nSpriteFrames || 2
  const updates = []
  if (size === 4) {
    const turns = commands.filter((c) =>
      game ? c.command.opcode === 15 : c.occurrence.command.command?.kind === 'setEntityFacing',
    )
    updates.push(...riderClock(story, game, source, id, moves, turns))
    for (const c of turns)
      updates.push({
        order: c.order,
        reset: true,
        dir: game ? c.command.operands[0] : directions.indexOf(c.occurrence.command.command.facing),
      })
  } else {
    if (!game && id === 'e897') {
      const stir = calls.filter((c) => c.command.kind === 'animEntity')
      for (const [n, c] of stir.entries())
        assert.equal(c.tick, stir[0].tick + 2 * n, 'stirring cadence in the yard')
    } else if (!game)
      for (const e of flightClock(id, calls, moves)) {
        const [x, y] = pixel(e.before.position, false),
          [u, v] = pixel(e.state.position, false)
        updates.push({ order: e.order, dir: quadrant(u - x, v - y) })
      }
    for (const c of commands) {
      if (game) {
        const code = c.command.opcode
        if (code === 108 || code === 135) updates.push({ order: c.order })
        else if (code >= 11 && code <= 14) updates.push({ order: c.order, dir: code - 11 })
      } else if (c.occurrence.command.command?.kind === 'animEntity')
        updates.push({ order: c.order })
    }
  }
  updates.sort((a, b) => a.order - b.order)
  let i = 0,
    dir = saved?.facing ? directions.indexOf(saved.facing) : actor.direction
  let phase = game
    ? saved.scriptedFrame
    : (saved?.motion.gait?.phase ?? saved?.motion.explicitAnimation ?? 0)
  return (order, pose) => {
    while (updates[i]?.order < order) {
      const e = updates[i++]
      dir = e.dir ?? dir
      phase = e.reset ? 0 : phase + 1
    }
    assert.deepEqual([pose.dir, pose.f], [dir, dir * size + (phase % size)], pose.key)
  }
}

function village(ctx, source, rooms, game) {
  const { story } = ctx
  const { payload } = suzhouEntry(story, game)
  const tracks = baihePatrol(
    source,
    ctx,
    (id, a, s) => ['s053', 's052', 's049'].includes(s) && a.sState > 0 && !assigned.has(id),
  )
  const events = baiheEvents(story, game, tracks)
  const poses = new Map()
  function record(id, pose) {
    if (!poses.has(id)) poses.set(id, new Set())
    poses.get(id).add(pose.join())
  }
  let i = 0
  for (const room of rooms) {
    const scene = room[0].pass.scene
    const actors = [...tracks].filter(([, t]) => t.scene === scene)
    for (const [id, t] of actors) t.check = actorClock(story, game, source, payload, id, t)
    for (const view of room) {
      const { row, pass } = view
      while (events[i]?.order <= pass.order || events[i]?.renderId === pass.renderId) {
        const e = events[i++]
        observeBaiheActor(tracks.get(e.id), e, game)
      }
      for (const [id, point, dir, frame] of fixed[scene] ?? []) {
        const drawn = checkPose(view, game, id, point, dir, frame)
        if (scene === 's049' && row.slots.length) assert(drawn, `bridge guard absent at ${row.id}`)
        if (drawn) record(id, [point, dir, frame])
      }
      for (const [id, t] of actors) {
        const pose = checkBaiheActor(t, row, pass, id, game, source)
        t.check?.(pass.order, pose)
        if (pose.drawn) record(id, [t.point, pose.dir, pose.f])
      }
    }
  }
  const patients = Array.from({ length: 9 }, (_, n) => `e${888 + n}`)
  for (const id of ['e905', 'e908', 'e922', 'e813', 'e818', ...patients])
    assert.equal(poses.get(id)?.size, 1, `${id} static pose`)
  assert.equal(poses.get('e897')?.size, 2, 'medicine stirring')
  for (const id of ['e816', 'e817', 'e840', 'e841', 'e842', 'e898', 'e899', 'e900'])
    assert(poses.get(id)?.size > 1, `${id} patrol stopped`)
  return {
    poses: Object.fromEntries([...poses].map(([id, p]) => [id, p.size])),
    moves: Object.fromEntries(
      [...tracks].filter(([, t]) => t.moves).map(([id, t]) => [id, t.moves]),
    ),
  }
}

export function checkGateBackground({ ctx, source, rooms, restoredRooms, fights }) {
  const game = ctx.r.engine === 'game'
  if (!ctx.fresh) assert.equal(ctx.r.mode, 'continuous', 'missing restored road monk trace')
  return {
    village: village(ctx, source, rooms.slice(0, 3), game),
    fork: checkFork(ctx.story, game, source, rooms[3], fights),
    monk: checkRoadMonk(ctx.story, game, source, rooms[4]),
    restored: ctx.fresh ? checkRoadMonk(ctx.fresh, game, source, restoredRooms[0], true) : null,
  }
}
