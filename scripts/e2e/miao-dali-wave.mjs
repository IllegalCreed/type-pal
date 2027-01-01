import assert from 'node:assert/strict'
import { waveCycle } from './baihe-pool-clocks.mjs'
import { mobileBoundary } from './capital-garden-boundary.mjs'
import { parkedPatrols } from './miao-dali-patrol.mjs'
import { forestBoundary } from './miao-wildlife.mjs'

const lava = (scene) => scene === 's201' || scene === 's212'

// The jewel and the two inner passages fade a snapshot. Reforge clears
// its map variable when committing the target. Game clears it after the
// fade. Validate the frozen source, then every paint of the new map.
export function transferWave(ctx, spec) {
  const scene = spec.start.scene
  const normal = (q) => (lava(q.world.scene) ? 2 : 0)
  if (!lava(scene) || spec.end.scene === scene) return normal
  // A walking exit at the city gate can still redraw the source.
  const exit = spec.end.scene === 's206'
  if (exit && !ctx.rows.some((q) => q.effects.held)) {
    assert.equal(ctx.r.engine, 'reforge')
    assert(!spec.jewel)
    return normal
  }
  const source = ctx.rows.filter((q) => q.world?.scene === scene)
  const index = source.findIndex((q) => q.effects.held)
  assert(index > 0)
  const last = source[index - 1]
  assert(last.lit && last.painted && !last.fading && !last.effects.held)
  assert.equal(last.effects.fieldMotion.wave[0], 2)
  const held = new Set(source.slice(index))
  assert.equal(held.size, ctx.rows.filter((q) => q.effects.held).length)
  for (const q of held) {
    assert(q.effects.held && !q.painted && q.fading)
    assert.deepEqual(q.world, last.world)
    assert.deepEqual(q.effects.fieldMotion, { wave: null, shift: 0 })
  }
  assert(source.at(-1).black)
  return (q) => (ctx.r.engine === 'reforge' && held.has(q) ? 0 : normal(q))
}

// Audit every contiguous paint, including the first pass after a battle.
// Held composites have no new phase. A new map starts a separate clock.
export function checkLavaWaves(ctx, spec) {
  for (const frames of [ctx.rows, ctx.reloaded ?? []]) {
    let begin = 0
    while (begin < frames.length) {
      const scene = frames[begin].world?.scene
      let end = begin + 1
      while (end < frames.length && frames[end].world?.scene === scene) end++
      if (lava(scene)) {
        const rows = frames.slice(begin, end)
        const moved = waveCycle(rows)
        for (const q of rows) {
          if (!q.painted || q.effects.held || q.effects.battle) continue
          assert.deepEqual([q.effects.wave, q.effects.fieldMotion.shift], [2, 0])
        }
        if (rows.some((q) => q.lit && !q.fading && !q.effects.held && q.painted))
          assert(moved > 0, 'frozen Fire Qilin Cave wave')
      } else if (spec.traceConfig === 'scripts/e2e/miao-lava.config.mts') {
        for (const q of frames.slice(begin, end)) {
          if (!q.painted || q.effects.held || q.effects.battle) continue
          assert.equal(q.effects.wave ?? 0, 0)
          assert.deepEqual(q.effects.fieldMotion, { wave: null, shift: 0 })
        }
      }
      begin = end
    }
  }
}

// Only project phases already proven by the native clocks. All other cast,
// party, camera and dialogue comparisons still run across the live park.
export function lavaBoundary(head, report, story, source, pool, tail, inspected) {
  const project = (rows) => {
    const scene = rows[0].world.scene
    if (!lava(scene)) return []
    assert(rows.every((row) => row.world.scene === scene))
    const claims = mobileBoundary(rows, report, story, null, [], true)
    parkedPatrols(rows, report, story, source, claims)
    return claims
  }
  // A route may enter or leave the cave. The wave clock owns only the
  // lava side of the transfer. Keep the chapter's normal key-up checks
  // on land, including the approach to the cave.
  const entry = lava(head[0].world.scene)
    ? project(head)
    : forestBoundary(head, report, story, source, pool, tail, inspected)
  return new Map([...entry, ...project(tail)])
}
