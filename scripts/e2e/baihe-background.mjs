import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { admitsEventSprite } from './native-actor-passes.mjs'
import { caveGround, pursuitFoot } from './suzhou-cave-ground.mjs'
import { quadrant } from './suzhou-city-paths.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose, nativePoseFrame } from './suzhou-street-poses.mjs'
import { directions, pixel, renderPasses, sceneActors } from './suzhou-world-draws.mjs'

const deltas = [
  [-4, 2],
  [-4, -2],
  [4, -2],
  [4, 2],
]
const signed = (n) => (n >= 32768 ? n - 65536 : n)
const label = (a) => Number(a.autoLabel?.slice(2))

// In these routes the random back edges retry stationary gestures only.
// Remove time from the oracle, never displacements or intermediate poses.
function cycleOf(commands, actor) {
  const start = label(actor),
    cycle = []
  if (![9789, 9882, 9890, 10032, 35725, 35799, 35858, 35931, 36252, 36275, 36311].includes(start))
    return cycle
  for (let ip = start; ; ip++) {
    const { opcode, operands, resetTo, to } = commands[ip]
    if (resetTo === start || to === actor.autoLabel) break
    if (opcode >= 11 && opcode <= 14) cycle.push({ delta: deltas[opcode - 11] })
    if (opcode === 108) cycle.push({ delta: operands.slice(1).map(signed) })
    if (opcode === 16 || opcode === 17) {
      const [x, y, h] = operands
      cycle.push({ to: [32 * x + 16 * h, 16 * y + 8 * h], speed: opcode === 16 ? 3 : 2 })
    }
  }
  return cycle
}

// The archived 038 run predates patrolTick. Fix the rule from the captured
// engine, before seeing any displacement. Unknown stamps require review.
function patrolModel(report) {
  if (report.engine === 'game') return 'pal'
  const hash = report.hashes['packages/reforge/src/entity-walk.ts']
  if (
    report.fragment === '038' &&
    hash === 'd4e487c2b7995e39e67accd5c4b303a421759f283fa8516f3728c2d4865aab50'
  )
    return 'walk'
  // 041 and 042 change hostile stride accounting only. The patrol movement function is unchanged.
  assert(
    // 066–096 added partyWalkTick and fast rest. Garden one-step
    // commands and the projected patrolTick geometry are unchanged.
    // 167 changes the party walk only. NPC patrols keep their full last stride.
    hash === 'cc5d5d038984ac10b406e516b9fbf2d690c62a778e0b4e8e9921139e3a996b2e' ||
      hash === '68b4af8f6f20ab2e403615849dbb52086c4a0df9c279d7a70319390f6e6770ea' ||
      hash === '7f865e65186f0074ac1e06861eacedc73deb670fac28680f3cc68082b085cae5' ||
      hash === '473d74436d72e14419da68973896d082985c4186cebd2b5cbc0a1cd3cd30e496' ||
      hash === '87132613aebaf37d50d44c7635ed75fcf57c00d0a6709abadbf1c13e9901c715',
    'unknown patrolTick source',
  )
  return 'patrol'
}

function nextStep([x, y], motion, model) {
  if (motion.delta) return [x + motion.delta[0], y + motion.delta[1]]
  const { to, speed } = motion
  const rx = to[0] - x,
    ry = to[1] - y
  // These raw routes lie on one diamond axis. At normal speed PAL and
  // patrolTick join a short last step to the previous stride, walkTick does not.
  assert.equal(Math.abs(rx), 2 * Math.abs(ry), 'off-axis Baihe waypoint')
  const finish = model === 'pal' || (model === 'patrol' && speed === 3)
  const snap = finish ? Math.abs(ry) < 2 * speed : Math.abs(ry) <= speed
  return snap ? to : [x + Math.sign(rx) * 2 * speed, y + Math.sign(ry) * speed]
}

// Start from the predecessor's committed point. At a crossing, retain every
// possible next instruction until the next real movement disambiguates it.
function baiheTrack(commands, actor, model, point) {
  const cycle = cycleOf(commands, actor),
    indices = []
  // L9789 spawns partway along the first leg. Include its approach from
  // the last waypoint when resuming a subsequent lap.
  let cursor = cycle.at(-1)?.to ?? [actor.x, actor.y]
  for (const [i, motion] of cycle.entries()) {
    let steps = 0
    do {
      assert(++steps <= 200, `unreachable waypoint e${actor.id}`)
      if (same(cursor, point)) indices.push(i)
      cursor = nextStep(cursor, motion, model)
    } while (motion.to && !same(cursor, motion.to))
  }
  if (cycle.length) assert(indices.length, `e${actor.id} saved off patrol at ${point}`)
  else if (label(actor) !== 36491)
    assert.deepEqual(point, [actor.x, actor.y], `e${actor.id} moved from its fixed position`)
  return { actor, cycle, point, indices, model, moves: 0 }
}

