import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { caveGround, pursuitFoot } from './suzhou-cave-ground.mjs'
import { CAVE_ROUTE } from './suzhou-cave-route.mjs'
import { quadrant } from './suzhou-city-paths.mjs'
import { directions } from './suzhou-world-draws.mjs'

// Align by authored player steps across all visits. Wall-clock frames and
// first active ticks differ, especially after a black transfer or a battle.
const route = CAVE_ROUTE.flatMap((leg, visit) =>
  fixedRoutePlan('game', leg).steps.map((step) => ({ ...step, visit })),
)
const same = (a, b) => a[0] === b[0] && a[1] === b[1]
const gap = (a, b) => Math.abs(a[0] - b[0]) + 2 * Math.abs(a[1] - b[1])

function inView([x, y], [px, py], [w, h]) {
  const left = x - Math.floor(w / 2),
    top = y + 7 - h
  return left + w > px - 160 && left < px + 160 && top + 4 < py + 88 && top + h > py - 112
}

function replay({ engine, cast }, spec) {
  const { scene, id, actor, chase, wall } = spec
  const game = engine === 'game'
  const { actors, contact, sight, moves, origins, sizes } = cast.pursuit
  const path = actors[id],
    seen = sight[id] ?? [],
    touch = contact[id]
  const result = []
  const size = actor.nSpriteFrames || 11
  let pos = [actor.x, actor.y],
    dir = actor.direction,
    j = 0,
    k = 0
  assert(Number.isInteger(origins[id]) && origins[id] >= 0 && origins[id] < size, id)
  function advance(frame, beat, from, to, visible, key) {
    const phase = (origins[id] + beat) % size
    const dx = from[0] - pos[0],
      dy = from[1] - pos[1]
    const distance = (Math.abs(dx) || Number(game)) + 2 * (Math.abs(dy) || Number(game))
    const moving = distance < chase.range * 32
    if (moving) {
      // A sign choice is legal only on an exactly tied Game axis.
      const move = path[j++]
      assert(move, key)
      const turn = directions.indexOf(move[3])
      dir = quadrant(
        game && !dx ? (turn < 2 ? -1 : 1) : dx,
        game && !dy ? (turn === 0 || turn === 3 ? 1 : -1) : dy,
      )
      pos = pursuitFoot(wall, game, pos, dir, chase)
      assert.deepEqual(move, [frame, ...pos, directions[dir], phase], key)
    }
    const pose = dir * actor.nSpriteFrames + phase
    const dims = sizes[`${actor.spriteNum}/${pose}`]
    if (frame === null) assert(!moving && !visible, key)
    else assert.equal(!!visible, inView(pos, to, dims), `visibility ${key}`)
    if (visible) assert.equal(visible[1], pose, key)
    const engaged = gap(pos, to) < (actor.triggerMode - 4) * 32 + 16
    return { frame, beat, pos, dir, phase, moving, visible, dims, engaged }
  }
  for (const [i, { scene: where, from, to, visit }] of route.entries()) {
    if (where !== scene) continue
    const step = i + 1,
      [frame, beat] = moves[i],
      key = `${engine} ${id} at step ${step}`
    const previous = result.at(-1)
    const waiting = []
    if (previous?.visit === visit) assert.equal(beat, previous.beat + 1, key)
    else
      for (const event of cast.pursuit.arrivals[visit].idle) {
        const sample = event.sight[id]
        const state = advance(
          event.frame,
          event.beat,
          from,
          from,
          sample ? [step, ...sample] : null,
          key,
        )
        assert(!state.engaged, `premature encounter ${key}`)
        waiting.push(state)
      }
    const visible = seen[k]?.[0] === step ? seen[k++] : null
    const point = advance(frame, beat, from, to, visible, key)
    const { engaged, phase } = point
    assert.equal(engaged, touch?.step === step, `unbound contact ${key}`)
    result.push({ step, visit, ...point, waiting })
    if (!engaged) continue
    const battle = cast.returns.find((r) => r.id === id)
    assert(
      visible &&
        battle?.before === touch.frame &&
        touch.frame >= frame &&
        touch.frame < (moves[i + 1]?.[0] ?? Infinity),
      key,
    )
    assert.deepEqual(touch.position, pos, key)
    const face = to[0] > pos[0] ? (to[1] > pos[1] ? 3 : 2) : to[1] > pos[1] ? 0 : 1
    const heading = actor.nSpriteFrames ? face : dir
    assert.deepEqual(
      [touch.facing, touch.pose],
      [directions[heading], actor.nSpriteFrames ? heading * actor.nSpriteFrames : phase],
      key,
    )
    break
  }
  assert.deepEqual([j, k], [path.length, seen.length], `unpaired trajectory ${engine} ${id}`)
  return result
}

