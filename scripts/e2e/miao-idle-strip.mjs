import assert from 'node:assert/strict'
import { foot } from './story-world-frames.mjs'
import { caveGround, pursuitFoot } from './suzhou-cave-ground.mjs'
import { caveBeats } from './suzhou-cave-party.mjs'
import { quadrant } from './suzhou-city-paths.mjs'
import { suzhouPrevious } from './suzhou-stage-entry.mjs'
import { directions, pixel } from './suzhou-world-draws.mjs'

// A static sprite sheet may still cycle. Count from the native save through
// the final submission, including beats where the party stands at a chest.
export function idleStrip(...args) {
  const proof = observedStrip(...args)
  assert(proof.changes.length > 1)
  return proof
}

// A single paint is meaningful only at the edge of the departing camera.
// Require a positive culling observation after it in the same visit.
export function departingStrip(trace, game, prior, options) {
  const proof = observedStrip(trace, game, prior, options)
  const paints = trace.events.filter(
    (t) => t.kind === 'actor-render' && t.id === proof.id && t.scene === options.scene,
  )
  const index = paints.findIndex((t) => t.order === proof.last)
  assert(index >= 0)
  const next = paints[index + 1]
  assert(
    next && next.sceneVisit === paints[index].sceneVisit && next.state.drawStatus === 'not-drawn',
  )
  return { ...proof, culled: next.order }
}

// A newly materialized room can hand control back before its first chase
// step. Prove there was no gait to inherit, not just an empty save field.
function beforeFirstStep(trace, scene, id) {
  const previous = suzhouPrevious(trace)
  const entry = previous.events.findLast((e) => e.kind === 'scene')
  assert(entry.scene === scene && entry.source === 'commit:scene-materialization')
  const poses = previous.events.filter(
    (e) => e.sceneVisit === entry.sceneVisit && e.kind === 'actor' && e.id === id,
  )
  assert(poses[0].source === entry.source && poses[0].tick === entry.tick)
  for (const { state } of poses) {
    const f = state.frameDebug
    assert.deepEqual(
      [f.gait, f.gaitOwner, f.lastMovedWorldTick, state.frame],
      [null, null, null, 0],
    )
  }
  const control = previous.events.filter(
    (e) => e.sceneVisit === entry.sceneVisit && e.kind === 'control',
  )
  assert.deepEqual(
    control.map((e) => e.state),
    [false, true],
  )
  assert.equal(control.at(-1).tick, previous.final.tick)
}