// The native chase probes one tile ahead, then rebounds to the current
// diamond centre on contact. Use the live blocking objects at this command,
// not the defaults on the map or the party's later position at paint time.
function gamePursuit(source, trace, gs, actor) {
  const ip = label(actor)
  const raw = source.commands[ip]
  assert.deepEqual(
    [raw.opcode, raw.operands, actor.nSpriteFrames, gs.wChaseRange],
    [76, [24, 4, 0], 3, 1],
  )
  const [range, speed] = raw.operands
  const calls = trace.causes.filter((c) => c.actor === actor.id && c.scene === 's049')
  const commands = calls.filter((c) => c.phase === 'command' && c.ip === ip)
  const steps = calls.filter((c) => c.phase === 'auto-step' && c.occurrence?.ip === ip)
  const commits = trace.events.filter(
    (e) => e.id === 'e831' && e.kind === 'actor' && e.source === 'commit:monsterChasePlayer',
  )
  assert.deepEqual([commands.length, steps.length], [commits.length, commits.length])
  const scene = source.scenes.s049
  const pose = ({ position, facing, frame }) => [position, facing, frame]
  const landings = new Map()
  for (const [i, event] of commits.entries()) {
    const c = commands[i],
      step = steps[i]
    const key = `e831 chase at tick ${c.tick}`
    assert(c.channel === 'auto' && c.order < event.order && event.order < step.order, key)
    assert(
      [event, step].every(
        (e) => e.scene === c.scene && e.tick === c.tick && e.sceneVisit === c.sceneVisit,
      ),
      key,
    )
    assert.deepEqual(
      [step.runId, step.batchId, step.autoCallId, step.occurrence],
      [c.runId, c.batchId, c.autoCallId, c.occurrence],
      key,
    )
    assert.deepEqual([c.occurrence.ip, c.command, c.occurrence.command], [ip, raw, raw], key)
    const start = c.poses.e831.state
    assert.deepEqual(pose(event.before), pose(start), key)
    assert.deepEqual(pose(step.before), pose(start), key)
    const [x, y] = start.position
    const [px, py] = c.poses.party.state.position
    // Only a zero component allows the random +/-1 tie in 0x4c.
    const dir = directions.indexOf(step.after.facing)
    const dx = px - x || (dir < 2 ? -1 : 1)
    const dy = py - y || (dir === 0 || dir === 3 ? 1 : -1)
    let { position, facing } = start
    if (Math.abs(dx) + 2 * Math.abs(dy) < range * 32) {
      const eventObjects = scene.eventObjects
        .filter((a) => a.id !== actor.id)
        .map((a) => {
          const {
            position: [x, y],
            state: sState,
          } = c.poses[`e${a.id}`].state
          return { x, y, sState }
        })
      const wall = caveGround({ mapNum: scene.mapNum, eventObjects }, source.terrain)
      const toward = quadrant(dx, dy)
      facing = directions[toward]
      position = pursuitFoot(wall, true, position, toward, { speed })
    }
    const expected = [position, facing, (start.frame + 1) % 4]
    assert.deepEqual(pose(step.after), expected, key)
    assert.deepEqual(pose(event.state), expected, key)
    landings.set(event.order, position)
  }
  return landings
}

export function baihePatrol(source, ctx, include) {
  const game = ctx.r.engine === 'game'
  const model = patrolModel(ctx.r)
  const { payload } = suzhouEntry(ctx.story, game)
  const tracks = new Map()
  for (const [scene, area] of sceneActors(source.scenes)) {
    for (const [id, actor] of area) {
      if (!include(id, actor, scene)) continue
      const saved = game
        ? (payload.gs.npcs.find((e) => e.id === actor.id) ?? payload.gs.allEventObjects[actor.id])
        : payload.world.script.entityPos[scene]?.[id]
      const point = !saved
        ? [actor.x, actor.y]
        : game
          ? [saved.x, saved.y]
          : pixel([saved.col, saved.row, saved.height], false)
      const track = baiheTrack(source.commands, actor, model, point)
      if (game && id === 'e831') track.pursuit = gamePursuit(source, ctx.story, payload.gs, actor)
      if (!game && id === 'e831' && ctx.r.fragment === '038') {
        // The older chase used full tiles. Its unit comes from the recorded
        // command, independently of the engine's final-waypoint rule.
        const chase = ctx.story.causes.find(
          (c) =>
            c.phase === 'command' &&
            c.occurrence?.self?.entity === id &&
            c.occurrence.command.command?.kind === 'chasePlayer',
        )
        assert(chase, 'missing village pursuit')
        track.fullTileChase = !chase.occurrence.command.command.worldStep
      }
      tracks.set(id, { ...track, scene })
    }
  }
  return tracks
}

