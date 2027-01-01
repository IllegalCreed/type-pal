import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { checkPassageChase } from './baihe-passage-hunt.mjs'
import { mobileBoundary, releasedStride } from './capital-garden-boundary.mjs'
import { cityCover } from './suzhou-city-cover.mjs'
import { cycle, freeClock, settle } from './suzhou-party-clock.mjs'
import {
  directions,
  inspectLayers,
  member,
  memberDepth,
  pixel,
  renderPasses,
  sceneActors,
} from './suzhou-world-draws.mjs'

// An actor may be still in world coordinates for an entire camera move.
// Bind every visible frame to its own gait; aligning two screenshots by
// camera alone cannot distinguish an animated pose from a frozen one.
export function fieldGestures(src, game, ip) {
  const scene = src.spec.start.scene
  const defs = new Map(
    src.definitions[scene].entities.filter((a) => a.hostile).map((a) => [a.id, a]),
  )
  const records = []
  const clocks = new Map()
  const seen = new Map()
  const held = new Map()
  const watch = (row, beat, party) => {
    assert(Number.isInteger(beat))
    const actors = row.cast.filter((a) => defs.has(a.id))
    for (const { id, asset, position, facing, frame } of actors) {
      const n = Number(id.slice(1))
      const actor = src.scenes[scene].eventObjects.find((a) => a.id === n)
      const chase = defs.get(id).hostile.chase
      const op = src.commands[Number(actor.autoLabel.slice(2))]
      const [range, speed, flying] = op.operands
      const loc = `L${ip} ${id} at paint ${row.id} beat ${beat}`
      assert.deepEqual(
        [asset, op.opcode, chase.range, chase.speed, !!chase.floating],
        [actor.spriteNum, 76, range || 8, speed || 4, !!flying],
        loc,
      )
      assert(!chase.cadence, loc)
      const count = actor.nSpriteFrames
      assert(count === 2 || count === 3, loc)
      const index = directions.indexOf(facing)
      assert(index >= 0 && Math.floor(frame / count) === index, loc)
      const [x, y] = position
      const dx = Math.abs(x - party[0]),
        dy = Math.abs(y - party[1])
      const near = (dx || Number(game)) + 2 * (dy || Number(game)) < 32 * chase.range
      const pose = [beat, id, x, y, facing, frame]
      const before = seen.get(id)
      if (!same(before, pose)) {
        assert(!before || beat > before[0], loc)
        records.push(pose)
        seen.set(id, pose)
      }
      // In-range movement follows the encounter's collision and pursuit
      // proof. Never carry an idle cycle through a change of authority.
      const riding = src.spec.bird !== undefined
      if (riding) {
        assert.deepEqual(
          [ip, n, x, y, facing],
          [25180, 3310, 1456, 552, near ? 'right' : 'down'],
          loc,
        )
      } else if (!game && near) {
        // The script now owns the world. Bind the first submitted pose
        // under that authority, then require a hold until release.
        const key = [x, y, facing, frame]
        if (held.has(id)) assert.deepEqual(key, held.get(id), loc)
        else held.set(id, key)
        clocks.delete(id)
        continue
      }
      held.delete(id)
      const prior = clocks.get(id)
      const cycle = count === 2 ? [0, 1] : [0, 1, 0, 2]
      const offsets = prior?.offsets ?? cycle.map((_, i) => i)
      const possible = offsets.filter((i) => cycle[(i + beat) % cycle.length] === frame % count)
      assert(possible.length, `${loc}: expected a moving chase gesture, got ${frame}`)
      if (prior && !riding && !near) assert.deepEqual([x, y, facing], prior.still, loc)
      clocks.set(id, { offsets: possible, still: [x, y, facing] })
    }
  }
  return { records, watch }
}

// Game's 0x006e can leave the party mid-stride through the last page.
// Prove the move and control return came from the same trigger. No
// direction may still be down or be pressed during this scripted step.
function scriptedStride(previous, step, commands) {
  const { events, causes, inputs, final } = previous
  const cause = causes.find((q) => q.order === step.order - 1)
  assert.equal(cause.phase, 'command')
  assert.equal(cause.channel, 'trigger')
  assert.equal(cause.tick, step.tick)
  const op = commands[cause.ip]
  assert.equal(op.opcode, 110)
  assert.deepEqual(cause.command, { op: 'raw', opcode: 110, operands: op.operands })
  const [dx, dy, layer] = new Int16Array(op.operands)
  assert((dx || dy) && layer === 0)
  const [x, y] = step.before.position
  assert.deepEqual(step.state, { ...step.before, walking: true, position: [x + dx, y + dy] })
  assert.deepEqual(final.actors.party, step.state)
  const end = causes.findLast((q) => q.phase === 'command' && q.runId === cause.runId)
  assert(end.actor === cause.actor && end.command.op === 'end' && end.order > step.order)
  const control = events.filter((q) => q.kind === 'control')
  assert(control.findLast((q) => q.order < step.order)?.state === false)
  const returned = control.filter((q) => q.order > step.order)
  assert.equal(returned.length, 1)
  const [last] = returned
  assert(last.state && last.order > end.order && last.tick === end.tick && last.tick === final.tick)
  const pressed = new Set()
  for (const key of inputs) {
    if (!key.key.startsWith('Arrow')) continue
    assert(key.trusted && key.order < step.order)
    if (key.type === 'keydown') pressed.add(key.key)
    else assert(key.type === 'keyup' && pressed.delete(key.key))
  }
  assert.equal(pressed.size, 0)
}