function observedStrip(
  trace,
  game,
  prior,
  {
    scene,
    id,
    position,
    asset,
    ip,
    frames,
    terrain,
    map,
    chase,
    home,
    fights = [],
    restoredFacing,
  },
) {
  const eid = Number(id.slice(1))
  const paints = trace.events.filter(
    (t) =>
      t.kind === 'actor-render' &&
      t.scene === scene &&
      t.id === id &&
      t.state.drawStatus === 'drawn',
  )
  assert(paints.length, `${id} never entered the camera`)
  const { sceneVisit: visit } = paints[0]
  const last = paints.at(-1)
  const inside = (q) => q.sceneVisit === visit && q.order <= last.order
  const before = game
    ? prior.gs.allEventObjects[eid]
    : prior.sceneRuntime[scene].entities[id].motion.gait
  const initial = !game && before === undefined
  const start = game ? before.scriptedFrame : initial ? 0 : before.phase
  assert(Number.isInteger(start) && start >= 0)
  if (game) assert.equal(before.nSpriteFramesAuto, frames)
  else if (!initial) assert.equal(before.source, 'hostile')
  const events = trace.events.filter((t) => inside(t) && t.kind === 'actor' && t.id === id)
  const beats = caveBeats(trace, game, fights)
    .get(visit)
    .filter((t) => t.order <= last.order)
  // A new recorder on the same page observes the carried pose before
  // the first cadence. Its null predecessor is not a gait change.
  const first = events[0]
  if (initial) {
    assert.equal(first.source, 'observe:causal')
    beforeFirstStep(trace, scene, id)
  }
  if (!game && first?.source === 'observe:causal') {
    const { state, tick } = first
    const debug = state.frameDebug
    // During a scene fade the world clock can outlive the last move.
    // Bind the complete state (including that timestamp) to the old page.
    const { final } = suzhouPrevious(trace)
    assert.deepEqual([scene, tick, state], [final.scene, final.tick, final.actors[id]])
    assert(first.before === null && first.order < beats[0].order && tick + 1 === beats[0].tick)
    assert.deepEqual(
      [
        first.scene,
        pixel(state.position, false),
        state.facing,
        state.sprite,
        state.visible,
        state.state,
      ],
      [scene, position, restoredFacing ?? 'down', asset, true, 2],
    )
    if (initial) {
      assert.deepEqual(
        [debug.gaitOwner, debug.gait, debug.lastMovedWorldTick, state.frame],
        [null, null, null, 0],
      )
    } else
      assert.deepEqual(
        [debug.gaitOwner.source, debug.gait, state.frame],
        ['hostile', start, start % frames],
      )
    events.shift()
  }
  const updates = events.filter((t) =>
    game
      ? t.source === 'commit:monsterChasePlayer'
      : t.state?.frameDebug?.gaitOwner?.source === 'hostile' &&
        t.before?.frameDebug?.gait !== t.state.frameDebug.gait &&
        t.source !== 'commit:scene-ready',
  )
  assert.deepEqual(
    updates.map((t) => t.tick),
    beats.map((t) => t.tick),
    `${id} world clock`,
  )
  const native = trace.causes.filter(
    (q) => inside(q) && q.phase === 'command' && q.actor === eid && q.ip === ip,
  )
  if (game) assert.equal(native.length, updates.length)
  const wall = caveGround(
    { ...map, eventObjects: map.eventObjects.filter((t) => `e${t.id}` !== id) },
    terrain,
  )
  const party = trace.events.filter(
    (t) => t.kind === 'actor' && t.id === 'party' && t.sceneVisit === visit && t.state?.position,
  )
  let heading = restoredFacing ?? 'down'
  let pos = position
  const path = []
  for (const [i, t] of updates.entries()) {
    const leader = party.findLast((q) => q.tick < t.tick)
    const [x, y] = leader ? pixel(leader.state.position, game) : home
    const dx = x - pos[0],
      dy = y - pos[1]
    if ((Math.abs(dx) || Number(game)) + 2 * (Math.abs(dy) || Number(game)) < chase.range * 32) {
      const face = directions.indexOf(t.state.facing)
      assert(face >= 0)
      const dir = quadrant(
        game && !dx ? (face < 2 ? -1 : 1) : dx,
        game && !dy ? (face === 0 || face === 3 ? 1 : -1) : dy,
      )
      heading = directions[dir]
      pos = pursuitFoot(wall, game, pos, dir, chase)
      path.push([t.tick, ...pos, heading])
    }
    assert(t.state.visible && t.state.state === 2)
    assert.deepEqual(
      [pixel(t.state.position, game), t.state.facing],
      [pos, heading],
      `${id} position at ${t.tick} party ${[x, y]}`,
    )
    const phase = start + i + 1
    if (game) {
      const action = native[i]
      assert(
        action.order < t.order &&
          action.channel === 'auto' &&
          action.tick === t.tick &&
          action.command.opcode === 76,
      )
      assert.equal(t.state.frame, phase % frames)
    } else {
      // A draw may publish a new frame but must not advance the gait.
      assert.notEqual(t.source, 'render:world', `${id} advanced during paint`)
      assert.equal(t.state.frameDebug.gait, phase)
    }
  }
  let j = 0
  const changes = []
  for (const { order, sceneVisit, state: q } of paints) {
    while (j < updates.length && updates[j].order < order) j++
    assert.equal(sceneVisit, visit)
    assert(j > 0 || restoredFacing !== undefined)
    const frame = (start + j) % frames
    assert.deepEqual(
      [pixel(q.position, game), q.assetId, q.frame, q.frameSource, q.facing],
      [
        j ? pixel(updates[j - 1].state.position, game) : position,
        game ? asset : `sprite-${asset}`,
        frame,
        'drawn',
        j ? updates[j - 1].state.facing : restoredFacing,
      ],
      `${id} paint ${order}`,
    )
    if (changes.at(-1)?.[0] !== j) changes.push([j, frame, order])
  }
  return {
    id,
    start,
    path,
    last: last.order,
    updates: updates.length,
    paints: paints.length,
    changes,
  }
}