// A scene materializes its defaults before restoring the committed positions.
// Only the restored states and subsequent commits belong to the live patrol.
export function baiheEvents(trace, game, tracks) {
  const restored = suzhouEntry(trace, game).order
  return trace.events.filter(
    (e) =>
      e.kind === 'actor' &&
      tracks.has(e.id) &&
      e.source !== 'before:entity.pos' &&
      (game || e.order > restored || e.source === 'commit:scene-ready'),
  )
}

function stride(track, point, key, order) {
  const { cycle } = track
  if (track.pursuit) {
    assert.deepEqual(point, track.pursuit.get(order), key)
  } else if (label(track.actor) === 36491) {
    const speed = track.fullTileChase ? 8 : 4
    const [x, y] = track.point
    assert.deepEqual([Math.abs(point[0] - x), Math.abs(point[1] - y)], [2 * speed, speed], key)
  } else {
    const legal = []
    for (const i of track.indices) {
      const motion = cycle[i]
      if (motion && same(point, nextStep(track.point, motion, track.model))) {
        legal.push(motion.to && !same(point, motion.to) ? i : (i + 1) % cycle.length)
      }
    }
    assert(legal.length, `${key} from ${track.point} to ${point}`)
    track.indices = legal
  }
  track.moves++
  track.point = point
}

export function observeBaiheActor(track, e, game) {
  const point = pixel(e.state.position, game)
  if (e.source === 'commit:scene-materialization') return
  if (!same(track.point, point)) {
    const [x, y] = track.point
    stride(track, point, `${e.id} movement ${track.moves + 1} at tick ${e.tick}`, e.order)
    if (track.pursuit)
      track.stride = { tick: e.tick, direction: directions.indexOf(e.state.facing) }
    else if (x !== point[0] && y !== point[1])
      track.stride = {
        tick: e.tick,
        direction: point[0] < x ? (point[1] < y ? 1 : 0) : point[1] < y ? 2 : 3,
      }
  }
  track.last = e
}

export function checkBaiheActor(t, row, pass, id, game, source) {
  const a = t.actor,
    key = `${id} background pose at ${row.id}`,
    q = t.last?.state
  assert(q?.visible && t.last.sceneVisit === pass.sceneVisit, key)
  const dir = directions.indexOf(q.facing),
    f = nativePoseFrame(q, a, game)
  const drawn = checkPose({ row, pass }, game, id, t.point, dir, f)
  if (drawn) {
    if (t.stride?.tick === pass.tick) assert.equal(dir, t.stride.direction, key)
    if (a.nSpriteFrames) assert.equal(Math.floor(f / a.nSpriteFrames), dir, key)
    if (!a.autoLabel || (label(a) >= 35630 && label(a) <= 35639)) {
      const facing = a.autoLabel ? source.commands[label(a)].operands[0] : a.direction
      assert.deepEqual([dir, f], [facing, facing * a.nSpriteFrames + a.currentFrameNum], key)
    }
  }
  return { dir, f, drawn, key }
}

export function animates(c, game) {
  return (
    c.phase === 'command' &&
    (game
      ? c.channel === 'auto' && c.actor === 897 && c.command.opcode === 135
      : c.occurrence?.timing === 'auto' &&
        c.occurrence.self?.entity === 'e897' &&
        c.occurrence.command.command?.kind === 'animEntity')
  )
}

function retryCount(trace, game, source) {
  const { opcode, operands } = source.commands[10033]
  assert.deepEqual([opcode, operands], [6, [6, 10032, 0]])
  const retries = trace.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (game
        ? c.actor === 908 && c.channel === 'auto' && c.ip === 10033
        : c.occurrence?.self?.entity === 'e908' &&
          c.occurrence.timing === 'auto' &&
          c.occurrence.command.kind === 'branch'),
  )
  assert(retries.length, 'missing Han Mengci retry activity')
  if (!game)
    for (const c of retries) {
      assert.deepEqual(c.occurrence.command.cond, {
        kind: 'not',
        cond: { kind: 'chance', percent: 95 },
      })
    }
  return retries.length
}

