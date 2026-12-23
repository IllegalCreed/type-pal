import assert from 'node:assert/strict'
import { foot } from './story-world-frames.mjs'
import { caveGround, pursuitFoot } from './suzhou-cave-ground.mjs'
import { quadrant } from './suzhou-city-paths.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { directions, leader } from './suzhou-world-draws.mjs'

// Movement and idle gestures share the hostile clock. A revisit resumes
// the previous position, even if the pursuer is no longer visible.
function chase(config, scene, id, actor, wall) {
  const { trace, game, commands, definitions } = config
  const ip = Number(actor.autoLabel.slice(2))
  const [range, speed, floating] = script(commands)(ip, 0x4c)
  const chase = definitions[scene].entities.find((e) => e.id === id).hostile.chase
  assert.deepEqual(
    [chase.range, chase.speed, !!chase.floating],
    [range || 8, speed || 4, !!floating],
    id,
  )
  const steps = game
    ? trace.causes.filter((c) => c.phase === 'auto-step' && c.actor === actor.id)
    : []
  const save = game
    ? suzhouEntry(trace, true).payload.gs.allEventObjects[actor.id]
    : suzhouEntry(trace, false).payload
  const state = game ? save : save.sceneRuntime[scene]?.entities[id]
  const point = game ? null : save.world.script.entityPos[scene]?.[id]
  let position = game ? [save.x, save.y] : point ? foot([point.col, point.row]) : [actor.x, actor.y]
  let dir = state?.facing ? directions.indexOf(state.facing) : actor.direction
  const size = actor.nSpriteFrames || 11
  let phase = game ? save.scriptedFrame : (state?.motion.gait?.phase ?? 0) % size
  assert(
    actor.nSpriteFrames === 2 || (!actor.nSpriteFrames && actor.spriteNum === 11),
    'unknown cave chase layout',
  )
  const path = [],
    origin = phase
  let count = 0
  function advance({ row }, party, tick) {
    const key = `${id} chase at ${row.id}`
    const native = steps[count++]
    if (game)
      assert.deepEqual(
        [
          native?.tick,
          native?.occurrence.ip,
          native?.occurrence.command,
          native?.before.position,
          native?.before.frame,
        ],
        [tick, ip, commands[ip], position, phase],
        key,
      )
    phase = (phase + 1) % size
    const dx = party[0] - position[0],
      dy = party[1] - position[1]
    // PAL replaces a zero component with a random +/-1 before checking
    // the radius. Reforge's projected quadrant takes the positive tie.
    const distance = (Math.abs(dx) || Number(game)) + 2 * (Math.abs(dy) || Number(game))
    if (distance < chase.range * 32) {
      const turn = directions.indexOf(native?.after.facing)
      const sx = turn < 2 ? -1 : 1,
        sy = turn === 0 || turn === 3 ? 1 : -1
      dir = quadrant(game && !dx ? sx : dx, game && !dy ? sy : dy)
      position = pursuitFoot(wall, game, position, dir, chase)
      path.push([row.id, ...position, directions[dir], phase])
    }
    if (game)
      assert.deepEqual(
        [native.after.position, native.after.facing, native.after.frame],
        [position, directions[dir], phase],
        key,
      )
  }
  function pose(view, contact) {
    if (contact && actor.nSpriteFrames) {
      const [x, y] = leader(view.row).position
      const face = x > position[0] ? (y > position[1] ? 3 : 2) : y > position[1] ? 0 : 1
      checkPose(view, game, id, position, face, face * actor.nSpriteFrames)
      return face * actor.nSpriteFrames
    }
    const frame = dir * actor.nSpriteFrames + phase
    checkPose(view, game, id, position, dir, frame)
    return frame
  }
  return { advance, pose, path, origin }
}

