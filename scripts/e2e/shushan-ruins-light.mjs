import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { isDeepStrictEqual as same } from 'node:util'
import { gunzipSync } from 'node:zlib'
import { require as requireTs } from 'tsx/cjs/api'
import { repoRoot } from './browser-journey.mjs'
import { inspectDitherSamples } from './shushan-dither-samples.mjs'
import { asset, hasInk } from './story-world-frames.mjs'

// A paired hash cannot show that both engines drew the correct movie.
// Rebuild the actual 64 x 40 nearest-neighbour observation from each raw
// delta frame, including the signed offset selected by the original 0x35.
function projection(pixels, palette, shift) {
  const result = Buffer.alloc(64 * 40)
  for (let y = 0; y < 40; y++) {
    const line = y * 5 + 2 - shift
    if (line < 0 || line >= 200) continue
    for (let x = 0; x < 64; x++) result[64 * y + x] = palette[pixels[line * 320 + x * 5 + 2]]
  }
  return result
}

function gameFadeSample(image, original, label) {
  let xx = 0,
    xy = 0
  for (let i = 0; i < image.length; i++) {
    xx += original[i] * original[i]
    xy += original[i] * image[i]
  }
  const exposure = xy / xx
  assert(exposure >= 0 && exposure <= 1.015, label)
  for (let i = 0; i < image.length; i++)
    assert(Math.abs(image[i] - original[i] * exposure) <= 3, label)
  return exposure
}

// The black Canvas2D curtain in drawScriptFade is composited on RGB,
// before luma sampling. A fit on final luma biases dark palettes. Keep only
// raster paths that explain every sample across the entire recording.
function curtainSampler(engine, colors) {
  if (engine === 'game')
    return (row, frame, label) => gameFadeSample(row.image.luma, frame.raw, label)
  assert.equal(engine, 'reforge')
  let paths = [(c, a) => Math.round((c * (255 - a)) / 255), (c, a) => (c * (256 - a)) >> 8]
  return (row, frame, label) => {
    const opacity = row.effects.paletteFade
    assert(Number.isFinite(opacity) && opacity >= 0 && opacity <= 1, label)
    const a = opacity <= 0.001 ? 0 : Math.round(Number(opacity.toFixed(3)) * 255)
    paths = paths.filter((scale) => {
      const palette = colors.map(([r, g, b]) =>
        Math.round(0.299 * scale(r, a) + 0.587 * scale(g, a) + 0.114 * scale(b, a)),
      )
      return row.image.luma.equals(projection(frame.pixels, palette, frame.shift))
    })
    assert(paths.length, label)
    return 1 - a / 255
  }
}