// A native turn can still run after key-up but before the park. Require
// the input, one real free update and the precise walking -> idle commit.
// Project only the frame numbers. Handoff still compares the entire queue.
export function releaseBeforePark(tail, report, story, result) {
  if (tail.length < 2) return
  const game = report.engine === 'game'
  const [end] = tail
  const draw = (row) => story.worldRenders.findLast((p) => p.atMs <= row.atMs)
  const last = draw(end)
  const first = tail.find((row) => draw(row).tick > last.tick)
  if (!first) return
  const actors = story.events.filter((e) => e.kind === 'actor' && e.id === 'party')
  const step = actors.findLast((e) => e.order < last.order)
  const manual = game ? 'commit:tickSceneInput' : 'commit:player.input'
  if (!step?.state.walking || step.source !== manual) return
  const release = story.inputs.at(-1)
  const next = draw(first)
  assert(release.trusted && release.frameParkInput && !release.repeat)
  assert.equal(release.type, 'keyup')
  assert.equal(release.key.toLowerCase(), `arrow${step.state.facing}`)
  // Reforge can paint the same step several times after the key-up.
  // Use the input commit and the next update, not the last repeated paint.
  const key = report.keyReleases.at(-1)
  assert.deepEqual(release.frameParkInput, { route: key.id, atMs: key.up })
  assert(
    key.key === release.key && !key.turn && step.atMs <= key.notified && key.notified <= key.up,
  )
  assert(step.order < release.order && release.order < next.order)
  if (game) assert(last.order < release.order)
  assert.equal(step.tick, last.tick)
  assert.equal(next.tick, last.tick + 1)
  const { free } = freeClock(story, game)(last.scene, last.sceneVisit)
  assert(free.has(next.tick))
  const stop = actors.find((e) => e.order > last.order)
  const clock = story.causes.find((c) =>
    game
      ? c.phase === 'auto-batch-start' && c.tick === next.tick
      : c.phase === 'cadence' &&
        !c.frozen &&
        c.before.tick === last.tick &&
        c.after.tick === next.tick,
  )
  assert(clock && clock.scene === last.scene && clock.sceneVisit === last.sceneVisit)
  assert(last.order < clock.order && release.order < clock.order)
  assert(stop && clock.order < stop.order && stop.order < next.order)
  assert.deepEqual(
    [stop.source, stop.scene, stop.sceneVisit, stop.tick],
    [game ? manual : 'before:render', last.scene, last.sceneVisit, next.tick],
  )
  assert.deepEqual(stop.before, step.state)
  assert.deepEqual(stop.state, { ...step.state, walking: false })
  assert.deepEqual(story.final.actors.party, stop.state)
  const party = end.cast.filter((p) => p.id === 'party' || p.id.startsWith('party-member-'))
  const size = game
    ? report.world.gs.partyMembers.length
    : report.diagnosticHandoff.payload.world.party.length
  assert.equal(party.length, size)
  const foot = party.find((p) => p.id === 'party').frame % 3
  const frames = new Map()
  for (let i = 0; i < size; i++) {
    const id = i ? `party-member-${i}` : 'party'
    const actor = party.find((p) => p.id === id)
    const dir = directions.indexOf(actor.facing)
    assert(dir >= 0 && actor.frame === 3 * dir + foot)
    assert.equal(first.cast.find((p) => p.id === id)?.frame, 3 * dir)
    frames.set(id, 3 * dir)
  }
  // When a foot is raised the phase is unique. Match the clock that
  // will be used by the next segment as well as this last image.
  if (foot) {
    let phase = cycle.indexOf(foot)
    for (const tick of free) if (tick > last.tick) phase = settle(phase)
    assert.equal(report.framePark.native.native.stepFrame, phase)
  }
  result.set(first.id, frames)
}

