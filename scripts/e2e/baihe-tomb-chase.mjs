import assert from 'node:assert/strict'
import { checkPassageChase } from './baihe-passage-hunt.mjs'
import { projectedWall, pursuitFoot } from './suzhou-cave-ground.mjs'
import { caveBeats } from './suzhou-cave-party.mjs'

export function batches(trace, game) {
  return Map.groupBy(
    trace.causes
      .filter((c) =>
        game
          ? c.phase === 'auto-batch-start'
          : c.phase === 'cadence' && !c.frozen && c.after.tick !== c.before.tick,
      )
      .map((c) => ({
        tick: game ? c.tick : c.after.tick,
        order: c.order,
        sceneVisit: c.sceneVisit,
      })),
    (q) => q.sceneVisit,
  )
}
export function tombChase(ctx, stage) {
  const { rooms, restored, config, sources, alive, fights, reset } = stage
  const { story, fresh } = ctx
  const { game } = config
  const traceStates = new Map(
    [story, fresh].filter(Boolean).map((t) => [
      t,
      Map.groupBy(
        t.events.filter((e) => e.kind === 'actor'),
        (q) => q.id,
      ),
    ]),
  )
  const run = (trace, visits, contacts, active) =>
    checkPassageChase(
      {
        ...config,
        trace,
        fights: contacts,
        scriptTicks: game ? batches(trace, game) : caveBeats(trace, game, contacts),
        scriptedObjects: true,
        detour: game ? undefined : tombSidestep,
        rank: game ? undefined : tombRank,
        passable: (id, row) => {
          const actor = traceStates
            .get(trace)
            .get(id)
            ?.findLast((e) => e.atMs <= row.atMs)
          return actor?.state?.state < 2
        },
      },
      visits,
      sources,
      active,
    )
  const chase = run(story, rooms, fights, alive)
  const freshChase = fresh ? run(fresh, restored, [], reset) : null
  assert(fights.length)
  return { chase, fresh: freshChase }
}
export function tombSidestep(id) {
  const hash = [...`1:${id}`].reduce((n, c) => Math.imul(n ^ c.charCodeAt(0), 16777619), 2166136261)
  const preferred = hash & 1 ? 1 : -1
  let side = preferred,
    remaining = 0
  function reset() {
    side = preferred
    remaining = 0
  }
  function options(wall, point, dir, chase) {
    const primary = pursuitFoot(wall, false, point, dir, chase)
    if (primary === point) return []
    if (projectedWall(wall, point, dir, chase)) return [primary]
    const signs = remaining ? [side] : [preferred, -preferred]
    return [
      primary,
      ...signs
        .map((n) => pursuitFoot(wall, false, point, (dir + n + 4) % 4, chase, 'side'))
        .map((p) => (p === point ? null : p)),
    ]
  }
  function move(wall, point, dir, chase) {
    const primary = pursuitFoot(wall, false, point, dir, chase)
    if (primary === point) return [point, dir]
    if (chase.floating || !wall(...primary, true)) {
      reset()
      return [primary, dir]
    }
    // A wall recovery never spends a second choice to evade a body.
    if (projectedWall(wall, point, dir, chase)) return [point, dir]
    for (const sign of remaining ? [side] : [preferred, -preferred]) {
      const turn = (dir + sign + 4) % 4
      const candidate = pursuitFoot(wall, false, point, turn, chase, 'side')
      if (candidate === point || wall(...candidate, true)) continue
      side = sign
      remaining = remaining ? remaining - 1 : 3
      return [candidate, turn]
    }
    if (remaining) remaining--
    return [point, dir]
  }
  return { move, reset, options }
}

// Half-cell pursuers compete for space simultaneously. Potential sweeps
// determine who shares a fairness clock, even when the first choice is clear.
const overlap = ([x, y], [u, v]) => Math.abs(x - u) + 2 * Math.abs(y - v) < 32
function related(a, b) {
  return (
    a.options
      .filter(Boolean)
      .some((p) => overlap(p, b.start) || b.options.filter(Boolean).some((q) => overlap(p, q))) ||
    b.options.filter(Boolean).some((q) => overlap(q, a.start))
  )
}
function groups(moving) {
  const parts = []
  for (const mob of moving) {
    const joined = parts.filter((part) => part.some((other) => related(mob, other)))
    for (const part of joined) parts.splice(parts.indexOf(part), 1)
    parts.push([mob, ...joined.flat()])
  }
  return parts.filter((p) => p.length > 1)
}
function reserve(group, round, wall, result) {
  const ids = new Set(group.map((q) => q.id))
  const order = group.slice(round).concat(group.slice(0, round))
  const target = (q) => q.options[q.index] ?? q.start
  const blocked = (a, b) =>
    overlap(target(a), target(b)) || (overlap(target(a), b.start) && overlap(target(b), a.start))
  // Only the losing mover retries. Exhausting one side never revives a
  // previously rejected primary. A blocked body retains its starting square.
  for (;;) {
    // A side rejected by terrain consumes that retry before any
    // contention can promote a different pursuer.
    const rejected = group.find((q) => q.options[q.index] === null)
    if (rejected) {
      rejected.index++
      continue
    }
    const bad = new Set()
    for (const [i, a] of group.entries()) {
      if (a.options[a.index] && wall(a.id, ids)(...target(a), true)) bad.add(a)
      for (const b of group.slice(i + 1))
        if (blocked(a, b)) {
          bad.add(a)
          bad.add(b)
        }
    }
    if (!bad.size) break
    const losers = order.filter((q) => bad.has(q) && q.options[q.index])
    const retry = losers.findLast((q) => q.index + 1 < q.options.length) ?? losers.at(-1)
    assert(retry, 'overlapping stationary pursuers')
    retry.index++
  }
  for (const q of group) result.set(q.id, target(q))
}
export function tombRank() {
  const counters = new Map()
  return (pursuers, player, wall) => {
    const moving = pursuers
      .map((a) => ({ id: a.id, start: a.point(), options: a.candidates(player), index: 0 }))
      .filter((v) => v.options.length)
    const result = new Map()
    for (const group of groups(moving)) {
      group.sort((a, b) => a.id.localeCompare(b.id))
      const key = group.map((q) => q.id).join('/'),
        round = counters.get(key) ?? 0
      counters.set(key, round + 1)
      reserve(group, round % group.length, wall, result)
    }
    return result
  }
}
