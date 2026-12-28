import assert from 'node:assert/strict'
import { compareSide, inspectScene } from './baihe-side-evidence.mjs'
import { stairExit } from './capital-exorcism.mjs'
import { butterflies, gardenCast } from './capital-garden.mjs'
import { marketState } from './capital-market-evidence.mjs'
import { requestPages, requestSource } from './capital-return-pages.mjs'
import { sleep } from './capital-sleep.mjs'
import { sleepActors, sleepEffects } from './capital-sleep-effects.mjs'
import { descend, estateStairs } from './capital-stairs.mjs'
import { objectState } from './mountain-dialogue.mjs'
import { cameraAt } from './story-world-frames.mjs'
import { destination, walkEvents } from './suzhou-city-paths.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import {
  blackoutWindows,
  changeRows,
  compact,
  directions,
  leader,
  pixel,
} from './suzhou-world-draws.mjs'
import { fieldCast, partyAt } from './yangzhou-field-cast.mjs'

const stage = {
  scripts: [[19695, 19791, 's108']],
  scenes: ['s126', 's123', 's122', 's108'],
  ports: [15615, 15599],
  lengths: [20, 45, 14],
  calls: [
    ['s126', 2215, 15615],
    ['s123', null, 18014],
    ['s123', 2203, 15673],
    ['s122', null, 18260],
    ['s122', 2199, 15599],
    ['s108', null, 19695, 'legacy-001'],
  ],
  contacts: [
    ['s126', 'e2215', [71, 18, 0]],
    ['s123', 'e2203', [51, 6, 0]],
    ['s122', 'e2199', [68, 15, 0]],
  ],
  input: [['fragrance', 7, 's108']],
}
function reveal(cfg, rows, scenes, ports) {
  const { end, to } = blackoutWindows(rows).at(-1)
  const [ip] = ports[1],
    origin = destination(cfg.commands[ip].operands)
  assert.deepEqual(origin, [864, 1104])
  const cameras = new Map()
  let n = 1
  for (const row of rows.slice(end + 1, to + 2)) {
    const [x, y] = leader(row).position
    if (x !== origin[0] + 4 * n) n++
    assert(n >= 2 && n <= 8)
    assert.deepEqual([x, y], [origin[0] + 4 * n, origin[1] + 2 * n])
    cameras.set(row.id, cameraAt([x, y]))
  }
  return descend({ ...cfg, entryCameras: new Map([[ip, cameras]]) }, rows, scenes, ports)
}
function flight(ctx, source, room) {
  const game = ctx.r.engine === 'game'
  const id = 'e2006'
  const point = [704, 1104]
  const stages = [{ pos: [...point], frame: 4 }]
  const c = source.commands
  const count = 8 - 1 + c[19698].operands[0] + c[19700].operands[0]
  assert.equal(count, 22)
  for (let i = 0; i < count; i++) {
    const op = c[[19690, 19684, 19693, 19686][i % 4]]
    assert.equal(op.opcode, 125)
    const [, dx, dy] = op.operands
    point[0] += dx
    point[1] += (dy << 16) >> 16
    const frame = c[[19689, 19692][(i >> 1) % 2]].operands[0]
    stages.push({ pos: [...point], frame })
  }
  const moves = walkEvents(ctx.story, id)
  assert.deepEqual(
    moves.map((m) => pixel(m.state.position, game)),
    stages.slice(1).map((s) => s.pos),
  )
  const visible = room.filter((v) => v.pass.actors.get(id).visible)
  const changes = changeRows(visible, (v) => v.pass.actors.get(id).position)
  assert.equal(changes.length, count - 1)
  let taken = 0,
    draws = 0
  for (const v of visible) {
    if (v === changes[taken + 1]) taken++
    const s = stages[taken + 1]
    if (checkPose(v, game, id, s.pos, 0, s.frame)) draws++
  }
  assert(draws > 0)
  return { draws, steps: count }
}
// L19712 and L19717 turn the follower only. Game also writes the shared
// direction to that same value, while Yueru's submitted frame stays left.
function fragrance(room, game, pages, commands) {
  const sequence = []
  const add = (x, y, a, b, d, f, heading = d) =>
    sequence.push([x, y, a, b, d, f, game ? heading : d])
  for (let i = 2; i <= 8; i++) {
    const x = 864 + 4 * i,
      y = 1104 + 2 * i
    add(x, y, x - 24, y - 12, 3, 3)
  }
  for (const [d, f, h] of [
    [1, 3],
    [2, 3],
    [2, 2],
    [1, 3],
    [1, 2, 2],
    [1, 3, 3],
    [0, 3],
    [3, 3],
  ])
    add(896, 1120, 872, 1108, d, f, h)
  for (let i = 1; i <= 8; i++) add(896 + 4 * i, 1120 + 2 * i, 872 + 4 * i, 1108 + 2 * i, 3, 3)
  for (const [i, x] of [908, 912, 940, 936].entries())
    add(924 - i * 4, 1138 + i * 2, x, 1126 + i * 2, 0, i === 3 ? 0 : 3)
  add(912, 1144, 936, 1132, 3, 0)
  const poses = room.map(({ row }) => {
    const [a, b] = row.cast
      .filter((s) => s.id.startsWith('party'))
      .sort((a, b) => a.id.localeCompare(b.id))
    assert.deepEqual([a.asset, b.asset], [7, 2])
    const d = Math.floor(a.frame / 3),
      f = Math.floor(b.frame / 3)
    assert.equal(b.facing, directions[f])
    return {
      row,
      point: [...a.position, ...b.position, d, f, directions.indexOf(a.facing)],
      phase: a.frame % 3,
      rear: b.frame % 3,
    }
  })
  const steps = changeRows(poses, (p) => p.point)
  assert.deepEqual(
    steps.map((p) => p.point),
    sequence,
  )
  const waits = new Map([
    [7, 19698],
    [8, 19700],
    [9, 19703],
    [10, 19705],
    [14, 19723],
    [23, 19731],
    [27, 19733],
  ])
  let i = 0
  const clock = new Map()
  for (const p of poses) {
    if (p === steps[i + 1]) {
      i++
      const ip = waits.get(i)
      if (ip || i <= 6 || (i >= 16 && i <= 26)) {
        const ms = (ip ? commands[ip].operands[0] : 1) * 100
        assert(Math.abs(p.row.atMs - steps[i - 1].row.atMs - ms) < 95, `garden pacing ${i}`)
      }
    }
    // L19730 and L19732 both settle the party on the arrival tick. The
    // previous step still owns the walking phase, even on an idle-looking foot.
    const start = i <= 5 ? 0 : i >= 15 && i < 22 ? 15 : i >= 23 && i < 26 ? 23 : null
    assert.equal(p.rear, p.phase)
    if (start === null) assert.equal(p.phase, 0)
    else {
      if (!clock.has(start)) {
        const a = steps[start].phase
        const key = a === 0 ? (cycle.indexOf(steps[start + 1].phase) + 3) % 4 : cycle.indexOf(a)
        clock.set(start, key)
      }
      assert.equal(p.phase, cycle[(i - start + clock.get(start)) % 4])
    }
  }
  assert.deepEqual(
    pages.map((p) => steps.findLastIndex((s) => s.row.id <= p.frame)),
    [10, 11, 12, 14, 27, 27, 27],
  )
  return sequence.map((s) => s.slice(0, -1))
}