// A park may end mid-step. Any submitted composites still on the
// parked tick must match in full. Only project a stand after a real update.
export function partyRelease(head, parked, story, game, entry, result, commands) {
  const party = entry.previousTrace.final.actors.party
  if (!party.walking) return
  const first = head.find((row) => {
    const draw = story.worldRenders.findLast((d) => d.atMs <= row.atMs)
    assert(draw && draw.tick >= entry.startTick)
    return draw.tick > entry.startTick
  })
  if (!first) return
  const size = game ? entry.payload.gs.partyMembers.length : entry.payload.world.party.length
  const frames = releasedStride(parked, first, story, game, size)
  if (!frames.size) return
  const prior = entry.previousTrace
  const step = prior.events.findLast((e) => e.kind === 'actor' && e.id === 'party')
  if (game && step?.source === 'commit:applyRawOpcode') scriptedStride(prior, step, commands)
  else {
    const release = prior.inputs.at(-1)
    assert(release.trusted && release.frameParkInput && !release.repeat)
    assert.equal(release.type, 'keyup')
    assert.equal(release.key.toLowerCase(), `arrow${party.facing}`)
  }
  result.set(first.id, frames)
}

// D27 retains a party reveal for 120 ms of real time. A parked page stops
// world ticks but not this clock. Rebuild both queues and prove the expiry
// before reconstructing the parked digest for the ordinary handoff check.
export function expiredReveals(history, row, previous, trace, source, report, claims) {
  const parked = history.at(-1)
  const { scene, cover } = parked.world
  const current = row.world.cover
  const release = claims.get(row.id)
  // A stale retained mask can look unchanged across two submissions.
  const aging = previous === trace && current?.some((tile) => tile.revealedParty)
  if (release?.beforeArrival || (!aging && same(cover, current))) return
  // A retained-only tile disappears. A tile also collected by another
  // sprite stays in the queue and can lose only its expired party mask.
  // Depth sorting can put a retained tile between two live tiles.
  // Consume the current queue in order; no missing ordinary tile,
  // inserted tile, permutation or change of depth can be projected.
  let index = 0
  const removed = []
  const restored = cover.map((prior) => {
    const tile = current[index]
    if (!tile || prior.tile !== tile.tile || !same(prior.rect, tile.rect)) {
      assert(prior.revealedParty > 0 && prior.owners.length === prior.revealedParty)
      removed.push(prior.depth)
      return prior
    }
    index++
    if (same(tile, prior)) return tile
    const { owners, revealedParty, ...base } = prior
    const { owners: now = [], revealedParty: count, ...remaining } = tile
    assert.deepEqual(remaining, base)
    assert(owners.length === revealedParty && now.length === count && count < revealedParty)
    assert.deepEqual(
      now,
      owners.filter((owner) => now.some((q) => q.actor === owner.actor)),
    )
    return { ...tile, revealedParty, owners }
  })
  assert.equal(index, current.length)
  assert.deepEqual(row.world.coverOwners, parked.world.coverOwners)
  const start = history.findLastIndex((q) => q.atMs <= parked.atMs - 120)
  assert(start >= 0)
  const actors = sceneActors(source.scenes).get(scene)
  const check = cityCover(source.scenes[scene], report.hashes, false)
  const verify = (q, pass) => {
    assert.equal(q.world.scene, scene)
    const layer = q.world.partyLayer ?? 0
    inspectLayers(q, actors, false, report.hashes, undefined, layer, pass)
    check(q, pass, undefined, layer)
  }
  const next = renderPasses(previous)
  for (const q of history.slice(start)) verify(q, next(q))
  const first = renderPasses(trace)(row)
  // On resumption the entire pause must be proven. Between two paints
  // before parking, cityCover times expiry from the last direct overlap,
  // which can be several frames earlier than the end marker.
  if (previous !== trace) assert(first.causalFrame.realNow >= parked.atMs + 120)
  else {
    // The next rAF timestamp may precede completion of a long draw.
    const prior = next(parked)
    assert.equal(first.sceneVisit, prior.sceneVisit)
    assert(first.causalFrame.realNow > prior.causalFrame.realNow && first.atMs > parked.atMs)
    assert(first.renderId > prior.renderId && first.order > prior.order)
  }
  verify(row, first)
  // Reforge inserts all actors before the tiles and sorts stably by
  // depth. Only removed tiles strictly in front of the actor in that
  // queue can shift its recorded slot. Keep every other cast field.
  const cast = row.cast.map((actor) => {
    const { id, position, drawOrder } = actor
    const depth =
      position[1] +
      (member(id)
        ? memberDepth(id, false, report.hashes, row.world.partyLayer)
        : 9 + 8 * actors.get(id).sLayer)
    return { ...actor, drawOrder: drawOrder + removed.filter((d) => d < depth).length }
  })
  claims.set(row.id, {
    frames: release ?? new Map(),
    beforeArrival: () => ({ ...row, cast, world: { ...row.world, cover: restored } }),
  })
}