function verifyViews(trace, rows, tracks, game, source, restored) {
  const next = renderPasses(trace)
  const actors = baiheEvents(trace, game, tracks)
  const medicine = trace.causes.filter((c) => animates(c, game))
  let i = 0,
    j = 0,
    initial,
    stirring = 0,
    previous
  const poses = new Map(),
    han = []
  for (const row of rows) {
    if (!row.painted || !row.world) continue
    const pass = next(row)
    while (actors[i]?.order <= pass.order || actors[i]?.renderId === pass.renderId) {
      const e = actors[i++]
      observeBaiheActor(tracks.get(e.id), e, game)
    }
    while (medicine[j]?.order < pass.order) j++
    if (pass.scene === 's053') assert(pass.actors.has('e908'), 'missing clinic candidate')
    for (const [id, s] of pass.actors) {
      const t = tracks.get(id)
      if (!t) continue
      const { dir, f, drawn, key } = checkBaiheActor(t, row, pass, id, game, source)
      if (id === 'e908') {
        const [left, top, w, h] = s.geometry.worldRect
        assert.deepEqual([left + Math.floor(w / 2), top + h], [t.point[0], t.point[1] + 7], key)
        // Native +11 admission precedes the +7 blit. At the top edge an
        // admitted draw can still have no submitted pixels.
        const camera = pass.view.camera
        const admitted = admitsEventSprite(s.geometry.worldRect, camera)
        assert.equal(s.drawStatus === 'drawn', admitted, key)
        // L10033 may delay her on either visit. Derive entry and exit from
        // the projected footprint, including a sliver on the edge of the shot.
        const width = Math.min(left + w, camera.x + 320) - Math.max(left, camera.x)
        const height = Math.min(top + h, camera.y + 200) - Math.max(top, camera.y)
        const expected = admitted && width > 0 && height > 0
        assert.equal(drawn, expected, key)
        if (han.at(-1)?.visit !== pass.sceneVisit)
          han.push({ visit: pass.sceneVisit, draws: 0, expected: 0, first: null, last: null })
        const visit = han.at(-1)
        if (expected) visit.expected++
        if (drawn) {
          const edge = { frame: row.id, point: t.point, width, height }
          visit.first ??= edge
          visit.last = edge
          visit.draws++
        }
      }
      if (id === 'e897') {
        initial ??= restored ? (f + j) % 2 : 0
        assert.deepEqual([dir, f], [0, (initial + j) % 2], key)
        if (drawn && row.slots.length && previous !== f) stirring++
        previous = f
      }
      if (!drawn) continue
      if (!poses.has(id)) poses.set(id, new Set())
      poses.get(id).add([t.point, dir, f].join())
    }
  }
  if (!restored) {
    assert.equal(han.length, 2, 'missing Han Mengci visit')
    han[0].checks = retryCount(trace, game, source)
    for (const visit of han) assert.equal(visit.draws, visit.expected)
    // The live world can still advance between the last story draw and the save.
    const saved = game
      ? trace.saveCaptures?.at(-1)?.order
      : trace.causes.findLast((c) => c.phase === 'runtime-save-payload')?.order
    while (actors[i]?.order < saved) {
      const e = actors[i++]
      observeBaiheActor(tracks.get(e.id), e, game)
    }
    assert(poses.get('e897')?.size === 2, 'A-Bao must stir the medicine in place')
    if (!game) assert(stirring >= 2, 'A-Bao stopped stirring during the prescription dialogue')
    for (const id of ['e816', 'e817', 'e840', 'e841', 'e842', 'e898', 'e899', 'e900', 'e901']) {
      assert(poses.get(id)?.size > 1, `no visible movement of ${id}`)
    }
  }
  return { han, poses: Object.fromEntries([...poses].map(([id, p]) => [id, p.size])), stirring }
}

export function auditBaiheBackground(ctx, source) {
  const game = ctx.r.engine === 'game'
  const tracks = baihePatrol(
    source,
    ctx,
    (id, actor) => actor.sState && id !== 'e904' && id !== 'e905',
  )
  const summary = verifyViews(ctx.story, ctx.rows, tracks, game, source, false)
  if (ctx.fresh) summary.restored = verifyViews(ctx.fresh, ctx.reloaded, tracks, game, source, true)
  summary.moves = Object.fromEntries(
    [...tracks].filter(([, t]) => t.moves).map(([id, t]) => [id, t.moves]),
  )
  return summary
}
