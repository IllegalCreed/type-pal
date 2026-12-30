import assert from 'node:assert/strict'

// VIDEO_SwitchScreen replaces lanes in submission order. A correct final
// picture alone cannot establish what the player saw before the menu.
export function verifyEntryBands(of, one, menu, pendingPage = false) {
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
  const under = of('entry-underlay')
  const ink = of('entry-ink')
  assert.deepEqual([under.length, ink.length], pendingPage ? [7, 1] : [0, 0])
  const layers = pendingPage
    ? bands.flatMap((band, i) => (i ? [under[i], band] : [under[i], band, ink[0]]))
    : bands
  const draws = [source, ...layers, destination, menu]
  for (const [i, draw] of draws.entries()) {
    assert(
      Number.isSafeInteger(draw.order) &&
        Number.isFinite(draw.atMs) &&
        (!i || (draws[i - 1].order < draw.order && draws[i - 1].atMs <= draw.atMs)),
      'invalid battle reveal order',
    )
  }
  assert(source.pixels.every((p, i) => p !== destination.pixels[i]))
  if (pendingPage) {
    for (const [i, draw] of under.entries()) {
      assert.equal(draw.band, i)
      assert.deepEqual(draw.backup, source.pixels)
    }
    verifyLayers(under, source, under[6])
    // Establish that the only difference before the first replacement is
    // the page's new ink. The dialogue verifier binds these indices to glyphs.
    assert.deepEqual(
      ink[0].changed.length === 0,
      source.pixels.every((p, i) => p === bands[0].pixels[i]),
    )
  }
  verifyLayers(bands, pendingPage ? bands[0] : source, destination)
  return source
}

function verifyLayers(bands, source, destination) {
  for (const { band, pixels } of bands) {
    const changed = [0, 3, 1, 5, 2, 4].slice(0, band)
    assert.deepEqual(
      pixels,
      source.pixels.map((p, i) => (changed.includes(i) ? destination.pixels[i] : p)),
      `wrong reveal band ${band}`,
    )
  }
}
