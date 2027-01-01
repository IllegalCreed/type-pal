import assert from 'node:assert/strict'

/**
 * Check a held 64x40 recording against the original palette. Two indices may
 * share the same luma when lit. Each sample must keep one possible palette
 * index across the entire fade, with a single common shade for each picture.
 */
export function heldPaletteLevels(engine, colors, source, frames, raster = 'indexed') {
  assert(raster === 'indexed' || (engine === 'reforge' && raster === 'rounded64'))
  assert(engine === 'game' || engine === 'reforge')
  assert.equal(colors.length, 256)
  assert.equal(source.length, 64 * 40)
  const curve = Array.from({ length: 65 }, (_, step) => {
    // Game scales RGB by step / 64. Chromium composites the Reforge black
    // curtain using a rounded 8-bit source alpha and an opaque destination.
    // An opaque canvas composited at native 1/64 precision rounds each
    // channel before luma conversion. Pin one path for the entire window.
    const rounded = raster === 'rounded64'
    const scale = rounded || engine === 'game' ? 4 * step : 256 - Math.round(255 * (1 - step / 64))
    return colors.map((rgb) => {
      const [r, g, b] = rgb.map((v) => (v * scale + (rounded ? 128 : 0)) >> 8)
      return Math.round(0.299 * r + 0.587 * g + 0.114 * b)
    })
  })
  const indices = Array.from({ length: 256 }, () => [])
  for (const [index, y] of curve[64].entries()) indices[y].push(index)
  const possible = Array.from(source, (y) => indices[y])
  let ceiling = 60
  return frames.map(({ id, pixels }) => {
    assert.equal(pixels.length, source.length)
    const levels = []
    for (let level = ceiling; level >= 0; level--) {
      const palette = curve[level]
      if (possible.every((codes, i) => codes.some((code) => palette[code] === pixels[i])))
        levels.push(level)
    }
    assert.equal(levels.length, 1, `held frame ${id} has no unique palette level`)
    ceiling = levels[0]
    const palette = curve[ceiling]
    for (const [i, codes] of possible.entries())
      if (codes.length > 1) possible[i] = codes.filter((code) => palette[code] === pixels[i])
    return ceiling
  })
}