function reason({ wall, chase, id }, origin, a, b) {
  const { from } = route[a.step - 1]
  // An unmatched arrival beat is causal only if it actually advanced
  // this actor against the stationary party on the recorded entry tile.
  const common = Math.min(a.waiting.length, b.waiting.length)
  if ([a, b].some((point) => point.waiting.slice(common).some((q) => q.moving))) {
    return { cause: 'entry-beat', game: a.waiting.map(detail), reforge: b.waiting.map(detail) }
  }
  const tie = from.map((x, i) => (x === origin[i] ? ['x', 'y'][i] : null)).filter(Boolean)
  if (tie.length && (a.dir !== b.dir || a.moving !== b.moving)) return { cause: 'axis-tie', tie }
  const key = `unexplained trajectory ${id} at ${a.step}`
  assert(a.moving && b.moving && a.dir === b.dir && !chase.floating, key)
  const probe = [
    origin[0] + (a.dir < 2 ? -16 : 16),
    origin[1] + (a.dir === 0 || a.dir === 3 ? 8 : -8),
  ]
  assert(wall(...probe, true) && !wall(...b.pos) && !same(b.pos, origin), key)
  return { cause: 'full-tile-probe', probe, actualStep: b.pos }
}

const detail = ({ frame, beat, pos, dir, phase, visible, moving }) => ({
  beat,
  frame,
  pos,
  facing: directions[dir],
  phase,
  chasing: moving,
  inView: !!visible,
  foreground: visible?.[2] ?? [],
})
function compareActor(recordings, spec) {
  const { id, actor } = spec
  const [a, b] = recordings.map((r) => replay(r, spec))
  const [left, right] = recordings.map((r) => r.cast.pursuit.contact[id])
  assert.equal(left?.step, right?.step, `different encounter ${id}`)
  assert.equal(a.length, b.length, `different lifetime ${id}`)
  const differences = [],
    viewChanges = []
  let open,
    phaseDifferences = 0
  for (const [i, g] of a.entries()) {
    const r = b[i],
      step = g.step
    assert.equal(step, r.step, id)
    const match = same(g.pos, r.pos) && g.dir === r.dir && g.moving === r.moving
    if (g.phase !== r.phase) phaseDifferences++
    const visible = !!g.visible !== !!r.visible || !equal(g.visible?.[2], r.visible?.[2])
    if (visible) {
      assert(
        !match || (g.phase !== r.phase && !same(g.dims, r.dims)),
        `unexplained visibility ${id} at ${step}`,
      )
      viewChanges.push({
        step,
        reason: match ? 'pose-size' : 'trajectory',
        game: detail(g),
        reforge: detail(r),
      })
    }
    if (match) {
      if (open) {
        open.rejoined = step
        open.sameFoot ??= step
        open = undefined
      }
      continue
    }
    if (!open) {
      // Only a common starting point can establish a new cause. During
      // a split both tracks are still replayed from the exact prior foot.
      const origin = i ? a[i - 1].pos : [actor.x, actor.y]
      open = {
        at: step,
        origin,
        target: route[step - 1].from,
        ...reason(spec, origin, g, r),
        rejoined: null,
        points: [],
      }
      differences.push(open)
    }
    // Once both have left the radius their separate resting positions
    // persist. Keep the last checked step without repeating idle rows.
    open.through = step
    if (same(g.pos, r.pos) && !open.sameFoot) open.sameFoot = step
    if (g.moving || r.moving || g.visible || r.visible)
      open.points.push({ step, game: detail(g), reforge: detail(r) })
  }
  const contact = left
    ? { step: left.step, party: route[left.step - 1].to, game: left, reforge: right }
    : null
  // The side audit has already proved each beat from the native clock.
  // Retain phase origins and every visit boundary to explain idle offsets.
  const clocks = recordings.map(({ engine, cast }, index) => {
    const track = index ? b : a
    return {
      engine,
      origin: cast.pursuit.origins[id],
      entryBeats: track
        .filter((point, j) => point.visit !== track[j - 1]?.visit)
        .map((point) => [point.step, point.beat]),
    }
  })
  return { checked: a.length, clocks, phaseDifferences, viewChanges, differences, contact }
}

