import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { repoRoot } from './browser-journey.mjs'

const manifest = 'data/extracted/data/rng-frames.json'
export function nativeFilm(r, film, { index, count, speed, reveal = 0, overhead }) {
  const padded = String(index).padStart(3, '0')
  for (const path of [
    manifest,
    `data/extracted/data/animation/rng-${padded.slice(-2)}.rle`,
    `projects/pal/assets/migrated/frame-animations/${padded}.tpfs`,
    'packages/game/src/shell/rng-player.ts',
    'packages/reforge/src/frame-animation-player.ts',
  ])
    assert(r.dependencies.definition.declared.includes(path) && r.hashes[path], path)
  const { chunkIndex, frameCount, frames } = JSON.parse(
    readFileSync(resolve(repoRoot, manifest), 'utf8'),
  ).chunks[index]
  const order = frames.map((f) => f.index)
  assert.deepEqual(
    [chunkIndex, frameCount, order],
    [index, count, Array.from({ length: count }, (_, i) => i)],
  )
  const game = r.engine === 'game'
  const asset = game ? index : `frame-animation.pal.${padded}`
  const { segments, paints } = film
  assert.equal(segments.length, 1)
  const { startAtMs, endAtMs, ...spec } = segments[0]
  assert.deepEqual(spec, { asset, start: 0, end: game ? -1 : null, speed })
  assert.deepEqual(
    paints.map((p) => p.frame),
    order,
  )
  assert(startAtMs <= paints[0].atMs && paints.at(-1).atMs <= endAtMs)
  // Playback uses native timers. Decoder delivery is sampled on a separate
  // display clock; verify its whole span in addition to strict frame order.
  const span = paints.at(-1).atMs - paints[0].atMs
  const expected = ((count - 1) * 1000) / speed + reveal
  assert(span >= expected - 100 && span < expected + overhead, 'incorrect RNG playback rate')
  for (const [i, p] of paints.entries()) {
    assert.equal(p.asset, asset)
    if (i) assert(p.atMs > paints[i - 1].atMs)
  }
  return { game, asset, order, paints, startAtMs, endAtMs }
}