// A contact encounter can use the same art as a pursuer without having
// any automatic steps. Require its native pose even before the first beat.
function fixedContact(head, trace, game, actor, pose, state, loc) {
  const { id } = pose
  const point = [actor.x, actor.y]
  const expected = [point, directions[actor.direction], actor.currentFrameNum, actor.spriteNum]
  assert.deepEqual([actor.sState, actor.nSpriteFrames, actor.currentFrameNum], [2, 0, 0])
  if (game) {
    assert.deepEqual(
      [[state.x, state.y], state.facing, state.scriptedFrame, state.spriteNum],
      expected,
    )
    assert(!state.autoLabel && state.sState === 2)
  } else {
    assert.equal(state.motion.gait, undefined)
    assert.deepEqual(loc ? pixel([loc.col, loc.row], false) : point, point)
    assert.equal(state.facing ?? 'down', expected[1])
  }
  const first = trace.events.find((q) => q.kind === 'actor' && q.id === id)
  assert(first && first.source === 'observe:causal')
  const a = first.state
  assert(a.visible && a.state === 2)
  assert.equal(game ? a.autoIp : a.frameDebug.gait, null)
  assert.deepEqual([pixel(a.position, game), a.facing, a.frame, a.sprite], expected)
  for (const p of [pose, ...head.map((row) => row.cast.find((q) => q.id === id))]) {
    assert(p)
    assert.deepEqual([p.position, p.facing, p.frame, p.asset], expected)
  }
}

// A hunter can keep walking against a wall between the two submissions.
// Replay even the ticks with no submitted composite. A blocked pursuit
// may advance a foot, never the actor's location or facing at this seam.
export function forestHunt(head, parked, source, trace, report, payload, claims) {
  const scene = parked.world.scene
  if (!['s192', 's180', 's189'].includes(scene)) return
  const game = report.engine === 'game'
  const defs = source.definitions[scene].entities
  const active = parked.cast.filter(({ id }) => defs.some((a) => a.id === id && a.hostile))
  if (!active.length) return
  const sources = sceneActors(source.scenes)
  const originals = sources.get(scene)
  const hunters = new Map()
  for (const pose of active) {
    const { id, position, facing, frame, asset } = pose
    const actor = originals.get(id)
    const state = game
      ? payload.gs.allEventObjects[actor.id]
      : payload.sceneRuntime[scene].entities[id]
    if (!actor.autoLabel) {
      assert.equal(defs.find((a) => a.id === id).hostile.chase, undefined)
      fixedContact(
        head,
        trace,
        game,
        actor,
        pose,
        state,
        payload.world?.script.entityPos[scene]?.[id],
      )
      continue
    }
    const phase = game ? state.scriptedFrame : state.motion.gait.phase
    const dir = directions.indexOf(state.facing)
    assert(Number.isInteger(phase) && phase >= 0 && dir >= 0)
    const strip = actor.spriteNum === 60
    if (strip) assert.deepEqual([actor.autoLabel, actor.nSpriteFrames], ['L_41121', 0])
    else assert.equal(actor.nSpriteFrames, 3)
    assert.deepEqual(
      [asset, facing, frame],
      [actor.spriteNum, state.facing, strip ? phase % 2 : dir * 3 + cycle[phase % 4]],
    )
    if (game) assert.deepEqual([state.x, state.y], position)
    else {
      assert.equal(state.motion.gait.source, 'hostile')
      const loc = payload.world.script.entityPos[scene]?.[id]
      assert.deepEqual(loc ? pixel([loc.col, loc.row], false) : [actor.x, actor.y], position)
    }
    hunters.set(id, actor)
  }
  if (!hunters.size) return
  const next = renderPasses(trace)
  const room = head.map((row) => ({ row, pass: next(row) }))
  for (const { row } of room) if (!claims.has(row.id)) claims.set(row.id, new Map())
  const { tracks } = checkPassageChase(
    {
      ...source,
      trace,
      game,
      fights: [],
      stripFrames: new Map([[60, 2]]),
      onChasePose(frame, id, pose) {
        claims.get(frame).set(id, pose)
      },
    },
    [room],
    new Map([[scene, hunters]]),
    () => true,
  )[scene]
  // The village gate is within pursuit range. Its patrol may walk
  // between composites. Rebuild the entire queue around its proven path.
  if (scene === 's180' && tracks.e2968?.length) {
    assert.deepEqual([...hunters.keys()], ['e2968'])
    const stage = { rooms: [room], sources }
    const checked = mobileBoundary(head, report, trace, stage, ['e2968'])
    for (const [id, projection] of checked) {
      assert.deepEqual([...claims.get(id).keys()], ['e2968'])
      claims.set(id, projection)
    }
    return
  }
  for (const { id, position, facing } of active.filter((a) => hunters.has(a.id)))
    for (const [, x, y, dir] of tracks[id])
      assert.deepEqual([[x, y], directions[dir]], [position, facing], id)
}