function checkArrivals(p) {
  assert.equal(p.arrivals.length, CAVE_ROUTE.length, 'missing pursuit arrivals')
  const elapsed = new Map()
  let start = 0
  for (const [visit, leg] of CAVE_ROUTE.entries()) {
    const { scene, starts, idle } = p.arrivals[visit]
    const base = elapsed.get(scene) ?? 0
    const [first, beat, tick] = p.moves[start]
    const key = `active arrival clock ${scene} visit ${visit}`
    assert.deepEqual([scene, starts, beat], [leg.scene, start + 1, base + idle.length + 1], key)
    for (const [i, e] of idle.entries()) {
      assert(
        e.order < e.render && e.beat === base + i + 1 && e.tick === tick - idle.length + i,
        key,
      )
      if (e.frame === null) assert(visit === 0 && !Object.keys(e.sight).length, key)
      else assert(e.frame > (p.moves[start - 1]?.[0] ?? -1) && e.frame < first, key)
      if (i) assert(e.order > idle[i - 1].order && e.tick === idle[i - 1].tick + 1, key)
    }
    const count = leg.holds.reduce((sum, [, n]) => sum + n, 0)
    assert.equal(
      p.clocks[visit],
      idle.length + count + Number(visit === CAVE_ROUTE.length - 1),
      key,
    )
    elapsed.set(scene, base + p.clocks[visit])
    start += count
  }
}

export function compareCavePursuit(recordings, source) {
  assert.deepEqual(
    recordings.map((r) => r.engine),
    ['game', 'reforge'],
  )
  const actors = {}
  for (const [scene, original] of Object.entries(source.scenes)) {
    const wall = caveGround(original, source.terrain)
    for (const actor of original.eventObjects) {
      if (!actor.autoLabel || source.commands[Number(actor.autoLabel.slice(2))].opcode !== 0x4c)
        continue
      const id = `e${actor.id}`
      const chase = source.definitions[scene].entities.find((a) => a.id === id).hostile.chase
      actors[id] = { scene, id, actor, chase, wall }
    }
  }
  const [game, reforge] = recordings.map(({ cast }) => cast.pursuit)
  assert.deepEqual(game.sizes, reforge.sizes, 'cave sprite extents')
  for (const { cast } of recordings) {
    const p = cast.pursuit
    assert.equal(p.moves.length, route.length, 'missing pursuit step')
    checkArrivals(p)
    assert(
      p.moves.every(
        ([frame, beat], i) =>
          frame > (p.moves[i - 1]?.[0] ?? -1) && Number.isSafeInteger(beat) && beat > 0,
      ),
    )
    assert.deepEqual(
      Object.keys(p.actors).sort(),
      Object.keys(actors).sort(),
      'missing cave hunter',
    )
    assert.deepEqual(
      Object.keys(p.contact).sort(),
      cast.returns
        .map((f) => f.id)
        .filter((id) => actors[id])
        .sort(),
    )
  }
  return Object.fromEntries(
    Object.entries(actors).map(([id, spec]) => [id, compareActor(recordings, spec)]),
  )
}