// The southern detour draws aggro on a blocked cell. The lamp chest
// is visible from e3175's tile but stays outside its pursuit radius.
export function treeDemon(ctx, src, fights = []) {
  const { fragment, start } = src.spec
  const lamp = fragment === '200-lamp'
  const scene = start.scene
  const n = { '190-south': 3016, '200-lamp': 3175, 201: 3177, 202: 3180 }[fragment]
  assert(n && scene === (n === 3016 ? 's184' : 's189'))
  const id = `e${n}`
  const map = src.scenes[scene]
  const actor = map.eventObjects.find((a) => a.id === n)
  const entity = src.definitions[scene].entities.find((q) => q.id === id)
  const chase = entity.hostile.chase
  assert.deepEqual(
    [actor.autoLabel, actor.spriteNum, actor.nSpriteFrames, actor.direction, entity.sprite, chase],
    ['L_41121', 60, 0, 0, 'sprite-60', { range: 6, speed: 2 }],
  )
  assert.deepEqual([src.commands[41121].opcode, src.commands[41121].operands], [76, [6, 2, 0]])
  const position = [actor.x, actor.y]
  if (lamp) assert.deepEqual(position, [656, 824])
  else if (n === 3177) assert.deepEqual(position, [928, 672])
  else if (n === 3180) assert.deepEqual(position, [1504, 544])
  else assert(caveGround(map, src.terrain)(...position))
  assert(!ctx.r.encounters.some((q) => q.id === id))
  const proof = idleStrip(ctx.story, ctx.r.engine === 'game', JSON.parse(ctx.original), {
    scene,
    id,
    position,
    asset: actor.spriteNum,
    ip: 41121,
    frames: 2,
    terrain: src.terrain,
    map,
    chase,
    home: foot(src.spec.start.position),
    fights,
  })
  assert.equal(proof.path.length === 0, lamp)
  if (n === 3177 || n === 3180) {
    // Aligned axes in Game may take either native random sign. Replay the
    // actual branch to the last paint, then require that exact carry.
    const [tick, x, y, heading] = proof.path.at(-1)
    const g = ctx.save.gs?.allEventObjects[n]
    const rf = ctx.save.world?.script.entityPos[scene][id]
    const position = g ? [g.x, g.y] : foot([rf.col, rf.row])
    assert.deepEqual(
      [...position, g ? g.facing : ctx.save.sceneRuntime[scene].entities[id].facing],
      [x, y, heading],
      `${id} changed after tick ${tick}`,
    )
  }
  return proof
}

// A restored gate can paint before the first free world beat. On a return
// trip the same pursuer resumes its own last foot, direction and frame.
export function gatePatrol(ctx, src, fights = []) {
  const game = ctx.r.engine === 'game',
    scene = 's180',
    n = 2968,
    id = 'e2968'
  const map = src.scenes[scene],
    a = map.eventObjects.find((q) => q.id === n)
  const entity = src.definitions[scene].entities.find((x) => x.id === id)
  const chase = entity.hostile.chase
  assert.deepEqual(
    [a.autoLabel, a.spriteNum, a.nSpriteFrames, a.direction, entity.sprite, chase],
    ['L_41121', 60, 0, 0, 'sprite-60', { range: 6, speed: 2 }],
  )
  assert.deepEqual([src.commands[41121].opcode, src.commands[41121].operands], [76, [6, 2, 0]])
  const location = (save) => {
    const g = save.gs?.allEventObjects[n]
    if (g) return [[g.x, g.y], g.facing, g.scriptedFrame]
    const rf = save.world.script.entityPos[scene][id]
    const state = save.sceneRuntime[scene].entities[id]
    return [foot([rf.col, rf.row]), state.facing ?? 'down', state.motion.gait.phase]
  }
  const review = (trace, save, home) => {
    const [position, restoredFacing] = location(save)
    return idleStrip(trace, game, save, {
      scene,
      id,
      position,
      restoredFacing,
      asset: a.spriteNum,
      ip: 41121,
      frames: 2,
      terrain: src.terrain,
      map,
      chase,
      home: foot(home),
      fights,
    })
  }
  const back = src.spec.fragment === '206-return'
  const passage = review(
    ctx.story,
    JSON.parse(ctx.original),
    back ? [62, 3] : src.spec.start.position,
  )
  const result = { passage }
  const [position, heading, phase] = location(ctx.save)
  if (src.spec.fragment === '205') {
    // A recording may include frames after the save. Bind the exact checkpoint
    // beat to its rendered frame and to the pose that starts the fresh trace.
    const at = game ? null : passage.changes.find(([index]) => index === phase - passage.start)
    const ending = ctx.story.events.find(
      (q) =>
        q.id === id &&
        q.kind === 'actor-render' &&
        q.scene === scene &&
        (game ? q.tick === ctx.save.gs.frameNum : q.order === at?.[2]) &&
        q.state.drawStatus === 'drawn',
    )
    assert(ending)
    assert.deepEqual(
      [pixel(ending.state.position, game), ending.state.facing, ending.state.frame],
      [position, heading, phase % 2],
    )
  } else {
    const [, x, y, face] = passage.path.at(-1)
    assert.deepEqual(
      [position, heading, phase],
      [
        [x, y],
        face,
        game ? (passage.start + passage.updates) % 2 : passage.start + passage.updates,
      ],
    )
  }
  if (ctx.fresh && src.spec.fragment === '205')
    result.restore = review(ctx.fresh, ctx.save, src.spec.end.position)
  return result
}
