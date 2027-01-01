import assert from 'node:assert/strict'
import { waveCycle } from './baihe-pool-clocks.mjs'
import { checkPresentationEffects } from './presentation-contract.mjs'
import { hasInk } from './story-world-frames.mjs'

// A palette dissolve keeps the target from step zero. The underlying wave
// keeps painting, so compare its 5x5 centre samples by source column. With
// amplitude two the signed displacement is floor(n * (16 - n) / 32).
export function waveBackdrops(rows) {
  assert(waveCycle(rows) > 0, 'static wave during dissolve')
  const lines = Array.from({ length: 40 }, () => new Map())
  const phases = new Map()
  for (const row of rows) {
    assert(row.painted && !row.effects.held && !row.effects.battle && !row.backdropBlack)
    assert.deepEqual(row.world, rows[0].world, 'scene changed during dissolve')
    const { wave, shift } = row.effects.fieldMotion
    assert.deepEqual([row.effects.wave, shift], [2, 0])
    const phase = wave[1]
    const pixels = row.backdropImage.luma
    assert.equal(pixels.length, 64 * lines.length)
    if (phases.has(phase)) assert.equal(row.backdrop, phases.get(phase))
    phases.set(phase, row.backdrop)
    for (const [i, sources] of lines.entries()) {
      const y = 5 * i + 2
      const angle = (phase + y) % 32
      const n = (angle % 16) + 1
      const offset = (angle < 16 ? 1 : -1) * Math.floor((n * (16 - n)) / 32)
      const line = pixels.subarray(i * 64, (i + 1) * 64)
      if (sources.has(offset)) assert.deepEqual(line, sources.get(offset), 'wave source row')
      else sources.set(offset, line)
    }
  }
  assert(phases.size > 1 && new Set(phases.values()).size === phases.size, 'frozen backdrop')
  const last = rows.at(-1)
  assert.equal(last.pixels, rows[0].backdrop)
  assert.deepEqual(last.image.luma, rows[0].backdropImage.luma)
}

// A presentation-draw is emitted for each change of palette phase. A
// 30 ms phase can occupy two or more refreshes. Bind every refresh to
// its clock and require unchanged samples until the next draw.
export function explicitDissolves({ story, rows }, layers, durations) {
  assert.equal(checkPresentationEffects(story).status, 'proved')
  const draws = story.causes.filter(
    (q) => q.phase === 'presentation-draw' && q.presentation.step != null,
  )
  const groups = Array.from(Map.groupBy(draws, (q) => q.effectId).values())
  assert.equal(groups.length, layers.length)
  assert.equal(groups.length, durations.length)
  const clocks = new Map(
    story.causes.filter((q) => q.phase === 'clock').map((q) => [q.clock.frameId, q]),
  )
  return groups.map((group, i) => {
    const layer = layers[i],
      first = layer[0],
      at = rows.indexOf(first)
    let index = 0
    for (let j = 0; j <= layer.length; j++) {
      const prior = rows[at + j - 1],
        row = rows[at + j]
      const id = group[0].clock.frameId + j
      const clock = clocks.get(id)
      assert.equal(row.id, first.id + j)
      assert(clock.atMs >= prior.atMs && clock.atMs <= row.atMs)
      assert.equal(clock.scene, first.world.scene)
      assert(row.painted && row.lit && !row.fading && !hasInk(row))
      assert.deepEqual([row.world.scene, row.world.camera], [first.world.scene, first.world.camera])
      if (j < layer.length) assert.equal(row, layer[j])
      else {
        assert.equal(row.effects.dither, null)
        assert.equal(row.pixels, first.backdrop)
        if (first.effects.fieldMotion?.wave) waveBackdrops([...layer, row])
        else assert.equal(row.pixels, row.backdrop)
      }
      const draw = group[index]
      const step = row.effects.dither ?? 72
      if (draw?.clock.frameId === id) {
        assert.equal(draw.scene, first.world.scene)
        assert.equal(draw.sceneVisit, clock.sceneVisit)
        assert(draw.atMs >= clock.atMs && draw.atMs <= row.atMs)
        assert.equal(draw.presentation.ms, durations[i])
        assert.equal(draw.presentation.step, step)
        index++
      } else {
        assert(j > 0 && j < layer.length && draw?.clock.frameId > id)
        assert.equal(step, prior.effects.dither)
        assert.equal(row.pixels, prior.pixels)
        assert.deepEqual(row.image.luma, prior.image.luma)
      }
    }
    assert.equal(index, group.length)
    return rows[at + layer.length]
  })
}
