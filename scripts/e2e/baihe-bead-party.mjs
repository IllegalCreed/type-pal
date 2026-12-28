import assert from 'node:assert/strict'
import { beadBeats } from './baihe-bead-chase.mjs'
import { formation } from './jade-gate-party.mjs'
import { crew as partyActor, sprite } from './story-world-frames.mjs'
import { caveGround } from './suzhou-cave-ground.mjs'
import { caveBeats, clocks } from './suzhou-cave-party.mjs'
import { cycle, settle } from './suzhou-party-clock.mjs'
import { directions, pixel } from './suzhou-world-draws.mjs'

const crew = ['party', 'party-member-1', 'party-member-2']
const down = [
  [566, 266],
  [560, 272],
  [550, 282],
  [544, 288],
]
const up = [
  [1386, 1510],
  [1392, 1504],
  [1402, 1494],
  [1408, 1488],
]
const pushed = [
  [592, 248],
  [608, 240],
]
function scripted(points, dir, label) {
  return points.map((pos) => ({ pos, dir, label }))
}
function route(ctx, i, game) {
  const walk = (n) =>
    ctx.steps.walks[n].map((step) => ({
      pos: pixel(step.to, game),
      dir: directions.indexOf(step.key.slice(5).toLowerCase()),
      order: step.order,
    }))
  if (i === 0)
    return [...walk(0), ...scripted(pushed, 0, 11991), ...walk(1), ...scripted(down, 0, 36411)]
  if (i === 1) return [...walk(2), ...scripted(up, 2, 12515)]
  if (i === 2) return [...walk(3), ...scripted(down, 0, 36411)]
  return i === 3 ? [] : walk(4)
}
// Reconstruct the side's gait from the restore phase and the actual field
// clock. A native idle update swaps the next leading foot. Dialogue, combat
// and menu time do not. Each scripted nudge counts once on top of that clock.
export function stride(clock, room, fights = []) {
  const turns = clock.actions(room[0].pass)
  const { scene, sceneVisit: visit } = room[0].pass
  const facingChanges = new Map()
  for (const f of fights) {
    if (f.visit === visit && f.actor.nSpriteFrames) {
      // A stationary post-step claim spent this beat settling the
      // blocked move. A directional enemy cannot settle it a second time.
      const idle = turns.find((t) => t.tick === f.tick && !t.move)
      if (!idle) turns.push({ tick: f.tick, order: f.turn, facingContact: f.id })
      if (f.blockedFacing !== undefined) {
        assert(idle, 'missing blocked player beat')
        facingChanges.set(f.turn, f.blockedFacing)
      }
    }
  }
  turns.sort((a, b) => a.order - b.order)
  const receipt = { scene, visit, initial: clock.phase, idle: [], steps: [] }
  let i = 0,
    foot = 0,
    offset = clock.phase
  const advance = (order, movement) => {
    let moved
    while (turns[i]?.order <= order) {
      const turn = turns[i++]
      const { move } = turn
      if (move) {
        assert(!moved && movement?.order === move.order, 'unsubmitted free step')
        moved = move
      } else {
        assert(!moved, 'free step settled before paint')
        const before = clock.phase
        clock.phase = settle(before)
        offset = (offset + clock.phase - before + cycle.length) % cycle.length
        receipt.idle.push({ tick: turn.tick, order: turn.order, before, after: clock.phase })
        foot = 0
      }
    }
    if (movement) {
      assert(movement.label || moved, 'missing free step clock')
      clock.phase = (clock.phase + 1) % cycle.length
      foot = cycle[clock.phase]
    }
    return foot
  }
  // Compare the same displacement in a common phase. Resolve the two
  // standing slots using the independently advanced clock. No rendered
  // sample contributes to the phase correction.
  function record(pass, frame, move, actors) {
    const source = move.label ?? 'input'
    const raw = actors.map((a) => a.frame)
    const frames = raw.map((n) => {
      const lift = n % 3
      const actual = lift ? 2 * lift - 1 : clock.phase & 2
      assert.equal(actual, clock.phase, 'unaccounted party step')
      const phase = (actual + cycle.length - offset) % cycle.length
      return n - lift + cycle[phase]
    })
    receipt.steps.push({
      frame,
      tick: pass.tick,
      order: move.order ?? pass.order,
      source,
      phase: clock.phase,
      offset,
      raw,
      frames,
    })
    return { source, frames }
  }
  return { advance, record, receipt, facingChanges }
}
export function beadFormation(ctx, stage) {
  const { game } = stage.config
  const story = clocks(ctx.story, game, beadBeats(ctx.story, game, stage.fights))
  const fresh = ctx.fresh && clocks(ctx.fresh, game, caveBeats(ctx.fresh, game, []))
  const allRooms = [...stage.rooms, ...stage.restored]
  const result = trackFormation(ctx, stage, (i, scene) => ({
    gait: stride(i < stage.rooms.length ? story : fresh, allRooms[i]),
    path: route(ctx, i, game),
    dir: scene === 's060' ? 0 : 2,
    origin: scene === 's060' ? [1360, 1528] : i === 0 ? [416, 1840] : [608, 240],
    hangingStep: scene === 's060',
  }))
  assert.equal(result.timings.length, 10)
  return result
}
export function trackFormation(ctx, stage, plan) {
  const { rooms, restored, config } = stage
  const { terrain, scenes, game } = config
  const all = [],
    strides = [],
    timings = []
  for (const [i, room] of [...rooms, ...restored].entries()) {
    const { scene } = room[0].pass
    const {
      path,
      dir: heading,
      origin,
      hangingStep,
      gait,
      trail,
      initial,
      rear: initialRear,
      searches = [],
      partySprites = [2, 3, 7],
    } = plan(i, scene, game)
    const events = Map.groupBy(
      (i < rooms.length ? ctx.story : ctx.fresh).events.filter((e) => e.kind === 'actor'),
      (e) => e.id,
    )
    let search = 0
    let dir = heading
    const history = trail ?? [{ pos: origin, dir }]
    const ground = caveGround(scenes[scene], terrain)
    let expected =
      initial ??
      [0, 1, 2].map((n) => [
        origin[0] + (dir === 0 ? 16 : -16) * n,
        origin[1] + (dir === 0 ? -8 : 8) * n,
      ])
    let rear = initialRear ?? dir,
      index = 0,
      last
    for (const { row, pass } of room) {
      const actors = partySprites.map((_, k) => sprite(row, crew[k]))
      assert.equal(row.cast.filter((a) => partyActor(a.id)).length, partySprites.length)
      const key = `${scene} frame ${row.id}`
      assert(actors.every(Boolean), key)
      const next = path[index]
      const changed = actors[0].position.some((n, k) => n !== expected[0][k])
      if (next?.order) assert.equal(changed, next.order <= pass.order, key)
      if (changed) {
        assert(next, key)
        if (next.label && last?.label === next.label) {
          const ms = row.atMs - last.at
          assert(Math.abs(ms - 100) < 65, `${key} script stride ${ms}`)
          timings.push([next.label, row.id, ms])
        }
        dir = next.dir
        history.push(next)
        ;[expected, rear] = formation(history, terrain[scenes[scene].mapNum], pass, game, events)
        // Scripted nudges can leave the diamond centre. Test the projected
        // point against the real staggered tile, including a wall fallback.
        if (next.label && history.at(-3)?.pos[0] % 16) {
          const [x, y] = history.at(-3).pos
          const heading = history.at(-2).dir
          assert([0, 1, 2, 3].includes(heading))
          const proposed = [
            [x + (heading < 2 ? 16 : -16), y + (heading === 0 || heading === 3 ? -8 : 8)],
            [x + (heading % 2 ? -16 : 16), y + 8],
          ]
          expected = [next.pos, ...proposed.map((p) => (ground(...p, true) ? [x, y] : p))]
        }
        index++
        last = { ...next, at: row.atMs }
      }
      // A successful field search turns both companions without moving the trail.
      while (searches[search]?.order <= pass.order) {
        rear = dir
        search++
      }
      dir = gait?.facingChanges?.get(pass.order) ?? dir
      const phase = gait ? gait.advance(pass.order, changed && next) : actors[0].frame % 3
      const poses = expected
        .slice(0, partySprites.length)
        .map((pos, k) => [partySprites[k], pos, 3 * (k === 0 ? dir : rear) + phase])
      // L36411 sets only the leader's step. This pose survives the
      // portal and the save until the first real player movement.
      if (hangingStep && !index) for (const [k, p] of poses.entries()) p[2] = k === 0 ? 1 : 0
      assert.deepEqual(
        actors.map((p) => [p.asset, p.position, p.frame]),
        poses,
        key,
      )
      if (changed) {
        const pose = gait ? gait.record(pass, row.id, next, actors) : actors.map((a) => a.frame)
        if (!next.label)
          stage.onInputStep?.(all.length, {
            scene,
            history,
            pass,
            game,
            events,
            terrain: terrain[scenes[scene].mapNum],
            frame: row.id,
          })
        // The formation helper projects three slots even after a departure.
        // Compare exactly the actors just verified, in their party order.
        all.push([scene, actors.map((a) => a.position), dir, rear, pose])
      }
    }
    assert.equal(search, searches.length)
    if (gait) strides.push(gait.receipt)
    assert.equal(index, path.length, `missing player move at visit ${i}`)
  }
  return { all, timings, strides }
}
