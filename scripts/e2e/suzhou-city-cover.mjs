import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { canCover } from './patrol-cover.mjs'
import { clippedActor, member, memberDepth, pixel } from './suzhou-world-draws.mjs'

// A route may revisit the same terrain for collision and drawing. Keep decoded
// cells only for that report, and verify the next report against its own files.
const terrainByReport = new WeakMap()
function terrainFor(mapNum, hashes) {
  const map = `map-${String(mapNum).padStart(3, '0')}`
  const path = `projects/pal/content/maps/${map}.json`
  const original = `data/extracted/data/tilemap/${mapNum}.json`
  const load = (file) => {
    const bytes = readFileSync(new URL(`../../${file}`, import.meta.url))
    assert.equal(createHash('sha256').update(bytes).digest('hex'), hashes[file], file)
    return JSON.parse(bytes)
  }
  const key = [map, hashes[path], hashes[original]].join('/')
  if (!terrainByReport.has(hashes)) terrainByReport.set(hashes, new Map())
  const terrain = terrainByReport.get(hashes)
  if (terrain.has(key)) return terrain.get(key)
  const { layers, collision } = load(path),
    { cells } = load(original)
  const foreground = []
  assert.equal(layers.length, 2)
  for (const [y, row] of cells.entries())
    for (const [col, cell] of row.entries())
      for (const [half, word] of [cell.lower, cell.upper].entries())
        for (const [layer, grid] of layers.entries()) {
          const bits = word >>> (layer * 16)
          const tile = ((bits & 255) | ((bits >>> 4) & 256)) - layer
          // The upper plane encodes no tile as -1. Its unused high bits
          // have no drawable depth; the canonical empty cell must be zero.
          const height = tile < 0 ? 0 : (bits >>> 8) & 15
          const r = 2 * y + half
          if (!layer && mapNum === 23)
            assert.equal(collision[r][col], (word >>> 13) & 1, 'street collision cell')
          assert.equal(grid.tiles[r][col], tile < 0 ? null : tile, `${map} tile ${r},${col}`)
          assert.equal(
            grid.heights === undefined ? 0 : grid.heights[r][col],
            height,
            `${map} elevation ${r},${col}`,
          )
          if (tile >= 0 && height)
            foreground.push({
              col,
              y,
              half,
              topDepth: r * 8 + 16 * height,
              key: [
                tile,
                col * 32 + half * 16 - 16,
                r * 8 - 8,
                32,
                15,
                r * 8 + 7 + layer + height * 8,
              ].join(','),
            })
        }
  terrain.set(key, { map, foreground, collision })
  return terrain.get(key)
}

// On the street, the second member falls back to the second trail point
// when the normal offset would stand on a wall or another solid actor.
// Compare the intended offset only when an independently verified walker
// occupies it. Keep the actual frame, blocker and positions in the evidence.
export function streetFormation(hashes, scene, story) {
  const { collision } = terrainFor(scene.mapNum, hashes)
  const updates = Map.groupBy(
    story.events.filter((e) => e.kind === 'actor' && e.scene === 's023'),
    (e) => e.id,
  )
  const offsets = []
  function placement(row, base, prior, actual) {
    const point = base.map((v, i) => 2 * v - prior[i])
    const [x, y] = point
    const tile = collision[y / 8]?.[Math.floor(x / 32)]
    assert(tile === 0 || tile === 1, 'street follower tile')
    const obstacles = row.cast.filter(
      (a) =>
        !member(a.id) &&
        Math.abs(x - a.position[0]) + 2 * Math.abs(y - a.position[1]) < 16 &&
        updates.get(a.id).findLast((e) => e.atMs <= row.atMs)?.state.state >= 2,
    )
    const target = tile || obstacles.length ? base : point
    assert.deepEqual(actual.slice(0, 2), target, `street follower collision at ${row.id}`)
    if (tile || obstacles.length !== 1 || obstacles[0].id !== 'e425') return actual
    offsets.push({ frame: row.id, point, actual, blocker: obstacles[0].position })
    return [...point, actual[2]]
  }
  return { placement, offsets }
}

// Reconstruct a stationary view with newly arrived actors removed. Keep
// shared foreground tiles, and never attribute a retained reveal to an NPC.
export function coverBeforeArrival(row, scene, hashes, arrived, layer) {
  const { foreground } = terrainFor(scene.mapNum, hashes)
  const cells = new Map(foreground.map((t) => [t.key, t]))
  const actors = Object.fromEntries(scene.eventObjects.map((o) => [o.id, o]))
  const [cx, cy] = row.world.camera
  return row.world.cover.filter(({ tile, rect: [x, y, w, h], depth, revealedParty }) => {
    if (revealedParty) return true
    const cell = cells.get([tile, x + cx, y + cy, w, h, depth].join(','))
    assert(cell, 'unknown tile during entry')
    const sources = row.cast.filter((pose) => canCover(pose, cell, actors, layer))
    return !sources.length || sources.some((pose) => !arrived.has(pose.id))
  })
}

