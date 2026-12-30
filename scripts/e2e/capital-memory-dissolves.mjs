import assert from 'node:assert/strict'
import { checkPresentationEffects } from './presentation-contract.mjs'
import { hasInk } from './story-world-frames.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { changeRows } from './suzhou-world-draws.mjs'

const cues = [
  [21763, 's138', 2, 0],
  [21827, 's138', 2, 60],
  [21971, 's140', 5, 0],
  [21977, 's140', 7, 54],
  [22282, 's142', 3, 70],
]

// Select by the authenticated capture, never the current checkout. The
// older renderer submitted the last blended buffer (including two residual
// samples at L21763). The newer one publishes the whole fixed destination.
function publishesTarget(report) {
  if (report.engine !== 'game') return true
  const source = report.hashes?.['packages/game/src/present/present.ts']
  if (source === '6e65cdf847a8a8acb34c2256ddb3d6a0cad4cffc24832f6e50e20a7c988bb749') return false
  assert.equal(
    source,
    'cbcf0c5053ee69330ccf77f9319c271d1749175a889c2f4844d1d96f63d458c8',
    'unknown Game dissolve renderer',
  )
  return true
}

// Game keeps phase 72 tagged until the next script update. Compare the
// first draw of each phase so a slow script tick cannot stretch the clock.
function original(layer, caller, step, starts, complete) {
  const first = layer[0]
  for (const [i, q] of starts.entries()) {
    assert(Math.abs(q.atMs - first.atMs - i * step) < step, `L_${caller} phase ${i} at ${q.id}`)
  }
  for (const q of layer) assert.equal(q.effects.caller, caller)
  if (complete) assert.equal(starts[72].pixels, first.backdrop)
  const last = layer.at(-1).image.luma
  const residual = Array.from(last, (v, i) => [i, v, first.backdropImage.luma[i]]).filter(
    ([, a, b]) => a !== b,
  )
  assert.deepEqual(
    residual,
    !complete && caller === 21763
      ? [
          [658, 36, 27],
          [850, 44, 34],
        ]
      : [],
  )
  assert(Math.abs(layer.at(-1).atMs - first.atMs - 72 * step) <= 100, `L_${caller} overrun`)
  // The clearing dissolve retains the same picture until L21972 brings
  // the silhouette forward. The other four exchange visible actors.
  if (caller === 21971) assert(layer.every((q) => q.pixels === first.pixels))
  else {
    assert.notEqual(first.pixels, first.backdrop)
    assert(starts.some((q) => q.pixels !== first.pixels && q.pixels !== first.backdrop))
  }
}

// The recorder takes the centre of every 5 x 5 block in the 320 x 200
// field. Each pass can change samples of just one of the six interleaves.
// A complete-target handoff may also change other lanes on step 72.
const sweep = [0, 3, 1, 5, 2, 4]
function phases(layer, complete, caller) {
  const starts = changeRows(layer, (q) => q.effects.dither)
  assert.equal(starts.length, 73, `L_${caller} missing phase`)
  for (const [step, frame] of starts.entries()) {
    assert.equal(frame.effects.dither, step)
    const pixels = frame.image.luma
    assert.equal(pixels.length, 64 * 40)
    if (!step || (complete && step === 72)) continue
    const last = starts[step - 1].image.luma
    for (let i = 0; i < pixels.length; i++) {
      if (last[i] === pixels[i]) continue
      const x = (i % 64) * 5 + 2
      const y = Math.floor(i / 64) * 5 + 2
      assert.equal((320 * y + x) % 6, sweep[(step - 1) % 6], `step ${step} at ${x},${y}`)
    }
  }
  for (const q of layer) {
    const first = starts[q.effects.dither]
    assert.equal(q.pixels, first.pixels)
    assert.deepEqual(q.image.luma, first.image.luma)
  }
  return starts
}

// In the warm memory the backdrop is sampled before multiply, the
// dissolve target afterwards. Use the same butterfly pose on its next
// rotation in the ordinary scene as the independent full-frame target.
function warmTarget(rows, last) {
  const turn = rows.find(
    (q) =>
      q.id > last.id &&
      q.world?.scene === 's142' &&
      q.cast.some((a) => a.id === 'e2383' && a.frame === 0),
  )
  assert(turn?.lit && !turn.fading && !hasInk(turn) && turn.effects.dither == null)
  assert.deepEqual(turn.world.camera, last.world.camera)
  assert.deepEqual(turn.cast, last.cast)
  assert.deepEqual(turn.effects.tint, [255, 230, 102])
  assert.deepEqual(turn.tintAudit, last.tintAudit)
  assert.equal(turn.backdrop, last.backdrop)
  assert.notEqual(turn.pixels, turn.backdrop)
  assert.equal(last.pixels, turn.pixels)
  assert.deepEqual(last.image.luma, turn.image.luma)
}
function pigment(rows, layer, caller) {
  const first = layer[0],
    last = layer.at(-1)
  const warm = caller === 22282
  const tint = warm ? [255, 230, 102] : [255, 255, 255]
  for (const q of layer) {
    assert.deepEqual(q.effects.tint, tint)
    assert.deepEqual(q.tintAudit, first.tintAudit)
  }
  const { before, after } = first.tintAudit
  assert.equal(before.length, 3)
  assert.equal(after.length, 3)
  for (const [i, n] of tint.entries()) {
    assert(before[i] > 0 && before[i] <= 255)
    if (n === 255) assert.equal(before[i], after[i])
    else assert(Math.abs(after[i] - (before[i] * n) / 255) < 1)
  }
  if (warm) warmTarget(rows, last)
  else {
    assert.equal(last.pixels, first.backdrop)
    assert.deepEqual(last.image.luma, first.backdropImage.luma)
  }
  if (caller === 21971) {
    // A static target. Palette quantisation during the effect can only
    // touch the alpha-blended party pixels under the foreground tiles.
    assert.equal(first.pixels, last.pixels)
    for (const q of layer) {
      for (const [i, n] of q.image.luma.entries()) {
        if (n === first.image.luma[i]) continue
        const x = (i % 64) * 5 + 2,
          y = Math.floor(i / 64) * 5 + 2
        const contains = ([a, b, w, h]) => x >= a && x < a + w && y >= b && y < b + h
        assert(
          q.world.cover.some(
            (c) =>
              contains(c.rect) && c.owners?.some((o) => o.actor === 'party' && contains(o.rect)),
          ),
        )
      }
    }
  } else {
    assert.notEqual(first.pixels, last.pixels)
    assert(layer.some((q) => q.pixels !== first.pixels && q.pixels !== last.pixels))
  }
}