export function filmBoundaries(ctx, source) {
  const { decodeRngFrames } = requireTs(
    resolve(repoRoot, 'packages/shared/src/rng.ts'),
    import.meta.url,
  )
  const { colors } = JSON.parse(
    readFileSync(resolve(repoRoot, 'data/extracted/data/palette/0.json')),
  )
  const brightness = colors.map(([r, g, b]) => Math.round(0.299 * r + 0.587 * g + 0.114 * b))
  const sample = curtainSampler(ctx.r.engine, colors)
  const rows = ctx.rows,
    indexed = new Map(rows.map((q) => [q.id, q]))
  const anchors = new Map(ctx.film.anchors.map((q) => [q.id, indexed.get(q.frame)]))
  const result = []
  for (const [movie, shake, scene, where] of [
    [5, 24895, 's149', 's149'],
    [2, 24902, 's150', 's149'],
    [4, 25028, 's151', 's150'],
  ]) {
    const shakeOp = source.commands[shake]
    assert.equal(shakeOp.opcode, 0x35)
    const [beats, amplitude] = shakeOp.operands
    const file = resolve(repoRoot, `data/extracted/data/animation/rng-0${movie}.rle`)
    const decoded = decodeRngFrames(gunzipSync(readFileSync(file)))
    const projected = decoded.map(({ pixels, index }, i) => {
      assert.equal(i, index)
      const stopped = movie === 4 && index >= 22
      const magnitude = stopped || index >= beats ? 0 : amplitude || 4
      const shift = magnitude * ((beats - index) % 2 === 1 ? -1 : 1)
      const raw = projection(pixels, brightness, shift)
      const row = anchors.get(`rng-${movie}-${index}`)
      assert(
        row?.image.luma.equals(raw),
        `RNG ${movie} frame ${index} differs from source at ${row?.id}`,
      )
      return { raw, pixels, shift }
    })
    const own = (q) => asset(q.effects.film?.asset) === movie
    const entry = rows.find((q) => own(q))
    const full = anchors.get(`rng-${movie}-0`)
    const last = anchors.get(`rng-${movie}-${decoded.length - 1}`)
    assert(entry && full && last, `missing movie ${movie}`)
    const window = rows.filter((q) => q.id >= entry.id && q.id <= last.id)
    let prior = 0
    for (const row of window) {
      const label = `RNG ${movie} submission ${row.id}`
      assert(own(row), label)
      const key = row.effects.film.frame,
        expected = projected[key]
      if (row.id < full.id) {
        const alpha = sample(row, expected, label)
        assert(alpha + 0.012 >= prior, label)
        prior = alpha
      } else assert(row.image.luma.equals(expected.raw), label)
    }
    // The outgoing palette fade may be on an untagged canvas. An old
    // overworld picture must never replace a held last frame, even briefly.
    const transition = rows.filter((q) => q.id > last.id)
    const dark = transition.find((q) => q.black)
    assert(dark, `RNG ${movie} blackout`)
    prior = 1
    const held = transition.filter((q) => q.id < dark.id)
    assert(held.length, `RNG ${movie} lost held fade`)
    for (const row of held) {
      const label = `RNG ${movie} tail ${row.id}`
      const alpha = sample(row, projected.at(-1), label)
      assert(alpha <= prior + 0.012 && !hasInk(row), label)
      prior = alpha
    }
    const next = transition.find((q) => q.id > dark.id && !q.black)
    assert(
      next?.lit &&
        next.painted &&
        !next.effects.held &&
        !next.cinematic &&
        !next.effects.film &&
        !hasInk(next) &&
        next.world.scene === scene,
      `RNG ${movie} leaked world after black`,
    )
    assert(
      !rows.some((q) => q.id >= entry.id && q.id < dark.id && q.world && q.world.scene !== where),
      `RNG ${movie} early world transfer`,
    )
    result.push([movie, entry.id, full.id, last.id, dark.id, next.id, window.length + held.length])
  }
  return result
}

const day = [255, 255, 255],
  warm = [255, 230, 102],
  night = [117, 229, 255]

// A scene switch can preserve the palette number while losing the actual
// fade destination. Test the drawn samples, including dialog and actors.
// Game finalizes 0x93 at level 63/64 and 0x80 in 32 integer /31 passes.
function memorySamples(part, n, { colors, nightColors }) {
  const compatible = (palette) => {
    const allowed = new Set(
      palette.map(([r, g, b]) => Math.round(0.299 * r + 0.587 * g + 0.114 * b)),
    )
    return (q) => q.image.luma.every((px) => allowed.has(px))
  }
  const almost = (rgb) => rgb.map((c) => (c * 63) >> 6)
  const full = compatible(n === 193 ? colors.map(almost) : colors)
  const stable = part.filter(
    (q) =>
      !q.fading && q.effects.dither == null && ![28628, 28719, 28721].includes(q.effects.caller),
  )
  assert(stable.length, `s${n} missing settled warm scene`)
  for (const q of stable) assert(full(q), `s${n} wrong visible palette at ${q.id}`)
  if (n !== 195) return
  const blend = part.filter((q) => q.effects.caller === 28721)
  const phases = Array.from({ length: 32 }, (_, i) => i).map((i) =>
    compatible(
      nightColors.map((rgb, k) =>
        almost(rgb).map((c, j) => Math.trunc((c * (31 - i) + colors[k][j] * i) / 31)),
      ),
    ),
  )
  // Allow repeated submissions without discarding competing index matches.
  let possible = new Set([-1])
  for (const q of blend) {
    const next = new Set()
    for (const index of possible)
      for (const i of [index, index + 1]) {
        if (phases[i]?.(q)) next.add(i)
      }
    assert(next.size, `L28721 unexpected palette at ${q.id}`)
    possible = next
  }
  assert(possible.has(31), 'incomplete L28721 night to warm transition')
}