// Compare the physical layer set, not repeated emissions of the same PAL blit.
// Both engines can collect a cover outside the screen when a walker enters.
export function cityCover(scene, hashes, game) {
  const { map, foreground } = terrainFor(scene.mapNum, hashes)
  const source = Object.fromEntries(scene.eventObjects.map((o) => [o.id, o]))
  const byPose = new Map()
  const retained = new Map()
  return (row, pass, precedingPose, layer = 0) => {
    const {
      camera: [cx, cy],
      cover,
    } = row.world
    assert.equal(row.world.map, map, `wrong map at ${row.id}`)
    const expected = new Set(),
      crew = new Map()
    // Occlusion tests use the native submitted rectangle. row.cast has
    // already aligned the party to Game's four-pixel foot for pose review.
    const actors = [...row.world.cast]
    for (const { id } of row.world.clippedCompanions ?? []) {
      assert(!actors.some((a) => a.id === id), `duplicate clipped companion ${id}`)
      actors.push(clippedActor(row, pass, id, game))
    }
    // PAL collects cover before clipping. A panning camera can move a
    // drawn party sprite completely outside the submitted view, just as
    // an NPC in the four-pixel strip above the screen can still add tiles.
    for (const [id, state] of pass.actors) {
      if (state.drawStatus !== 'drawn' || actors.some((p) => p.id === id)) continue
      actors.push(
        member(id)
          ? clippedActor(row, pass, id, game)
          : { id, rect: state.geometry.worldRect, position: pixel(state.position, game) },
      )
    }
    for (const actor of actors) {
      const order = member(actor.id) ? layer : source[Number(actor.id.slice(1))].sLayer
      const key = [actor.id, order, ...actor.position, ...actor.rect.slice(2)].join(',')
      if (!byPose.has(key))
        byPose.set(
          key,
          foreground.filter((t) => canCover(actor, t, source, layer)).map((t) => t.key),
        )
      const covers = byPose.get(key)
      for (const t of covers) expected.add(t)
      if (member(actor.id)) crew.set(actor.id, new Set(covers))
    }
    // D27: only a direct player overlap arms the short-lived transparency.
    // A retained-only cover never extends its own lifetime.
    if (!game) {
      // The latch reads performance.now() inside the renderer. The native
      // frame start and completed render bound the two unsampled instants.
      const start = pass.causalFrame.realNow,
        end = pass.atMs
      assert(start <= end)
      // A readback can arm the reveal before the capture tap starts.
      // The caller must prove that the prior native pass drew this same party pose.
      if (precedingPose) assert(!retained.size && precedingPose.atMs <= end)
      for (const [k, expiry] of retained) if (expiry.end <= start) retained.delete(k)
      const seen = new Map(
        cover.map(({ tile, rect: [x, y, w, h], depth, owners }) => [
          [tile, x + cx, y + cy, w, h, depth].join(','),
          (owners ?? []).map((o) => o.actor).sort(),
        ]),
      )
      assert.equal(cover.length, seen.size, 'duplicate Reforge overlay')
      const party = actors.filter((p) => member(p.id))
      const owners = new Map()
      for (const key of new Set([...expected, ...retained.keys()])) {
        const [, x, y, w, h, depth] = key.split(',').map(Number)
        const active = party.filter((p) => {
          const [l, t, r, b] = p.rect
          return (
            p.position[1] + memberDepth(p.id, false, hashes, layer) <= depth &&
            l < x + w &&
            t < y + h &&
            x < l + r &&
            y < t + b
          )
        })
        const direct = active.filter((p) => crew.get(p.id).has(key))
        // The pose is unchanged. A candidate collected by one sprite and
        // intersected only by another could not have armed the latch.
        if (precedingPose && direct.length && precedingPose.atMs + 120 > start)
          retained.set(key, {
            start: precedingPose.causalFrame.realNow + 120,
            end: precedingPose.atMs + 120,
          })
        const prior = retained.get(key)
        const extra = (seen.get(key)?.length ?? 0) > direct.length
        if (prior && active.length > direct.length && !extra) {
          assert(prior.start <= end, `premature end of D27 reveal at ${row.id}`)
          retained.delete(key)
        }
        const reveal = retained.has(key) ? active : direct
        if (!reveal.length) continue
        expected.add(key)
        owners.set(key, reveal.map((p) => p.id).sort())
        if (direct.length) retained.set(key, { start: start + 120, end: end + 120 })
      }
      for (const [key, ids] of seen)
        assert.deepEqual(ids, owners.get(key) ?? [], `wrong cover ownership ${key} at ${row.id}`)
    }
    const actual = new Set(
      cover.map(({ tile, rect: [x, y, w, h], depth }) =>
        [tile, x + cx, y + cy, w, h, depth].join(','),
      ),
    )
    assert.deepEqual(actual, expected, `wrong ${map} cover at ${row.id}`)
    return expected.size
  }
}
