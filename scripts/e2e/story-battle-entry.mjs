import assert from 'node:assert/strict'

// VIDEO_SwitchScreen replaces lanes in submission order. A correct final
// picture alone cannot establish what the player saw before the menu.
export function verifyEntryBands(of, one, menu) {
  const bands = of('entry-band')
  assert.deepEqual(
    bands.map((t) => [t.band, t.pixels.length]),
    Array.from({ length: 7 }, (_, i) => [i, 6]),
  )
  const source = one('entry-source')
  const destination = one('entry-complete')
  assert(
    source.pixels.length === 6 && destination.pixels.length === 6,
    'expected six lanes at both battle reveal endpoints',
  )
  const draws = [source, ...bands, destination, menu]
  for (const [i, draw] of draws.entries()) {
    assert(
      Number.isSafeInteger(draw.order) &&
        Number.isFinite(draw.atMs) &&
        (!i || (draws[i - 1].order < draw.order && draws[i - 1].atMs <= draw.atMs)),
      'invalid battle reveal order',
    )
  }
  assert(source.pixels.every((p, i) => p !== destination.pixels[i]))
  for (const { band, pixels } of bands) {
    const changed = [0, 3, 1, 5, 2, 4].slice(0, band)
    assert.deepEqual(
      pixels,
      source.pixels.map((p, i) => (changed.includes(i) ? destination.pixels[i] : p)),
      `wrong reveal band ${band}`,
    )
  }
  return source
}