// One presentation cause per changed phase, one submission per refresh.
// Tie every hold to the actual world pass and the phase deadline.
function timeline(rows, draws, passes, layer, starts, duration) {
  const first = layer[0],
    origin = draws[0].presentation.startedAt
  const base = draws[0].clock.frameId
  assert.equal(draws.length, starts.length)
  assert.equal(starts[72], layer.at(-1))
  for (const [i, q] of layer.entries()) {
    const step = q.effects.dither
    const prev = rows[q.id - rows[0].id - 1]
    const pass = passes.get(base + i)
    assert(pass && pass.atMs > prev.atMs && pass.atMs <= q.atMs, `missing scene draw at ${q.id}`)
    assert.equal(pass.scene, q.world.scene)
    assert.equal(pass.renderId, passes.get(base).renderId + i)
    assert.deepEqual([pass.view.camera.x, pass.view.camera.y], q.world.camera)
    assert(
      q.atMs >= origin + (duration * step) / 72 &&
        pass.atMs < origin + (duration * (step + 1)) / 72,
      `wrong dwell at ${q.id}`,
    )
    if (q !== starts[step]) continue
    const draw = draws[step]
    assert.equal(draw.clock.frameId, base + i)
    assert.equal(draw.scene, first.world.scene)
    assert.equal(draw.presentation.step, step)
    assert.equal(draw.presentation.ms, duration)
    assert(draw.atMs >= pass.atMs && draw.atMs <= q.atMs, `dither draw ${q.id}`)
  }
}
function projected({ story, rows }, layers, heads) {
  assert.equal(checkPresentationEffects(story).status, 'proved')
  const draws = story.causes.filter(
    (e) => e.phase === 'presentation-draw' && e.presentation.step != null,
  )
  const groups = Array.from(Map.groupBy(draws, (e) => e.effectId).values())
  assert.equal(groups.length, cues.length)
  const passes = new Map(story.worldRenders.map((e) => [e.causalFrame.frameId, e]))
  for (const [i, layer] of layers.entries()) {
    const [caller, , speed] = cues[i]
    timeline(rows, groups[i], passes, layer, heads[i], (speed + 1) * 720)
    pigment(rows, layer, caller)
  }
}

export function memoryDissolves(ctx, source) {
  const game = ctx.r.engine === 'game'
  const complete = publishesTarget(ctx.r)
  const heads = []
  const layers = []
  for (const q of ctx.rows) {
    if (q.effects.dither == null || !['s138', 's140', 's142'].includes(q.world?.scene)) continue
    if (q.id !== layers.at(-1)?.at(-1).id + 1) layers.push([])
    layers.at(-1).push(q)
  }
  assert.equal(layers.length, cues.length)
  const op = script(source.commands)
  for (const [i, layer] of layers.entries()) {
    const [caller, scene, speed, operand] = cues[i]
    assert.deepEqual(op(caller, 115), [speed, operand, 0])
    const first = layer[0]
    const prior = ctx.rows[first.id - ctx.rows[0].id - 1]
    assert.equal(prior.id, first.id - 1)
    assert(
      prior.lit && !prior.fading && !hasInk(prior) && !prior.dialogueWait,
      `L_${caller} dirty source`,
    )
    if (!game && scene !== 's142') assert.equal(prior.pixels, prior.backdrop)
    assert.equal(first.effects.dither, 0)
    assert.equal(first.pixels, prior.pixels, `L_${caller} source`)
    for (const q of layer) {
      assert(q.painted && q.lit && !q.fading && !hasInk(q))
      assert.equal(q.world.scene, scene)
      assert.deepEqual(q.world.camera, prior.world.camera)
      assert.equal(q.backdrop, first.backdrop)
    }
    const starts = phases(layer, complete, caller)
    heads.push(starts)
    if (game) original(layer, caller, (speed + 1) * 10, starts, complete)
  }
  if (!game) projected(ctx, layers, heads)
  return layers
}