export function exposure(part, n, game, memory) {
  if (game && memory)
    memorySamples(
      part,
      n,
      JSON.parse(readFileSync(resolve(repoRoot, 'data/extracted/data/palette/5.json'))),
    )

  let beforeNight = false,
    afterNight = false
  let prior = 0
  for (const q of part) {
    const fx = q.effects,
      label = `s${n} lighting ${q.id}`
    if (fx.held) continue
    if (game) {
      assert.equal(fx.paletteNumber, memory ? 5 : 0, label)
      if (n === 195) {
        if (fx.nightPalette) {
          assert(!afterNight, label)
          beforeNight = true
        } else afterNight = true
      } else assert.equal(fx.nightPalette, false, label)
      continue
    }
    if (n === 195) {
      const alpha = (fx.tint[0] - night[0]) / (warm[0] - night[0])
      assert(alpha >= prior && alpha <= 1, label)
      prior = alpha
      if (same(fx.tint, night)) beforeNight = true
      if (same(fx.tint, warm)) afterNight = true
      for (const [i, x] of fx.tint.entries()) {
        assert(Math.abs(x - (night[i] + alpha * (warm[i] - night[i]))) <= 2, label)
      }
    } else assert.deepEqual(fx.tint, memory ? warm : day, label)
    if (!q.fading) {
      const audit = q.tintAudit
      assert(
        audit?.before.some((k) => k > 7),
        label,
      )
      assert(
        audit.before.every((k, i) => Math.abs(audit.after[i] - (k * fx.tint[i]) / 255) <= 2),
        label,
      )
    }
  }
  if (n === 195) assert(beforeNight && afterNight, 'L28721 requires night to memory daylight')
}

// Match every original 0x73 to actual output, including the three cuts
// which change map. The current native paths both tag step 72.
const sweep = [0, 3, 1, 5, 2, 4]
// In the Reforge memories the canvas receives the warm multiply *before*
// the indexed dissolve. The terminal image is the exact tinted target.
// Recover all possible RGB endpoints consistent with these luma samples,
// and require a single pair to explain every intermediate step.
function verifyTintedDissolve(frames) {
  const { colors } = JSON.parse(
    readFileSync(resolve(repoRoot, 'data/extracted/data/palette/0.json')),
  )
  const luma = ([r, g, b]) => Math.round(0.299 * r + 0.587 * g + 0.114 * b)
  const grey = colors.map(luma)
  const candidates = colors.map((rgb, i) => {
    const tinted = rgb.map((v, k) => Math.round((v * warm[k]) / 255))
    let index = 0,
      best = Infinity
    for (const [j, p] of colors.entries()) {
      const distance = p.reduce((d, c, k) => d + (c - tinted[k]) ** 2, 0)
      if (distance < best) {
        index = j
        best = distance
      }
    }
    return { raw: grey[i], luma: luma(tinted), index, rgb: tinted.join() }
  })
  const byLuma = Map.groupBy(candidates, (t) => t.luma)
  const first = frames[0].row
  const target = first.backdropImage.luma
  const final = frames.at(-1).row.image.luma
  for (let i = 0; i < target.length; i++) {
    const phase = sweep.indexOf(((5 * Math.floor(i / 64) + 2) * 320 + 5 * (i % 64) + 2) % 6)
    const starts = byLuma.get(first.image.luma[i]) ?? []
    const ends = (byLuma.get(final[i]) ?? []).filter((t) => t.raw === target[i])
    const fits = (a, b) => {
      const from = a.index & 15,
        to = b.index & 15
      for (const { row, step } of frames) {
        if (step === 72) continue
        const visits = Math.floor((step + 5 - phase) / 6)
        const level = from + Math.sign(to - from) * Math.min(visits - 1, Math.abs(to - from))
        const wanted = !visits || a.rgb === b.rgb ? a.luma : grey[(b.index & 240) | level]
        if (row.image.luma[i] !== wanted) return false
      }
      return true
    }
    assert(
      starts.some((a) => ends.some((b) => fits(a, b))),
      `warm dissolve F${first.id} sample ${i}`,
    )
  }
}

