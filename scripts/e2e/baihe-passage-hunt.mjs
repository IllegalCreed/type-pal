import assert from 'node:assert/strict'
import { frogOrigin, frogPhase } from './mountain-fights.mjs'
import { foot } from './story-world-frames.mjs'
import { caveGround, pursuitFoot } from './suzhou-cave-ground.mjs'
import { caveBeats } from './suzhou-cave-party.mjs'
import { quadrant } from './suzhou-city-paths.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { directions, leader, pixel } from './suzhou-world-draws.mjs'

// A reset-only beat holds the prior foot and pose. A script that explicitly
// writes frame zero starts a new gait after its idle interval.
export function patrolPhase(commands, ip, age) {
  if (ip === 42409) return frogPhase(commands, age)
  const slot = ip === 41124 ? age % 2 : ip === 41105 ? age % 8 : 0
  const op = commands[ip + slot]
  if (op.opcode === 76) return { slot, kind: 'move' }
  if (op.opcode === 15) {
    assert.deepEqual(op.operands, [65535, 0, 0])
    return { slot, kind: 'stand' }
  }
  assert.equal(op.op, 'end')
  assert(op.advance || op.resetTo === ip)
  return { slot, kind: 'hold' }
}

function hunter(config, scene, actor, id, wall) {
  const { trace, game, commands, definitions } = config
  const ip = Number(actor.autoLabel.slice(2))
  const raw = commands[ip],
    [rangeOperand, speed, floating] = raw.operands,
    range = rangeOperand || 8
  assert.equal(raw.opcode, 76)
  const chase = definitions[scene].entities.find((a) => a.id === id).hostile.chase
  const cadence =
    ip === 42409
      ? { moveTicks: 3, restTicks: 6 }
      : ip === 41124
        ? { moveTicks: 1, restTicks: 1, holdOnRest: true }
        : ip === 41105
          ? { moveTicks: 4, restTicks: 4 }
          : undefined
  assert.deepEqual(
    [chase.range, chase.speed, Boolean(chase.floating), chase.cadence],
    [range, speed || 4, Boolean(floating), cadence],
    id,
  )
  const entry = suzhouEntry(trace, game).payload
  const state = game ? entry.gs.allEventObjects[actor.id] : entry.sceneRuntime[scene]?.entities[id]
  const point = game ? null : entry.world.script.entityPos[scene]?.[id]
  const native = game
    ? trace.causes.filter((c) => c.phase === 'auto-step' && c.actor === actor.id)
    : []
  const strip = config.stripFrames?.get(actor.spriteNum)
  if (game && strip && state.nSpriteFramesAuto) assert.equal(state.nSpriteFramesAuto, strip)
  const size = actor.nSpriteFrames === 3 ? 4 : actor.nSpriteFrames || strip || 11
  let dir = state?.facing ? directions.indexOf(state.facing) : actor.direction
  let pos = game ? [state.x, state.y] : point ? foot([point.col, point.row]) : [actor.x, actor.y]
  const beat = state?.motion?.gait?.phase ?? 0
  const resumed = config.scriptTicks && (ip === 41105 || ip === 41124 || ip === 42409)
  const origin =
    resumed && game && ip === 42409
      ? frogOrigin(state?.autoCursor)
      : resumed
        ? game
          ? (state?.autoCursor?.ip ?? ip) - ip
          : beat
        : 0
  const steps =
    resumed && ip === 42409
      ? beat % 9 <= 3
        ? beat % 9
        : 0
      : !resumed
        ? beat
        : ip === 41124
          ? Math.ceil(beat / 2)
          : beat % 8 <= 4
            ? beat % 8
            : 0
  // Game resets the pose when a hidden object reappears, before the
  // first pursuit tick. Its position, direction and auto cursor survive.
  const revived = game && state.sState < 0 && config.births?.has(id)
  let phase = game ? (revived ? 0 : state.scriptedFrame) : steps % size
  let index = 0
  const path = []
  const detour = config.detour?.(id)
  const advance = (tick, player) => {
    const { slot, kind } = patrolPhase(commands, ip, origin + index)
    const n = native[index++],
      key = `${id} tick ${tick}`
    if (game)
      assert.deepEqual(
        [n?.tick, n?.occurrence.ip, n?.occurrence.command, n?.before.position, n?.before.frame],
        [tick, ip + slot, commands[ip + slot], pos, phase],
        key,
      )
    if (kind === 'stand') phase = 0
    if (kind !== 'move') detour?.reset()
    if (kind === 'move') {
      phase = (phase + 1) % size
      const dx = player[0] - pos[0],
        dy = player[1] - pos[1]
      if ((Math.abs(dx) || Number(game)) + 2 * (Math.abs(dy) || Number(game)) < range * 32) {
        const nativeDir = directions.indexOf(n?.after.facing)
        dir = quadrant(
          game && !dx ? (nativeDir < 2 ? -1 : 1) : dx,
          game && !dy ? (nativeDir === 0 || nativeDir === 3 ? 1 : -1) : dy,
        )
        if (detour) [pos, dir] = detour.move(wall, pos, dir, chase)
        else pos = pursuitFoot(wall, game, pos, dir, chase)
        path.push([index, ...pos, dir, phase])
      } else detour?.reset()
    }
    if (game)
      assert.deepEqual(
        [n.after.position, n.after.facing, n.after.frame],
        [pos, directions[dir], phase],
        key,
      )
  }
  function paint(view, turn) {
    if (turn && actor.nSpriteFrames) {
      const [x, y] = leader(view.row).position
      const face = x > pos[0] ? (y > pos[1] ? 3 : 2) : y > pos[1] ? 0 : 1
      return checkPose(view, game, id, pos, face, face * actor.nSpriteFrames)
    }
    const frame = dir * actor.nSpriteFrames + (actor.nSpriteFrames === 3 ? cycle[phase] : phase)
    const shown = checkPose(view, game, id, pos, dir, frame)
    if (shown) config.onChasePose?.(view.row.id, id, frame)
    return shown
  }
  function candidates(player) {
    if (patrolPhase(commands, ip, origin + index).kind !== 'move' || chase.floating) return []
    const dx = player[0] - pos[0],
      dy = player[1] - pos[1]
    if (Math.abs(dx) + 2 * Math.abs(dy) >= range * 32) return []
    return detour.options(wall, pos, quadrant(dx, dy), chase)
  }
  return {
    id,
    path,
    advance,
    paint,
    point: () => pos,
    candidates,
    enter(next) {
      wall = next
      detour?.reset()
    },
  }
}

