import assert from 'node:assert/strict'

// For cuts that reveal a fixed, unobstructed world. Use the first fully
// lit view as a spatial reference, including the dim samples that the
// blackout detector classifies as black. Do not apply to moving shots.
export function assertStationaryReveal(rows, game) {
  const last = rows.at(-1)
  assert(rows.length > 1 && last.lit && !last.fading && !last.backdropBlack)
  const full = last.image.luma
  const peak = Math.max(...full)
  assert(peak > 7)
  let previous = 0
  for (const row of rows) {
    const key = `stationary reveal at ${row.id}`
    const pixels = row.image.luma
    assert.deepEqual(row.world.camera, last.world.camera, key)
    assert.equal(pixels.length, full.length, key)
    const light = Math.max(...pixels)
    assert(light >= previous, key)
    assert.equal(row.black, light <= 7, key)
    assert.equal(row.backdropBlack, row.black, key)
    assert.equal(row.lit, !row.black, key)
    const brightness = game ? light / peak : 1 - row.effects.paletteFade
    // Input and reference are separately quantised 8-bit luma samples.
    // A wrong map can brighten at the right speed, so check every cell.
    assert(
      pixels.every((v, i) => Math.abs(v - brightness * full[i]) <= 2),
      key,
    )
    previous = light
  }
}
