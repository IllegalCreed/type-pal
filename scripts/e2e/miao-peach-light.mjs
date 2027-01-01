import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import palette from '../../data/extracted/data/palette/0.json' with { type: 'json' }
import { parsePalSpriteChunk } from '../../packages/shared/src/rle.ts'
import { sha256 } from './browser-journey.mjs'
import { partyCoverPalette } from './dither-party-cover.mjs'
import { inspectDitherSamples } from './shushan-dither-samples.mjs'
import { explicitDissolves } from './story-dissolve-frames.mjs'
import { asset, cameraAt, foot, hasInk, sprite } from './story-world-frames.mjs'
import { inspectCurtain } from './suzhou-curtain.mjs'
import { blackoutWindows, compact, member } from './suzhou-world-draws.mjs'

const scenes = ['s181', 's183', 's182']
const fades = [
  [27646, 720, [2997, 2998, 2999]],
  [27653, 720, [3000, 3001]],
  [27671, 2160, [2994, 2995, 2996]],
  [27449, 720, []],
]
const point = cameraAt(foot([113, 48]))
function curtains(ctx, dialogue) {
  const { rows } = ctx
  const game = ctx.r.engine === 'game'
  const first = rows.findIndex((q) => q.id === dialogue.pages[6].frame)
  assert(first > 0)
  const post = rows.slice(first)
  const masked = new Set()
  const cuts = blackoutWindows(post)
  assert.equal(cuts.length, 1)
  const fade = inspectCurtain({
    game,
    rows: post,
    masked,
    cut: cuts[0],
    ip: 27411,
    scenes: scenes.slice(0, 2),
    departing: cameraAt(foot([124, 81])),
    incoming: point,
    outDuration: 1200,
  })
  const battle = rows.filter((q) => q.effects.battle)
  assert(battle.length)
  assert.deepEqual(
    compact(
      rows.filter((q) => q.lit || q.effects.battle),
      (q) => (q.effects.battle ? 'battle' : q.world.scene),
    ),
    ['s181', 'battle', ...scenes],
  )
  assert(battle[0].id > dialogue.pages[5].frame && battle.at(-1).id < post[0].id)
  const start = rows.indexOf(battle.at(-1)) + 1
  const full = rows.findIndex((q, j) => j >= start && q.lit && !q.fading)
  assert(full >= start && full <= first)
  for (const q of rows.slice(start, full)) {
    assert((q.black || (q.lit && q.fading)) && !hasInk(q))
    if (!q.black)
      assert.deepEqual([q.world.scene, q.world.camera], ['s181', cameraAt(foot([128, 82]))])
    if (!q.black && game) assert.equal(q.effects.paletteFade, 'in')
    masked.add(q)
  }
  const ms = rows[full].atMs - rows[start].atMs
  if (full !== start) assert(Math.abs(ms - 600) < 110, 'L27242 return fade')
  // L27675 freezes the complete farewell page while the empty village
  // loads. The first dither must start on that exact image with no new ink.
  const goodbye = rows.findIndex((q) => q.id === dialogue.pages.at(-15).frame)
  const enter = rows.findIndex((q) => q.lit && q.world.scene === 's182')
  assert(goodbye >= 0 && enter > goodbye)
  const outgoing = rows[goodbye]
  const opening = rows[enter]
  assert.equal(outgoing.dialogueWait, 'center')
  assert.equal(opening.effects.dither, 0)
  assert(!hasInk(opening) && opening.pixels === outgoing.pixels)
  let holding = false
  for (const q of rows.slice(goodbye + 1, enter)) {
    assert(!q.black && q.pixels === outgoing.pixels)
    assert.deepEqual(
      [q.world, q.slots, q.marks, q.dialogueWait],
      [outgoing.world, outgoing.slots, outgoing.marks, 'center'],
    )
    if (!q.effects.held) {
      assert(!holding && q.lit && !q.fading)
      continue
    }
    assert(q.fading)
    holding = true
    masked.add(q)
  }
  assert(holding)
  return { fade, masked, returnMs: ms }
}
function layersOf(rows) {
  const layers = []
  for (const q of rows) {
    if (q.effects.dither == null) continue
    if (q.id !== layers.at(-1)?.at(-1)?.id + 1) layers.push([])
    layers.at(-1).push(q)
  }
  assert.equal(layers.length, fades.length)
  return layers
}
function trees(view, villagers, before, after) {
  const prior = view.find((t) => t.row === before)
  const next = view.find((t) => t.row === after)
  assert(prior && next)
  for (const n of villagers) {
    const id = `e${n}`,
      tree = `e${n + 8}`
    const state = (p) => [id, tree].map((key) => p.pass.actors.get(key).visible)
    assert.deepEqual(
      [state(prior), state(next)],
      [
        [true, false],
        [false, true],
      ],
    )
    const a = prior.pass.actors.get(id),
      b = next.pass.actors.get(tree)
    assert.deepEqual(a.position, b.position)
  }
}
// L27449 is owned by the s182 entry reveal. It does not emit the
// standalone presentation-draw events used by the three tree changes.
function arrival({ story, rows }, src, layer) {
  const stage = src.definitions.s182.hooks.onEnter.variants['legacy-001'].flow.stages[0]
  assert.deepEqual(stage.entry.reveal, {
    kind: 'dither',
    ms: 720,
    source: 'previousPresentedFrame',
  })
  const [first] = layer
  const at = rows.indexOf(first)
  const after = rows[at + layer.length]
  assert.equal(after.effects.dither, null)
  assert.equal(after.pixels, after.backdrop)
  const clocks = story.causes.filter(
    (c) => c.phase === 'clock' && c.atMs >= rows[at - 1].atMs && c.atMs <= after.atMs,
  )
  const run = story.causes.find(
    (q) =>
      q.phase === 'run-started' && q.author?.scene === 's182' && q.author.hook === 'legacy-001',
  )
  assert(run && run.atMs <= clocks[0].atMs)
  const [redirect, anu, command] = story.causes.filter(
    (q) => q.runId === run.runId && q.phase === 'command',
  )
  assert.deepEqual(
    [redirect, anu, command].map((q) => q.occurrence.command.command.kind),
    ['selectEntityBehavior', 'setEntityState', 'setPartyFacing'],
  )
  assert(redirect.order < anu.order && anu.order < clocks[0].order)
  assert.equal(command.clock.frameId, clocks.at(-1).clock.frameId)
  assert(command.atMs >= after.atMs)
  assert.equal(clocks.length, layer.length + 1)
  for (const [i, c] of clocks.entries()) {
    assert.equal(c.clock.frameId, clocks[0].clock.frameId + i)
    assert.equal(c.sceneVisit, run.sceneVisit)
    assert.equal(c.scene, 's182')
    assert(c.atMs >= rows[at + i - 1].atMs && c.atMs <= rows[at + i].atMs)
    if (i < layer.length) assert.equal(layer[i], rows[at + i])
  }
  return after
}
function dissolve(ctx, src, view) {
  const { rows } = ctx
  const game = ctx.r.engine === 'game'
  const layers = layersOf(rows)
  const targets = game
    ? layers.map((t) => t.at(-1))
    : [
        ...explicitDissolves(
          ctx,
          layers.slice(0, 3),
          fades.slice(0, 3).map((t) => t[1]),
        ),
        arrival(ctx, src, layers[3]),
      ]
  return layers.map((layer, i) => {
    const [ip, ms, villagers] = fades[i]
    const command = src.commands[ip]
    assert.deepEqual([command.opcode, ...command.operands], [0x73, ms / 720 - 1, 0, 0])
    const first = layer[0],
      index = rows.indexOf(first),
      prior = rows[index - 1]
    const after = targets[i]
    const scene = i === 3 ? 's182' : 's183'
    assert.deepEqual(
      [prior.world.scene, prior.world.camera, prior.pixels],
      ['s183', point, first.pixels],
    )
    assert.equal(after.pixels, first.backdrop)
    const draws = rows.slice(index, rows.indexOf(after) + 1).map((row, j) => {
      const step = row.effects.dither ?? 72
      assert(row.lit && row.painted && !row.fading && !hasInk(row))
      assert.deepEqual([row.world.scene, row.world.camera], [scene, point])
      assert(Math.abs(row.atMs - first.atMs - step * (ms / 72)) < 110, `L${ip} dither duration`)
      if (game) assert.equal(row.effects.caller, ip)
      return { row, step, prior: rows[index + j - 1] }
    })
    if (ms === 2160)
      assert.deepEqual(
        compact(draws, (q) => q.step),
        Array.from({ length: 73 }, (_, j) => j),
      )
    const samples = inspectDitherSamples(prior, draws, palette.colors)
    if (villagers.length) trees(view.rooms[1], villagers, prior, after)
    else {
      assert.equal(sprite(after, 'e2984')?.asset, 5)
      assert.equal(sprite(after, 'party-member-1'), undefined)
      assert.equal(sprite(after)?.asset, 2)
    }
    return { ip, first: first.id, last: after.id, ms: after.atMs - first.atMs, ...samples }
  })
}
export function woodLight(ctx, src, dialogue) {
  const { fade, masked, returnMs } = curtains(ctx, dialogue)
  const game = ctx.r.engine === 'game'
  for (const [i, list] of [ctx.rows, ctx.reloaded].entries()) {
    for (const q of list) {
      const fx = q.effects
      if (i) assert(!hasInk(q) && !fx.battle && fx.dither == null)
      if (fx.battle) continue
      assert(
        (q.lit && !q.fading && !q.backdropBlack) || masked.has(q),
        `unexpected blackout ${q.id}`,
      )
      assert(!q.cinematic && !fx.wave && !fx.shake)
      if (q.black || fx.held) continue
      if (game) assert.deepEqual([fx.paletteNumber, fx.nightPalette], [0, false])
      else assert.deepEqual(fx.tint, [255, 255, 255])
      assert.equal(asset(fx.music), 56)
    }
  }
  return (view) => ({ fade, returnMs, dissolves: dissolve(ctx, src, view) })
}

