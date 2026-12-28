import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { nativeFilm } from './native-film.mjs'
import { hasInk } from './story-world-frames.mjs'
import { compact } from './suzhou-world-draws.mjs'

// L22108–16. The first decoded picture brightens for 600ms. Frame 139
// must still own the picture while the mountain entry fades to black.
export function summitFilm(r, presentation, rows) {
  const tape = presentation.film
  const { game, asset, order, paints, startAtMs, endAtMs } = nativeFilm(r, tape, {
    index: 3,
    count: 140,
    speed: 8,
    reveal: 600,
    overhead: 950,
  })
  const first = rows.findIndex((q) => q.cinematic || q.effects.film)
  const end = rows.findIndex((q) => q.world?.scene === 's155')
  assert(first > 0 && end > first)
  assert(!rows.slice(end).some((q) => q.cinematic || q.effects.film))
  const prior = rows[first - 1]
  assert(prior.world?.scene === 's140' && prior.black)
  const cuts = rows.slice(first, end)
  const draws = cuts.filter((q) => q.effects.film)
  assert.deepEqual(
    compact(draws, (q) => q.effects.film.frame),
    order,
  )
  const ids = new Set()
  const frameHashes = [],
    anchors = []
  const reveal = draws.filter((q) => q.effects.film.frame === 0)
  const painted = reveal.at(-1)
  assert(reveal[0].black && !painted.black)
  assert(Math.abs(painted.atMs - reveal[0].atMs - 600) < 155)
  const last = draws.find((q) => q.effects.film.frame === 139)
  let previous = prior
  for (const q of cuts) {
    assert(
      !q.effects.battle && !hasInk(q) && !q.effects.dither && !q.effects.wave && !q.effects.shake,
    )
    if (game) assert(!q.cinematic && !q.world && !q.painted)
    else if (q.cinematic) {
      assert(q.painted && q.world.scene === 's140')
      ids.add(q.id)
    }
    const write = q.effects.film
    if (q.id < draws[0].id) {
      assert(!game && q.cinematic && q.black && q.atMs >= startAtMs)
    } else if (q.id < painted.id) {
      assert.equal(write.asset, asset)
      assert.equal(write.frame, 0)
      assert(
        q.image.luma.every((v, i) => v + 1 >= previous.image.luma[i]),
        'nonmonotonic movie reveal',
      )
    } else if (q.id <= last.id) {
      assert.equal(write.asset, asset)
      assert(game ? q.effects.filmWrite : q.cinematic)
      const n = write.frame
      if (n === frameHashes.length) {
        assert(
          !q.fading &&
            !q.black &&
            q.atMs >= paints[n].atMs &&
            q.atMs <= (paints[n + 1]?.atMs ?? endAtMs),
        )
        frameHashes.push(createHash('sha256').update(q.image.luma).digest('hex'))
        anchors.push(q.id)
      } else {
        assert(!game && n === frameHashes.length - 1 && q.image.luma.equals(previous.image.luma))
      }
    } else {
      if (game) {
        assert(!write && q.effects.held)
        if (!q.black) assert.deepEqual([q.effects.caller, q.effects.paletteFade], [22114, 'out'])
      } else if (q.effects.held) {
        const f = q.effects.paletteFade
        assert(!q.cinematic && !write && !q.painted && f >= previous.effects.paletteFade && f <= 1)
        assert(q.image.luma.every((v, i) => Math.abs(v - last.image.luma[i] * (1 - f)) <= 2))
      } else {
        assert(
          q.cinematic &&
            write.frame === 139 &&
            write.asset === asset &&
            q.image.luma.equals(last.image.luma),
        )
      }
      assert(
        q.image.luma.every((v, i) => v <= previous.image.luma[i]),
        'unwanted paint after flight',
      )
    }
    previous = q
  }
  const tail = cuts.filter((q) => q.id > last.id && q.fading)
  assert(tail.some((q) => !q.black) && Math.abs(tail.at(-1).atMs - tail[0].atMs - 1200) < 150)
  assert(previous.atMs > endAtMs && previous.image.luma.every((v) => !v) && rows[end].black)
  assert.equal(anchors.length, 140)
  return {
    ids,
    frameHashes,
    anchors,
    first: anchors[0],
    last: last.id,
    dark: previous.id,
    startAtMs,
    endAtMs,
  }
}
