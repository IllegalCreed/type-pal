import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assertStationaryReveal } from './stationary-reveal.mjs'

function sample(id, peak) {
  const black = peak <= 7
  const luma = Buffer.alloc(64 * 40, peak)
  luma.fill(0, 0, 64 * 20)
  return {
    id,
    black,
    lit: !black,
    backdropBlack: black,
    fading: peak < 200,
    world: { camera: [416, 1520] },
    image: { luma },
    effects: { paletteFade: 1 - peak / 200 },
  }
}

test('a dark sample still belongs to the ramp before first light', () => {
  const frames = [0, 3, 10, 20, 100, 200].map((peak, i) => sample(i, peak))
  for (const game of [true, false]) {
    assertStationaryReveal(frames, game)
    // Moving the inferred first-light boundary would hide this reversal.
    assert.throws(
      () => assertStationaryReveal(frames.with(2, sample(2, 0)), game),
      /stationary reveal at 2/,
    )
  }
})

test('stationary background cannot switch pictures at equal brightness', () => {
  const frames = [0, 20, 100, 200].map((peak, i) => sample(i, peak))
  frames[2].image.luma.reverse()
  assert.throws(() => assertStationaryReveal(frames, false), /stationary reveal at 2/)
})

test('Reforge opacity independently constrains every visible sample', () => {
  const frames = [0, 20, 100, 200].map((peak, i) => sample(i, peak))
  frames[1].effects.paletteFade = 0.6
  assert.throws(() => assertStationaryReveal(frames, false), /stationary reveal at 1/)
})
