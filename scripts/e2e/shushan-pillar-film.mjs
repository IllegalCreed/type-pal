import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { repoRoot } from './browser-journey.mjs'
import { nativeFilm } from './native-film.mjs'
import { asset, hasInk } from './story-world-frames.mjs'
import { compact } from './suzhou-world-draws.mjs'

const clips = [
  [5, 82, 7],
  [2, 93, 16],
  [4, 40, 6],
]
const sequence = (n) => Array.from({ length: n }, (_, i) => i)
// L25030 and L25032 play a single animation in two ranges. Both decoder
// intervals and the displayed seam between frames 21 and 22 must survive.
function split(r, segments, paints) {
  const manifest = 'data/extracted/data/rng-frames.json'
  for (const f of [
    manifest,
    'data/extracted/data/animation/rng-04.rle',
    'projects/pal/assets/migrated/frame-animations/004.tpfs',
  ]) {
    assert(r.dependencies.definition.declared.includes(f) && r.hashes[f], f)
  }
  const { chunkIndex, frameCount, frames } = JSON.parse(
    readFileSync(resolve(repoRoot, manifest), 'utf8'),
  ).chunks[4]
  assert.deepEqual([chunkIndex, frameCount, frames.map((f) => f.index)], [4, 40, sequence(40)])
  const game = r.engine === 'game'
  const id = game ? 4 : 'frame-animation.pal.004'
  assert.deepEqual(
    segments.map((s) => [s.asset, s.start, s.end, s.speed]),
    [
      [id, 0, 21, 6],
      [id, 22, game ? -1 : null, 9],
    ],
  )
  assert.deepEqual(
    paints.map((p) => p.frame),
    sequence(40),
  )
  assert(segments[0].endAtMs <= segments[1].startAtMs)
  for (const [i, s] of segments.entries()) {
    const shown = i ? paints.slice(22) : paints.slice(0, 22)
    for (const [j, p] of shown.entries()) {
      assert.equal(p.asset, id)
      assert(p.atMs >= s.startAtMs && p.atMs <= s.endAtMs)
      if (j) assert(p.atMs > shown[j - 1].atMs)
    }
    // Game consumes the first frame deadline while revealing it. Reforge
    // starts the first frame timer after the reveal callback has resolved.
    // Check the two intervals separately so a late frame cannot hide a cut.
    const frame = 1000 / s.speed
    const reveal = i ? 0 : 600 + (game ? 0 : frame)
    if (!i) {
      const first = shown[1].atMs - shown[0].atMs
      assert(first >= reveal - 100 && first < reveal + 160, 'RNG004 first frame reveal')
    }
    const lead = i ? 0 : 1
    const elapsed = shown.at(-1).atMs - shown[lead].atMs
    const expected = (shown.length - lead - 1) * frame
    assert(elapsed >= expected - 100 && elapsed < expected + 950, 'RNG004 frame rate')
    const ms = shown.at(-1).atMs - shown[0].atMs
    assert(ms >= expected + reveal - 100 && ms < expected + reveal + 950, 'RNG004 playback span')
  }
  return { startAtMs: segments[0].startAtMs, endAtMs: segments[1].endAtMs, paints }
}

export function pillarFilm(r, presentation, rows) {
  const { segments, paints } = presentation.film
  assert.equal(segments.length, 4)
  assert.equal(paints.length, 215)
  const game = r.engine === 'game'
  const frames = rows.filter((q) => q.effects.film)
  assert.deepEqual(
    compact(frames, (q) => [asset(q.effects.film.asset), q.effects.film.frame]),
    clips.flatMap(([id, count]) => sequence(count).map((i) => [id, i])),
  )
  const ids = new Set()
  const frameHashes = []
  const anchors = []
  let previous = 0
  for (const [i, [index, count, speed]] of clips.entries()) {
    const events = paints.filter((p) => asset(p.asset) === index)
    const recording =
      i === 2
        ? split(r, segments.slice(2), events)
        : nativeFilm(
            r,
            { segments: [segments[i]], paints: events },
            { index, count, speed, reveal: 600, overhead: 950 },
          )
    const { startAtMs, endAtMs } = recording
    assert(previous < startAtMs && startAtMs < endAtMs)
    previous = endAtMs
    const shown = frames.filter((q) => asset(q.effects.film.asset) === index)
    const first = shown[0]
    const last = shown.at(-1)
    assert(first.black, `movie ${index} must begin at black`)
    // A native Reforge movie submits frame zero throughout its first
    // hold. The first fully lit submission marks the end of the reveal.
    // Game writes frame zero once more at full power after its fade.
    const reveal = game
      ? shown.findLast((q) => q.effects.film.frame === 0)
      : shown.find((q) => q.effects.film.frame === 0 && !q.fading)
    assert(reveal, `RNG ${index} never revealed frame zero`)
    assert(
      !reveal.black && Math.abs(reveal.atMs - first.atMs - 600) < 160,
      `RNG ${index} initial fade`,
    )
    const next = rows.find(
      (q) => q.id > last.id && !q.black && !q.fading && !q.cinematic && !q.effects.film,
    )
    assert(next && next.world.scene === ['s149', 's150', 's151'][i])
    const window = rows.filter((q) => q.atMs >= startAtMs && q.id < next.id)
    for (const q of window) {
      assert(!q.effects.battle && !hasInk(q))
      if (q.cinematic) {
        assert(!game && q.painted && q.world?.scene === (i === 2 ? 's150' : 's149'))
        ids.add(q.id)
      }
      if (q.id > first.id && q.id < last.id)
        assert(q.effects.film || q.cinematic, `gap inside movie ${index}`)
    }
    const tail = window.filter((q) => q.id > last.id)
    const black = tail.find((q) => q.black)
    assert(black, `missing fade to black after movie ${index}`)
    const transition = tail.filter((q) => q.id < black.id)
    assert(
      transition.every((q) => q.fading && !q.cinematic),
      `world flash after movie ${index}`,
    )
    for (const n of sequence(count)) {
      const arrived = events[n].atMs
      const until = events[n + 1]?.atMs ?? endAtMs
      const image = shown.findLast(
        (q) => q.effects.film.frame === n && q.atMs >= arrived && q.atMs <= until,
      )
      assert(
        image && !image.black && (game ? image.effects.filmWrite : image.cinematic),
        `RNG ${index} frame ${n}`,
      )
      frameHashes.push(createHash('sha256').update(image.image.luma).digest('hex'))
      anchors.push({ id: `rng-${index}-${n}`, frame: image.id })
    }
  }
  return { ids, frameHashes, anchors }
}