// Bounding-box intersections describe the submitted foreground, not an
// assumption about which individual texels of the sprite are opaque.
function foreground(row, pose, layer) {
  const [x, y, w, h] = pose.rect,
    [cx, cy] = row.world.camera
  const overlaps = new Set()
  for (const {
    tile,
    depth,
    rect: [u, v, a, b],
  } of row.world.cover) {
    if (depth < pose.position[1] + 9 + 8 * layer) continue
    if (x < cx + u + a && cx + u < x + w && y < cy + v + b && cy + v < y + h)
      overlaps.add([tile, cx + u, cy + v, depth].join(','))
  }
  return [...overlaps].sort()
}

export function caveHunters(config, rooms, sources, active) {
  const { scenes, terrain, fights } = config
  const contacts = new Map(fights.map((f) => [f.before, f.id]))
  const ticks = config.beats
  const actors = new Map()
  const clocks = [],
    arrivals = [],
    moves = [],
    sight = {},
    sizes = {},
    contact = {}
  const elapsed = new Map()
  for (const room of rooms) {
    const { scene, sceneVisit } = room[0].pass
    const wall = caveGround(scenes[scene], terrain)
    const hunters = []
    for (const [id, a] of sources.get(scene)) {
      if (!a.autoLabel || config.commands[Number(a.autoLabel.slice(2))]?.opcode !== 0x4c) continue
      if (!actors.has(id)) actors.set(id, chase(config, scene, id, a, wall))
      hunters.push(id)
    }
    const base = elapsed.get(scene) ?? 0
    const arrival = { scene, sceneVisit, starts: moves.length + 1, idle: [] }
    arrivals.push(arrival)
    const beats = ticks.get(sceneVisit) ?? []
    let j = 0,
      point = leader(room[0].row).position
    for (const view of room) {
      const { row, pass } = view
      const [x, y] = leader(row).position
      const moving = x !== point[0] || y !== point[1]
      let idle
      while (beats[j]?.order < pass.order) {
        const { tick, order } = beats[j++]
        // A held key can arrive after the first active beat. Retain the
        // native order and render boundary even before the first walk.
        if (!moving && arrival.starts === moves.length + 1) {
          idle = {
            tick,
            order,
            beat: base + j,
            frame: pass.tick === tick ? row.id : null,
            render: pass.order,
            sight: {},
          }
          arrival.idle.push(idle)
        }
        assert(view === room[0] || pass.tick === tick, `missing pursuit frame ${row.id}`)
        for (const id of hunters)
          if (active(id, row, pass)) actors.get(id).advance(view, point, tick)
      }
      for (const id of hunters) {
        if (!active(id, row, pass)) continue
        const frame = actors.get(id).pose(view, contacts.get(row.id) === id)
        const key = `${sources.get(scene).get(id).spriteNum}/${frame}`
        const dims = pass.actors.get(id).geometry.worldRect.slice(2)
        if (!sizes[key]) sizes[key] = dims
        else assert.deepEqual(sizes[key], dims, `cave sprite dimensions ${key}`)
      }
      if (moving) moves.push([row.id, base + j, pass.tick])
      const opponent = contacts.get(row.id)
      if (moving || opponent || idle)
        for (const a of row.cast) {
          if (!hunters.includes(a.id)) continue
          const covers = foreground(row, a, sources.get(scene).get(a.id).sLayer)
          if (idle) idle.sight[a.id] = [a.frame, covers]
          if (moving) {
            sight[a.id] ??= []
            sight[a.id].push([moves.length, a.frame, covers])
          }
          if (opponent === a.id)
            contact[a.id] = {
              step: moves.length,
              frame: row.id,
              position: a.position,
              facing: a.facing,
              pose: a.frame,
              covers,
            }
        }
      point = [x, y]
    }
    elapsed.set(scene, base + j)
    assert(j > 0, `no active beats for ${sceneVisit}`)
    clocks.push(j)
  }
  return {
    clocks,
    arrivals,
    moves,
    sight,
    sizes,
    contact,
    origins: Object.fromEntries(Array.from(actors, ([id, actor]) => [id, actor.origin])),
    actors: Object.fromEntries(Array.from(actors, ([id, actor]) => [id, actor.path])),
  }
}
