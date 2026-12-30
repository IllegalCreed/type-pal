import assert from 'node:assert/strict'
import palette from '../../data/extracted/data/palette/0.json' with { type: 'json' }
import { checkPresentationEffects } from './presentation-contract.mjs'
import { inspectDitherSamples } from './shushan-dither-samples.mjs'
import { hasInk } from './story-world-frames.mjs'

// Only a change of dither step creates a draw cause. While the same step
// holds, later native submissions must still show the same pixels. The
// underwater backdrop continues to ripple independently of that canvas.
function bindDraws(story, draws, actor) {
  assert.equal(checkPresentationEffects(story).status, 'proved')
  const changes = story.causes.filter(
    (c) => c.phase === 'presentation-draw' && c.presentation.step != null,
  )
  const first = changes[0]
  assert(first)
  let used = 0
  for (const [n, { row, step, prior }] of draws.entries()) {
    if (n && draws[n - 1].step === step) continue
    const cause = changes[used++]
    assert(cause && cause.effectId === first.effectId && cause.runId === first.runId)
    assert.deepEqual(
      [
        cause.scene,
        cause.occurrence.self.entity,
        cause.occurrence.command.command,
        cause.presentation.ms,
        cause.presentation.step,
      ],
      ['s144', actor, { kind: 'ditherScreen', ms: 2160 }, 2160, step],
    )
    assert.equal(cause.clock.frameId, first.clock.frameId + n)
    assert(prior.atMs <= cause.atMs && cause.atMs <= row.atMs, `pool dissolve submission ${row.id}`)
  }
  assert.equal(used, changes.length)
}

export function poolDissolve(ctx, source, layer) {
  const op = source.commands[24844]
  assert.deepEqual([op.opcode, ...op.operands], [0x73, 2, 0, 0])
  const game = ctx.r.engine === 'game'
  const first = layer[0]
  const offset = ctx.rows.indexOf(first)
  assert(offset > 0)
  const prior = ctx.rows[offset - 1]
  assert(prior.lit && !hasInk(prior) && prior.world.scene === 's144')
  const count = layer.length + Number(!game)
  const draws = []
  for (let n = 0; n < count; n++) {
    const row = ctx.rows[offset + n]
    assert(
      row?.painted &&
        row.lit &&
        !row.fading &&
        !hasInk(row) &&
        !row.effects.battle &&
        !row.cinematic,
    )
    assert.deepEqual(
      [row.id, row.world.scene, row.world.camera, row.effects.wave],
      [first.id + n, 's144', prior.world.camera, 2],
    )
    if (n < layer.length) assert.equal(row, layer[n])
    else assert.equal(row.effects.dither, null)
    if (game) assert.equal(row.effects.caller, 24844)
    const step = row.effects.dither ?? 72
    assert(Math.abs(row.atMs - first.atMs - step * 30) < 110, `dissolve timing at frame ${row.id}`)
    draws.push({ row, step, prior: ctx.rows[offset + n - 1] })
  }
  if (!game) bindDraws(ctx.story, draws, source.spec.actor)
  const coverage = inspectDitherSamples(prior, draws, palette.colors)
  assert.equal(draws.at(-1).row.pixels, first.backdrop)
  const phases = new Set(draws.map((q) => q.step))
  assert.deepEqual(
    [...phases],
    Array.from({ length: 73 }, (_, i) => i),
  )
  return { first: first.id, last: draws.at(-1).row.id, ...coverage }
}
