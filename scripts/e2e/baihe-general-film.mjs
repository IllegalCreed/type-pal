import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { repoRoot } from './browser-journey.mjs'
import { compact, hasInk } from './story-world-frames.mjs'

const manifest = 'data/extracted/data/rng-frames.json'
function contract(r, film) {
  for (const path of [
    manifest,
    'data/extracted/data/animation/rng-00.rle',
    'projects/pal/assets/migrated/frame-animations/000.tpfs',
    'packages/game/src/shell/rng-player.ts',
    'packages/reforge/src/frame-animation-player.ts',
  ])
    assert(r.dependencies.definition.declared.includes(path) && r.hashes[path], path)
  const { chunkIndex, frameCount, frames } = JSON.parse(
    readFileSync(resolve(repoRoot, manifest), 'utf8'),
  ).chunks[0]
  const order = frames.map((f) => f.index)
  assert.deepEqual(
    [chunkIndex, frameCount, order],
    [0, 64, Array.from({ length: 64 }, (_, i) => i)],
  )
  const game = r.engine === 'game'
  const asset = game ? 0 : 'frame-animation.pal.000'
  const { segments, paints } = film
  assert.equal(segments.length, 1)
  const { startAtMs, endAtMs, ...spec } = segments[0]
  assert.deepEqual(spec, { asset, start: 0, end: game ? -1 : null, speed: 14 })
  assert.deepEqual(
    paints.map((p) => p.frame),
    order,
  )
  assert(startAtMs <= paints[0].atMs && paints.at(-1).atMs <= endAtMs)
  // 14 fps uses native timers. Decoder delivery is sampled on a separate
  // display clock; verify its whole span in addition to strict frame order.
  const span = paints.at(-1).atMs - paints[0].atMs
  assert(span >= 4400 && span < 4900, 'incorrect RNG playback rate')
  for (const [i, p] of paints.entries()) {
    assert.equal(p.asset, asset)
    if (i) assert(p.atMs > paints[i - 1].atMs)
  }
  return { game, asset, order, paints, startAtMs, endAtMs }
}
function checkTail(q, prior, game, head) {
  if (game) {
    assert(!q.painted && !q.world && !q.cinematic && q.effects.held && !q.effects.film)
    if (!q.black) assert.deepEqual([q.effects.caller, q.effects.paletteFade], [12180, 'out'])
  } else if (q.effects.held) {
    // SceneEntry now owns the previous composited image. No layer is submitted
    // underneath it. RGB rounding, alpha quantization and luma rounding each
    // contribute at most half a level to the measured curtain.
    const fade = q.effects.paletteFade
    assert(!q.cinematic && !q.painted && !q.effects.film && q.effects.fieldMotion.shift === 0)
    assert(fade >= prior.effects.paletteFade && fade <= 1)
    assert(
      q.image.luma.every((v, i) => Math.abs(v - head.image.luma[i] * (1 - fade)) <= 2),
      'held fade does not match last frame',
    )
  } else {
    assert(!prior.effects.held && q.effects.paletteFade === 0)
    // The untouched cinematic pass must remain the same through the entire fade.
    assert(q.backdropImage.luma.equals(head.backdropImage.luma), 'last frame replaced before black')
    if (!q.fading) assert(q.image.luma.equals(head.image.luma), 'scene flashed after RNG')
  }
  assert(
    q.image.luma.every((v, i) => v <= prior.image.luma[i]),
    'film brightened during blackout',
  )
}
export function checkGeneralFilm(r, presentation, rows) {
  const { game, asset, order, paints, startAtMs, endAtMs } = contract(r, presentation.film)
  const begin = rows.findIndex((q) => q.cinematic || q.effects.film)
  const end = rows.findIndex((q) => q.world?.scene === 's059')
  assert(begin > 0 && end > begin && rows[begin - 1].world?.scene === 's066')
  assert(!rows.slice(end).some((q) => q.cinematic || q.effects.film))
  const cuts = rows.slice(begin, end)
  const ids = new Set()
  const draws = cuts.filter((q) => q.effects.film)
  const first = draws[0],
    last = draws.find((q) => q.effects.film.frame === 63)
  assert.deepEqual(compact(draws.map((q) => q.effects.film.frame)), order)
  assert(!game || draws.length === 64)
  const frameHashes = []
  const anchors = []
  const frozen = rows[begin - 1]
  let prior = frozen
  for (const q of cuts) {
    assert(!q.effects.battle && !hasInk(q), 'overlay over film')
    if (!game && !q.effects.held) {
      assert(q.cinematic && q.world?.scene === 's066' && q.painted, 'exposed world during movie')
      ids.add(q.id)
    }
    if (q.id < first.id) {
      assert(!game && q.atMs >= startAtMs && !q.effects.film && !q.fading)
      assert(
        q.backdropImage.luma.equals(frozen.image.luma) && q.image.luma.equals(frozen.image.luma),
        'double shift before RNG',
      )
      assert.equal(q.effects.fieldMotion.shift, 0)
    } else if ((!game && !q.effects.held) || q.id <= last.id) {
      const cut = q.effects.film
      assert.equal(cut.asset, asset)
      const i = cut.frame
      if (game) assert(q.effects.filmWrite && !q.cinematic && !q.painted && !q.world)
      else assert.equal(q.effects.fieldMotion.shift, i % 2 ? 4 : -4, 'wrong cinematic shake beat')
      if (i === frameHashes.length) {
        assert(
          !q.fading &&
            !q.black &&
            q.atMs >= paints[i].atMs &&
            q.atMs <= (paints[i + 1]?.atMs ?? endAtMs),
        )
        frameHashes.push(createHash('sha256').update(q.image.luma).digest('hex'))
        anchors.push(q.id)
      } else if (i !== 63) {
        assert(
          !q.fading && q.image.luma.equals(prior.image.luma),
          'film changed between decoder writes',
        )
      }
    }
    if (q.id > last.id) checkTail(q, prior, game, last)
    prior = q
  }
  assert(
    endAtMs < prior.atMs &&
      prior.image.luma.every((v) => v === 0) &&
      (game ? rows[end].black : rows[end].effects.paletteFade > 0),
    'film did not end on black',
  )
  const fade = cuts.filter((q) => q.id > last.id && q.fading)
  assert(
    fade.some((q) => !q.black) && fade.at(-1).atMs - fade[0].atMs >= 500,
    'abbreviated film fade',
  )
  return {
    tape: presentation.film,
    ids,
    frameHashes,
    anchors,
    first: first.id,
    last: last.id,
    dark: prior.id,
    startAtMs,
    endAtMs,
  }
}