export function checkPassageChase(config, rooms, sources, alive) {
  const { game, trace, fights, terrain, scenes } = config
  const beats = config.scriptTicks ?? caveBeats(trace, game, fights)
  const activeClocks = new Map()
  let current
  const contact = new Map(fights.map((f) => [f.before, f.id]))
  const overview = {}
  for (const room of rooms) {
    const { scene, sceneVisit } = room[0].pass
    const actors = sources.get(scene)
    const ticks = beats.get(sceneVisit) ?? []
    const ground = caveGround(scenes[scene], terrain)
    const pursuers = []
    const still = []
    const hidden = []
    const solids = new Map(
      [...actors].filter(([, a]) => a.sState >= 2).map(([id, a]) => [id, () => [a.x, a.y]]),
    )
    // A chase aims at the previous foot. Body conflicts are resolved against
    // the concurrent player landing, whose input and step are audited separately.
    const landings = new Map()
    if (!game && config.detour) {
      for (const e of trace.events) {
        if (
          e.sceneVisit !== sceneVisit ||
          e.kind !== 'actor' ||
          e.id !== 'party' ||
          e.source !== 'commit:player.input' ||
          !e.before
        )
          continue
        const point = pixel(e.state.position, false)
        if (point.every((n, i) => n === pixel(e.before.position, false)[i])) continue
        assert(!landings.has(e.tick), 'duplicate player landing')
        landings.set(e.tick, point)
      }
    }
    let reserved, landing
    const wall = (id, skip) => (x, y, objects) =>
      ground(x, y) ||
      (objects &&
        landing &&
        solids.has(id) &&
        Math.abs(x - landing[0]) + 2 * Math.abs(y - landing[1]) < 32) ||
      (objects &&
        (reserved?.has(id)
          ? reserved.get(id)[0] !== x || reserved.get(id)[1] !== y
          : [...solids].some(([other, point]) => {
              if (
                skip?.has(other) ||
                id === other ||
                !alive(other, current) ||
                config.passable?.(other, current)
              )
                return false
              const [u, v] = point()
              const after = Math.abs(x - u) + 2 * Math.abs(y - v)
              if (!config.detour) return after < 16
              // e1312 shares e1334's starting square. The first half-step
              // must escape the existing overlap without creating another.
              const [sx, sy] = solids.get(id)()
              const before = Math.abs(sx - u) + 2 * Math.abs(sy - v)
              return after < 32 && after <= before
            })))
    for (const [id, actor] of actors) {
      if (!alive(id, room[0].row) && !config.births?.has(id)) continue
      if (!actor.autoLabel || config.stationary?.has(id)) {
        if (!config.scriptedObjects) still.push([id, actor])
        continue
      }
      if (id === 'e1220') {
        hidden.push([id, actor])
        continue
      }
      const actorClock = activeClocks.get(id) ?? hunter(config, scene, actor, id, wall(id))
      actorClock.enter(wall(id))
      activeClocks.set(id, actorClock)
      pursuers.push(actorClock)
      if (solids.has(id)) solids.set(id, actorClock.point)
    }
    const rank = config.rank?.()
    function advance(tick) {
      const enabled = pursuers.filter((a) => {
        const birth = config.births?.get(a.id)
        return birth ? (game ? tick >= birth.tick : tick > birth.tick) : alive(a.id, current)
      })
      landing = landings.get(tick)
      reserved = undefined
      reserved = rank?.(enabled, player, wall)
      for (const a of enabled) {
        a.advance(tick, player)
        if (reserved?.has(a.id))
          assert.deepEqual(a.point(), reserved.get(a.id), `${a.id} contested assignment ${tick}`)
      }
    }
    let j = 0,
      player = leader(room[0].row).position
    for (const view of room) {
      const { row, pass } = view
      current = row
      while (ticks[j]?.order < pass.order) {
        const { tick } = ticks[j++]
        advance(tick)
      }
      for (const a of pursuers) if (alive(a.id, row)) a.paint(view, contact.get(row.id) === a.id)
      for (const [id, actor] of still)
        checkPose(view, game, id, [actor.x, actor.y], actor.direction, actor.currentFrameNum)
      for (const [id, actor] of hidden) {
        const state = pass.actors.get(id)
        assert.deepEqual(pixel(state.position, game), [actor.x, actor.y])
        if (config.mist) config.mist(view, actor)
        else assert(state.drawStatus === 'not-drawn' && !row.cast.some((a) => a.id === id))
      }
      player = leader(row).position
    }
    // A script wait can advance actors after its last world submission.
    // Apply these ticks before a later visit resumes this same scene.
    if (
      config.scriptTicks &&
      rooms.some((v) => v[0].pass.sceneVisit > sceneVisit && v[0].pass.scene === scene)
    ) {
      while (j < ticks.length) {
        const { tick } = ticks[j++]
        advance(tick)
      }
    }
    const prior = overview[scene]?.beats ?? 0
    overview[scene] = {
      beats: prior + j,
      tracks: {
        ...overview[scene]?.tracks,
        ...Object.fromEntries(pursuers.map((a) => [a.id, a.path])),
      },
    }
  }
  return overview
}