// A readback canvas can switch to CPU compositing. For an opaque sprite
// at 20% opacity that path uses 52/256, truncating after the addition.
// Rebuild its footprint from opaque body pixels in screen coordinates.
function softwareCover(row) {
  const sources = {}
  const images = new Map()
  const { colors } = palette
  function image(kind, id, index, rect) {
    assert(Number.isInteger(id) && id >= 0)
    const raw = `data/extracted/data/${kind}/${id}.rle`
    if (!images.has(raw)) {
      const port = `projects/pal/assets/migrated/${kind}s/${String(id).padStart(3, '0')}.rle`
      const bytes = readFileSync(new URL(`../../${raw}`, import.meta.url))
      assert(bytes.equals(readFileSync(new URL(`../../${port}`, import.meta.url))))
      sources[raw] = sources[port] = sha256(bytes)
      images.set(raw, parsePalSpriteChunk(gunzipSync(bytes)))
    }
    const frame = images.get(raw)[index]
    assert.deepEqual([frame.width, frame.height], rect.slice(2))
    return frame
  }
  const pixels = new Map()
  for (const tile of row.world.cover) {
    if (!tile.revealedParty) continue
    assert.equal(tile.owners.length, tile.revealedParty)
    const wall = image('tileset', Number(row.world.map.slice(4)), tile.tile, tile.rect)
    for (const { actor, rect } of tile.owners) {
      const pose = sprite(row, actor)
      assert(member(actor) && pose)
      const body = image('sprite', pose.asset, pose.frame, rect)
      for (let i = 0; i < body.opaque.length; i++) {
        if (!body.opaque[i]) continue
        const x = rect[0] + (i % body.width),
          y = rect[1] + Math.floor(i / body.width)
        if (x % 5 !== 2 || y % 5 !== 2 || x >= 320 || y >= 200) continue
        const u = x - tile.rect[0],
          v = y - tile.rect[1]
        if (u < 0 || u >= wall.width || v < 0 || v >= wall.height) continue
        const j = v * wall.width + u
        if (!wall.opaque[j]) continue
        const front = colors[body.pixels[i]]
        const rgb = colors[wall.pixels[j]].map((c, k) => (204 * c + 52 * front[k]) >> 8)
        pixels.set(Math.floor(y / 5) * 64 + Math.floor(x / 5), rgb)
      }
    }
  }
  const slots = new Map()
  for (const [index, [r, g, b]] of pixels) {
    if (row.backdropImage.luma[index] !== Math.round(0.299 * r + 0.587 * g + 0.114 * b)) return null
    const error = colors.map(([x, y, z]) => (x - r) ** 2 + (y - g) ** 2 + (z - b) ** 2)
    slots.set(index, error.indexOf(Math.min(...error)))
  }
  return { slots, sources }
}

// One arithmetic rule must explain every covered sample on BOTH ends.
// The same two palette maps are then used for the entire 72-step sweep.
export function mistCover(before, after) {
  const from = softwareCover(before),
    to = softwareCover(after)
  if (from && to) return { from, to, raster: 'fixed-52/256' }
  return {
    from: partyCoverPalette(before, palette.colors),
    to: partyCoverPalette(after, palette.colors),
    raster: 'rounded-1/5',
  }
}
