import assert from 'node:assert/strict'
import palette from '../../data/extracted/data/palette/0.json' with { type: 'json' }
import { performance } from './miao-dali-cast.mjs'
import { sceneChanges } from './miao-peach-talk.mjs'
import { inspectDitherSamples } from './shushan-dither-samples.mjs'
import { explicitDissolves, waveBackdrops } from './story-dissolve-frames.mjs'
import { asset, cameraAt, foot, hasInk, sprite } from './story-world-frames.mjs'
import { caveStage } from './suzhou-cave-stage.mjs'
import { compact, sceneActors, windows } from './suzhou-world-draws.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

function reveal(ctx, e, pages) {
  const { rows } = ctx
  const arena = rows.filter((q) => q.effects.battle)
  const first = arena[0],
    last = arena.at(-1)
  assert(first.id > pages[e.team === 224 ? 3 : 8].frame)
  assert.deepEqual(
    compact(
      rows.filter((q) => q.lit || q.effects.battle),
      (q) => (q.effects.battle ? 'battle' : q.world.scene),
    ),
    [e.scene, 'battle', e.scene],
  )
  for (const q of arena) assert(!hasInk(q), `dialogue in arena at ${q.id}`)
  const start = rows.indexOf(last) + 1
  const restored = rows.findIndex((q, i) => i >= start && q.lit && !q.fading)
  assert(restored >= start)
  if (e.team === 224) assert(rows[restored].id <= pages[4].frame)
  const returning = rows.slice(start, restored)
  const game = ctx.r.engine === 'game'
  for (const q of returning) {
    assert((q.black || (q.lit && q.fading)) && !hasInk(q))
    if (!q.black && game) assert.equal(q.effects.paletteFade, 'in')
  }
  assert.deepEqual(rows[restored].world.camera, cameraAt(foot(e.position)))
  const ms = rows[restored].atMs - rows[start].atMs
  if (returning.length) assert(Math.abs(ms - 600) < 110, 'combat return')
  return { returning, ms }
}
function light(ctx, src, e, returning) {
  const game = ctx.r.engine === 'game'
  const layers = []
  for (const [i, frames] of [ctx.rows, ctx.reloaded].entries()) {
    for (const q of frames) {
      const f = q.effects
      if (i) assert(!hasInk(q) && !f.battle && f.dither == null)
      if (f.battle) continue
      if (f.dither != null) {
        if (q.id !== layers.at(-1)?.at(-1)?.id + 1) layers.push([])
        layers.at(-1).push(q)
      }
      if (returning.includes(q)) {
        if (q.black) continue
        assert.deepEqual(q.world.camera, cameraAt(foot(e.position)))
      } else assert(q.lit && !q.fading && !q.backdropBlack, `unexplained blackout ${q.id}`)
      assert.equal(f.wave ?? 0, e.team === 224 ? 2 : 0)
      assert(!q.cinematic && !f.shake)
      if (game) assert.deepEqual([f.paletteNumber, f.nightPalette], [0, false])
      else assert.deepEqual(f.tint, [255, 255, 255])
      assert.equal(asset(f.music), src.spec.track)
    }
  }
  const { rows } = ctx
  const fades =
    e.team === 224
      ? [
          [29986, 2160],
          [30151, 720],
        ]
      : []
  assert.equal(layers.length, fades.length)
  const ends = game
    ? layers.map((t) => t.at(-1))
    : explicitDissolves(
        ctx,
        layers,
        fades.map((f) => f[1]),
      )
  return layers.map((layer, i) => {
    const first = layer[0],
      after = ends[i],
      index = rows.indexOf(first),
      prior = rows[index - 1]
    const [ip, ms] = fades[i]
    const call = src.commands[ip]
    assert.deepEqual([call.opcode, ...call.operands], [0x73, ms / 720 - 1, 0, 0])
    assert.equal(first.pixels, prior.pixels)
    assert.equal(after.pixels, first.backdrop)
    const draws = rows.slice(index, rows.indexOf(after) + 1).map((row, j) => {
      assert(row.lit && row.painted && !row.fading && !hasInk(row))
      const step = row.effects.dither ?? 72
      assert.deepEqual([row.world.scene, row.world.camera], ['s201', cameraAt(foot([141, 41]))])
      assert(Math.abs(row.atMs - first.atMs - step * (ms / 72)) < 110, `L${ip} duration`)
      if (game) assert.equal(row.effects.caller, ip)
      return { row, step, prior: rows[index + j - 1] }
    })
    if (ms === 2160)
      assert.deepEqual(
        compact(draws, (q) => q.step),
        Array.from({ length: 73 }, (_, i) => i),
      )
    if (game) waveBackdrops(layer)
    const samples = inspectDitherSamples(prior, draws, palette.colors)
    assert.deepEqual(
      [sprite(prior, 'e3361')?.asset, sprite(after, 'e3361')?.asset],
      i ? [636, undefined] : [undefined, 636],
    )
    return { ip, first: first.id, last: after.id, ms: after.atMs - first.atMs, ...samples }
  })
}
function cast(rows) {
  const seen = rows.filter((q) => q.lit)
  const poses = (id, key) => compact(seen, (q) => sprite(q, id)?.[key] ?? null)
  assert.deepEqual(poses('party', 'asset'), [5, 2, 5])
  assert.deepEqual(poses('e3353', 'frame'), [0, 1, null])
  assert.deepEqual(poses('e3361', 'frame'), [null, 0, 1, 2, 3, null, 3, null])
  assert.deepEqual(poses('e3362', 'facing'), [null, 'left', 'down', 'left', 'down', 'left', null])
  const solo = seen.filter((q) => sprite(q)?.asset === 2)
  assert.deepEqual(
    compact(solo, (q) => sprite(q).facing),
    ['left', 'up', 'left'],
  )
  for (const q of solo) {
    assert.deepEqual(sprite(q).position, foot([141, 41]))
    assert(!sprite(q, 'party-member-1'))
    if (sprite(q, 'e3361')) assert.deepEqual(sprite(q, 'e3361').position, foot([138, 40]))
    if (sprite(q, 'e3362')) assert.deepEqual(sprite(q, 'e3362').position, foot([141, 39]))
  }
}
export function battleStage(ctx, src, e, pages) {
  const { r } = ctx
  const game = r.engine === 'game'
  const { returning, ms } = reveal(ctx, e, pages)
  const dissolves = light(ctx, src, e, returning)
  const actors = sceneActors(src.scenes)
  const active = sceneChanges(ctx, src)
  const views = [ctx.story, ctx.fresh].filter(Boolean).map((trace, i) => {
    if (!game) verifyWorldCadence(trace)
    const frames = i ? ctx.reloaded : ctx.rows
    const config = { ...src, game, report: r, story: trace, submissions: frames }
    return caveStage(config, trace, windows(frames, [[e.scene, 'day']]), actors, (id, row, p) =>
      active(id, row, p, i),
    )
  })
  if (e.team === 224) cast(ctx.rows)
  const { panels, tracks } = performance(ctx, src, views, actors)
  return { panels, tracks, returnMs: ms, dissolves }
}
