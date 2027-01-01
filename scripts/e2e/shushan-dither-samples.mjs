import assert from 'node:assert/strict'

// The recorder samples the centre of each 5x5 block of PAL's 320x200
// logical screen. VIDEO_FadeScreen sweeps these six interleaves 12 times.
const sweep = [0, 3, 1, 5, 2, 4]
const size = 64 * 40

function samples(image, label) {
  assert.equal(image?.luma?.length, size, label)
  return image.luma
}

// A grey value can represent more than one palette entry. Keep ONE pair
// of endpoint indices for the whole trajectory, including every held lane.
// The first visit switches hue only. Visits 2..12 move one shade each.
function fits(frames, i, phase, start, end, luma, source) {
  const from = start & 15,
    to = end & 15
  const direction = Math.sign(to - from)
  for (const { row, step } of frames) {
    const visits = Math.floor((step + 5 - phase) / 6)
    const moves = Math.min(Math.abs(to - from), visits - 1)
    // Unvisited lanes still contain the unquantized source under D27.
    const index = (end & 240) | (from + direction * moves)
    if (row.image.luma[i] !== (visits === 0 ? source : luma[index])) return false
  }
  return true
}

// For palette-rendered scenes whose target is visible in the first
// backdrop. The caller owns clocks, required step coverage, and the
// untagged final draw. A refresh may combine multiple 10 ms steps.
export function inspectDitherSamples(prior, draws, palette, { from, to } = {}) {
  assert.equal(palette.length, 256)
  const luma = palette.map(([r, g, b]) => Math.round(0.299 * r + 0.587 * g + 0.114 * b))
  const byLuma = Map.groupBy(
    luma.map((_, k) => k),
    (k) => luma[k],
  )
  const origin = samples(prior.image, 'dither source')
  const target = samples(draws[0]?.row.backdropImage, 'dither target')
  assert.equal(draws[0].step, 0)
  assert.equal(draws.at(-1).step, 72)
  const middle = []
  let prev,
    repeats = 0
  for (const d of draws) {
    const { row, step } = d
    assert(Number.isInteger(step) && step >= (prev?.step ?? 0) && step <= 72)
    const label = `dither step ${step} at frame ${row.id}`
    const actual = samples(row.image, label)
    if (prev?.step === step) {
      assert.deepEqual(actual, prev.row.image.luma, `${label} changed while held`)
      repeats++
    } else if (step === 0 || step === 72) {
      assert.deepEqual(actual, step === 0 ? origin : target, `${label} wrong endpoint`)
    } else middle.push(d)
    prev = d
  }
  assert(middle.length, 'missing intermediate dither samples')
  for (let i = 0; i < size; i++) {
    const x = 5 * (i % 64) + 2,
      y = 5 * Math.floor(i / 64) + 2
    const phase = sweep.indexOf((320 * y + x) % 6)
    const starts = from?.has(i) ? [from.get(i)] : byLuma.get(origin[i]),
      ends = to?.has(i) ? [to.get(i)] : byLuma.get(target[i])
    const label = `dither F${draws[0].row.id} at ${x},${y}`
    assert(starts && ends, `${label} outside palette`)
    assert(
      starts.some((a) => ends.some((b) => fits(middle, i, phase, a, b, luma, origin[i]))),
      `${label} no fixed palette trajectory`,
    )
  }
  return { samples: size, draws: draws.length, repeats }
}