export function dissolves(rows, source, game) {
  const groups = []
  for (const q of rows) {
    if (
      q.effects.dither == null ||
      !['s151', 's173', 's196', 's197', 's198'].includes(q.world?.scene)
    )
      continue
    const prior = groups.at(-1)?.at(-1)
    if (!prior || q.id !== prior.id + 1 || q.effects.dither < prior.effects.dither) groups.push([])
    groups.at(-1).push(q)
  }
  const calls = [
    [24913, 151],
    [24917, 151],
    [24927, 151],
    [27758, 173],
    [28740, 196],
    [28766, 197],
    [28779, 198],
  ]
  assert.equal(groups.length, calls.length, 'spirit, dream, and memory dissolves')
  const lookup = new Map(rows.map((q) => [q.id, q]))
  return groups.map((layer, i) => {
    const [ip, n] = calls[i]
    const c = source.commands[ip]
    assert.equal(c.opcode, 0x73)
    const ms = 10 * (c.operands[0] + 1)
    const first = layer[0]
    const before = lookup.get(first.id - 1)
    assert.equal(first.effects.dither, 0, `dissolve L${ip} start`)
    // A map change may keep a copy of the last submitted canvas until
    // the next map is ready. Walk the entire gap back to a real lit draw.
    let origin = before
    while (n >= 196 && origin?.effects.held) {
      assert(!origin.black && origin.pixels === first.pixels, `stale held frame L${ip}`)
      origin = lookup.get(origin.id - 1)
    }
    assert(origin?.lit && !origin.fading, `unlit source L${ip}`)
    if (n >= 196) assert.equal(origin.world.scene, `s${n - 1}`, `source map L${ip}`)
    assert.equal(origin.pixels, first.pixels, `unrelated source L${ip}`)
    assert.equal(first.pixels, before.pixels, `stale source L${ip}`)
    const frames = []
    for (const q of layer) {
      const step = q.effects.dither
      const label = `L${ip} dissolve ${step} at ${q?.id}`
      assert(q?.lit && !q.fading && q.world.scene === `s${n}` && !hasInk(q) && !q.cinematic, label)
      if (game) assert.equal(q.effects.caller, ip, label)
      const prev = frames.at(-1)
      assert(
        Number.isInteger(step) && step >= 0 && step <= 72 && (!prev || prev.step <= step),
        label,
      )
      if (prev?.step === step) {
        assert.equal(q.pixels, prev.row.pixels, label)
        continue
      }
      assert(Math.abs(q.atMs - first.atMs - step * ms) < Math.max(100, ms * 2), label)
      frames.push({ row: q, step })
    }
    const last = frames.at(-1)
    assert.equal(last.step, 72, `unfinished L${ip}`)
    // Game and daylight Reforge submit a complete palette target at 72.
    if (!game && n >= 196) verifyTintedDissolve(frames)
    else {
      const { colors } = JSON.parse(
        readFileSync(resolve(repoRoot, `data/extracted/data/palette/${n >= 196 ? 5 : 0}.json`)),
      )
      const draws = layer.map((row) => ({ row, step: row.effects.dither }))
      inspectDitherSamples(before, draws, colors)
      assert.equal(last.row.pixels, first.backdrop, `wrong L${ip} target`)
    }
    if (n !== 173) {
      assert.notEqual(first.pixels, last.row.pixels, `unseen target L${ip}`)
      assert(
        frames.some(({ row }) => row.pixels !== first.pixels && row.pixels !== last.row.pixels),
        `cut in place of L${ip}`,
      )
    }
    if (n >= 196)
      assert.deepEqual(
        frames.map((t) => t.step),
        Array.from({ length: 73 }, (_, i) => i),
        `skipped L${ip} phase`,
      )
    return [ip, first.id, last.row.id, frames.length]
  })
}
