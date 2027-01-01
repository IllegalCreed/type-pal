import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { parsePalSpriteChunk } from '../../packages/shared/src/rle.ts'
import { sha256 } from './browser-journey.mjs'
import { sprite } from './story-world-frames.mjs'
import { member } from './suzhou-world-draws.mjs'

function resources(sources) {
  const cache = new Map()
  return (type, id) => {
    assert(Number.isInteger(id) && id >= 0)
    const original = `data/extracted/data/${type}/${id}.rle`
    if (!cache.has(original)) {
      const migrated = `projects/pal/assets/migrated/${type}s/${String(id).padStart(3, '0')}.rle`
      const bytes = readFileSync(new URL(`../../${original}`, import.meta.url))
      assert(bytes.equals(readFileSync(new URL(`../../${migrated}`, import.meta.url))), migrated)
      sources[original] = sources[migrated] = sha256(bytes)
      cache.set(original, parsePalSpriteChunk(gunzipSync(bytes)))
    }
    return cache.get(original)
  }
}

function at(frame, [left, top, w, h], x, y) {
  assert(frame && frame.width === w && frame.height === h)
  const i = x - left,
    j = y - top
  if (i < 0 || j < 0 || i >= w || j >= h) return
  const p = i + j * w
  if (frame.opaque[p]) return frame.pixels[p]
}

// The terminal RGBA frame keeps D27's local reveal. Only the intermediate
// sweeps quantize this colour. Resolve ties to the first PAL slot.
function nearest(colors, rgb) {
  let best,
    min = Infinity
  for (const [i, color] of colors.entries()) {
    const d = rgb.reduce((sum, c, k) => sum + (c - color[k]) ** 2, 0)
    if (d < min) {
      best = i
      min = d
    }
  }
  return best
}

// cityCover separately proves the tiles, owner depths and draw rectangles.
// Resolve only actual opaque intersections on the recorder's sample grid.
export function partyCoverPalette(row, colors) {
  const slots = new Map(),
    sources = {}
  const load = resources(sources)
  const { map, cover } = row.world
  const mapId = Number(map.slice('map-'.length))
  for (const tile of cover) {
    if (!tile.revealedParty) continue
    assert.equal(tile.owners.length, tile.revealedParty)
    const image = load('tileset', mapId)[tile.tile]
    for (const { actor, rect } of tile.owners) {
      const pose = sprite(row, actor)
      assert(member(actor) && pose)
      const body = load('sprite', pose.asset)[pose.frame]
      for (let i = 0; i < 2560; i++) {
        const x = (i % 64) * 5 + 2,
          y = Math.floor(i / 64) * 5 + 2
        const wall = at(image, tile.rect, x, y)
        if (wall === undefined) continue
        const front = at(body, rect, x, y)
        if (front === undefined) continue
        const rgb = colors[wall].map((c, j) => Math.round((4 * c + colors[front][j]) / 5))
        slots.set(i, rgb)
      }
    }
  }
  for (const [i, [r, g, b]] of slots) {
    assert.equal(
      row.backdropImage.luma[i],
      Math.round(0.299 * r + 0.587 * g + 0.114 * b),
      `D27 target at sample ${i}`,
    )
    slots.set(i, nearest(colors, [r, g, b]))
  }
  return { slots, sources }
}
