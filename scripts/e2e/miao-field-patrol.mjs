import assert from 'node:assert/strict'
import { departingStrip, idleStrip } from './miao-idle-strip.mjs'
import { foot } from './story-world-frames.mjs'
import { caveGround, pursuitFoot } from './suzhou-cave-ground.mjs'
import { quadrant } from './suzhou-city-paths.mjs'
import { directions, pixel } from './suzhou-world-draws.mjs'

const scene = 's190'
const participants = {
  210: [3198, 3208],
  211: [3198, 3201, 3208],
  '211-tea': [3208],
  212: [3208],
  '212-stone': [3204],
}
function origin(save, game, n, actor) {
  const id = `e${n}`
  if (game) {
    const { x, y, facing } = save.gs.allEventObjects[n]
    return [[x, y], facing]
  }
  const live = save.world.script.entityPos[scene]?.[id]
  const position = live ? foot([live.col, live.row]) : [actor.x, actor.y]
  return [position, save.sceneRuntime[scene].entities[id].facing ?? directions[actor.direction]]
}
export function fieldPatrol(ctx, src, fights) {
  const { fragment, start } = src.spec
  const actors = participants[fragment]
  if (!actors) return {}
  assert.equal(start.scene, scene)
  const map = src.scenes[scene],
    game = ctx.r.engine === 'game',
    prior = JSON.parse(ctx.original)
  const seen = new Set(
    ctx.story.events
      .filter(
        (q) =>
          q.kind === 'actor-render' &&
          q.scene === scene &&
          q.state.drawStatus === 'drawn' &&
          q.state.assetId === (game ? 60 : 'sprite-60'),
      )
      .map((q) => Number(q.id.slice(1))),
  )
  assert.deepEqual(seen, new Set(actors))
  const field = actors.map((n) => {
    const id = `e${n}`
    const actor = map.eventObjects.find((q) => q.id === n)
    const entity = src.definitions[scene].entities.find((q) => q.id === id)
    const { chase } = entity.hostile
    assert.deepEqual(
      [actor.autoLabel, actor.spriteNum, actor.nSpriteFrames, entity.sprite, chase],
      ['L_41121', 60, 0, 'sprite-60', { range: 6, speed: 2 }],
    )
    assert.deepEqual([src.commands[41121].opcode, src.commands[41121].operands], [76, [6, 2, 0]])
    const [position, restoredFacing] = origin(prior, game, n, actor)
    const carried = n === 3208 && !['210', '211'].includes(fragment)
    if (carried)
      assert.deepEqual(
        [position[1], restoredFacing, position[0] === 704 || (game && position[0] === 696)],
        [1176, 'left', true],
      )
    else
      assert.deepEqual(
        [position, restoredFacing],
        [[actor.x, actor.y], directions[actor.direction]],
      )
    const check =
      (n === 3198 && fragment === '211') || (n === 3208 && fragment === '212')
        ? departingStrip
        : idleStrip
    const proof = check(ctx.story, game, prior, {
      scene,
      id,
      position,
      restoredFacing,
      asset: 60,
      ip: 41121,
      frames: 2,
      terrain: src.terrain,
      map,
      chase,
      home: foot(start.position),
      fights,
    })
    if (n === 3201) {
      assert(ctx.r.encounters.some((q) => q.id === id))
      return proof
    }
    assert(!ctx.r.encounters.some((q) => q.id === id))
    const last = proof.path.at(-1)
    const end = last ? [[last[1], last[2]], last[3]] : [position, restoredFacing]
    assert.deepEqual(origin(ctx.save, game, n, actor), end)
    if (n === 3208 && fragment === '211')
      proof.fork = verifyFork(ctx.story, game, actor, proof, map, src.terrain, chase)
    return proof
  })
  return { field }
}

// At the vertical tie both native random signs are legal in Game. Replay
// both continuations against the real map and the same party inputs. Neither
// one may collide, reach the touch radius or acquire another pursuit beat.
function verifyFork(story, game, actor, proof, map, terrain, chase) {
  assert.equal(actor.triggerMode, 5)
  const touch = (actor.triggerMode - 4) * 32 + 16
  const blocked = caveGround(
    { ...map, eventObjects: map.eventObjects.filter((a) => a.id !== actor.id) },
    terrain,
  )
  const players = story.events.filter(
    (t) => t.kind === 'actor' && t.scene === scene && t.id === 'party' && t.state.position,
  )
  const distance = ([x, y], [a, b]) => Math.abs(x - a) + 2 * Math.abs(y - b)
  const at = (tick) => pixel(players.findLast((t) => t.tick < tick).state.position, game)
  const { path } = proof
  assert.equal(path.length, 16)
  assert.deepEqual(
    [path[9].slice(1), at(path[10][0])],
    [
      [720, 1188, 'up'],
      [720, 1160],
    ],
  )
  const routes = [-1, 1].map((sign) => {
    let pos = [720, 1188],
      nearest = Infinity
    const steps = []
    for (const [i, [tick]] of path.slice(10).entries()) {
      const leader = at(tick)
      const dx = leader[0] - pos[0],
        dy = leader[1] - pos[1]
      assert.equal(dx === 0, i === 0)
      assert(dy !== 0 && distance(leader, pos) < chase.range * 32)
      const heading = quadrant(dx || sign, dy)
      const next = pursuitFoot(blocked, true, pos, heading, chase)
      if (sign === 1) assert.deepEqual(pursuitFoot(blocked, false, pos, heading, chase), next)
      nearest = Math.min(nearest, distance(leader, pos), distance(leader, next))
      steps.push([...next, directions[heading]])
      pos = next
    }
    assert(nearest >= touch)
    assert.deepEqual(pos, [sign === 1 ? 704 : 696, 1176])
    const later = players
      .filter((e) => e.tick >= path.at(-1)[0])
      .map((e) => pixel(e.state.position, game))
    assert(later.length > 0)
    const clearance = Math.min(...later.map((q) => distance(q, pos)))
    assert(clearance >= chase.range * 32)
    return { sign, steps, nearest, clearance }
  })
  const chosen = game && path[10][3] === 'left' ? 0 : 1
  assert.deepEqual(
    path.slice(10).map((t) => t.slice(1)),
    routes[chosen].steps,
  )
  return { routes, chosen }
}