// The free portion of L19665 can straddle the terminal save. Every
// recorded position must be a contiguous suffix of the same exit route.
function departing(ctx, room, prior, game, progress) {
  assert.equal(objectState(ctx.save, 's126', 2216, 2), 0)
  const resumed = progress.inspect(room)
  const flight = walkEvents(ctx.story, 'e2220')
  if (game) {
    const a = prior.gs.allEventObjects[2220]
    assert.equal(a.autoLabel, 'L_19658')
    assert(a.x < 648 && a.y > 684)
    assert(flight.length >= 20)
    for (const [i, m] of flight.entries())
      assert.deepEqual(m.state.position, [a.x - 10 * (i + 1), a.y + 5 * (i + 1)])
  } else {
    assert.equal(objectState(prior, 's126', 2220, 0), 0)
    assert.equal(flight.length, 0)
  }
  for (const { row } of room) assert(!row.cast.some((a) => a.id === 'e2220'))
  return { ...resumed, offCamera: flight.length }
}

export const sleepSource = () => requestSource(sleep, stage)
export async function inspectSleep(ctx, source) {
  const { r, story } = ctx,
    game = r.engine === 'game'
  const { painted, plain, runs } = await requestPages(ctx, source)
  const effects = sleepEffects(ctx, source)
  const stop = story.causes.find(
    (c) =>
      c.phase === 'command' &&
      (game
        ? c.ip === 19702
        : c.occurrence?.command?.command?.target?.entity === 'e2006' &&
          c.occurrence.command.command.kind === 'setEntityState' &&
          c.occurrence.command.command.state === 0),
  )
  assert(stop)
  const prior = JSON.parse(ctx.original)
  const progress = stairExit(story, prior, game, true)
  return inspectScene({ ...ctx, rows: painted }, source, {
    ...stage,
    manualPages: plain,
    submissions: ctx.rows,
    lengths: [...stage.lengths, ...(ctx.fresh ? [1] : [])],
    transferLegs: [0, 2],
    interactions: () => runs,
    track: 32,
    waveAt: effects.waveAt,
    transitions: reveal,
    active(id, row, pass, i) {
      if (id === 'e2006') return !i && pass.order < stop.order
      if (id === 'e2216') return !i && progress.active(pass)
      if (id === 'e2220') return game
      if (['e2217', 'e2218', 'e2219'].includes(id)) return false
      return effects.active(id, row, pass, i)
    },
    special(c, src, views, actors, pages) {
      const fixed = fieldCast(
        views,
        actors,
        src,
        game,
        new Set([
          ...butterflies,
          ...sleepActors,
          'e2216',
          'e2217',
          'e2218',
          'e2219',
          'e2220',
          'e2006',
        ]),
      )
      const duty = effects.audit(views, actors)
      const garden = gardenCast(c, src, views, actors)
      const descent = estateStairs(views[0])
      const running = flight(c, src, views[0].rooms.at(-1))
      const look = fragrance(views[0].rooms.at(-1), game, pages, src.commands)
      const path = views.flatMap((v, i) =>
        v.rooms.filter((_r, j) => i || j < 3).map((r) => compact(r, (v) => partyAt(v.row, [7, 2]))),
      )
      const tail = departing(c, views[0].rooms[0], prior, game, progress)
      const state = marketState(c)
      assert.deepEqual(r.after, r.before)
      return { shared: { state, descent, look, path }, garden, fixed, running, duty, tail }
    },
  })
}
export const compareSleep = async (g, r) => compareSide(g, r, await sleepSource(), inspectSleep)
