import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { require as requireTs } from 'tsx/cjs/api'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { asset, compact } from './story-world-frames.mjs'

const data = 'data/extracted/data/'
const project = 'projects/pal/'
const teamAssets = [5, 0, 6]
const anchors = [
  [180, 180],
  [234, 170],
  [270, 146],
]

// r.hashes records the original declaration. Older captures may only
// carry the migrated index. Always identify such files as offline sources.
function resources(r) {
  const files = {}
  function bytes(path) {
    const raw = readFileSync(resolve(repoRoot, path))
    const pin = sha256(raw)
    const recorded = r.hashes[path]
    if (recorded !== undefined) assert.equal(pin, recorded, path)
    files[path] = { sha256: pin, recorded: recorded !== undefined }
    return raw
  }
  const content = (key) => JSON.parse(bytes(`${project}content/${key}.json`))
  const table = (key) => JSON.parse(bytes(`${data + key}.json`))
  const index = JSON.parse(bytes(`${project}assets/index.json`)).assets
  function canonical(key, ref) {
    const def = index[key]
    assert.deepEqual(def.origin, { kind: 'legacy-migrated', ref })
    const raw = bytes(project + def.path)
    assert.equal(sha256(raw), def.sha256, key)
    assert.equal(raw.byteLength, def.bytes)
    return raw
  }
  const palette = table('palette/0').colors
  assert.deepEqual(
    JSON.parse(canonical('color.project-standard', 'palette/0.json')).colors,
    palette,
  )
  const profiles = content('battle-sprites')
  const { parsePalSpriteChunk } = requireTs(
    resolve(repoRoot, 'packages/shared/src/rle.ts'),
    import.meta.url,
  )
  function sprite(side, id) {
    const ref = `battle-sprite/${side}/${id}.rle`
    const profile = profiles.find(
      (p) => p.id === (side === 'enemy' ? 'enemy-battle-' : 'player-fighter-') + id,
    )
    const original = bytes(data + ref)
    assert(original.equals(canonical(profile.asset, ref)), ref)
    return parsePalSpriteChunk(gunzipSync(original))
  }
  return { files, table, content, palette, sprite }
}

// A matching size alone cannot distinguish ice, wind and thunder.
// Predict the observer's nearest-neighbour 64x40 luma samples from the
// source masks at the actual PAL floor anchor. Later players occlude
// earlier enemies wherever their opaque samples overlap.
function footprint(objects, palette) {
  const output = new Map()
  for (const { frame, x, y, key } of objects) {
    const left = x - Math.floor(frame.width / 2),
      top = y - frame.height
    for (let j = 0; j < 40; j++)
      for (let i = 0; i < 64; i++) {
        const a = 5 * i + 2 - left,
          b = 5 * j + 2 - top
        if (a < 0 || b < 0 || a >= frame.width || b >= frame.height) continue
        const k = b * frame.width + a
        if (!frame.opaque[k]) continue
        const [red, green, blue] = palette[frame.pixels[k]]
        output.set(j * 64 + i, {
          key,
          luma: Math.round(0.299 * red + 0.587 * green + 0.114 * blue),
        })
      }
  }
  return output
}

function checkFrame(row, required, objects) {
  const counts = new Map(objects.map((p) => [p.key, 0]))
  assert(row.effects.battle && !row.black, 'battle reveal missing')
  for (const [i, { key, luma }] of required) {
    assert.equal(row.image.luma[i], luma, `${key} reveal sample ${i} on frame ${row.id}`)
    counts.set(key, counts.get(key) + 1)
  }
  for (const [name, count] of counts) assert(count > 0, `fully obscured ${name}`)
  return Object.fromEntries(counts)
}

function opening(ctx, fight) {
  const { r, recording, rows } = ctx
  const res = resources(r)
  const { table, content } = res
  const raw = table('enemy-objects').find((o) => o.objectIndex === fight.foe)
  const id = raw.enemyId
  const def = content('enemies').find((p) => p.id === `enemy-${fight.foe}`)
  assert.equal(def.battleSprite, `enemy-battle-${id}`)
  const stats = table('enemies')[id]
  assert.equal(stats.yPosOffset, def.yPosOffset)
  const team = table('enemy-teams')[fight.team].enemyObjectIndexes.filter((k) => k !== 65535)
  assert.equal(team[fight.pos], fight.foe)
  assert.equal(team.filter(Boolean).length, 1)
  const pos = table('enemy-pos').layouts[team.length - 1][fight.pos]
  const { events } = recording
  const of = (kind) => events.filter((q) => q.kind === kind)
  const single = (kind) => {
    const q = of(kind)
    assert.equal(q.length, 1, kind)
    return q[0]
  }
  const prepared = single('prepared')
  const band = of('entry-band').find((q) => q.band === 6)
  const complete = single('entry-complete')
  const draws = of('fighter-drawn')
  const playerIds = prepared.boss ? [0, 5, 6] : teamAssets
  const keys = [`enemy-${fight.foe}`, ...playerIds.map((k) => `player-${k}`)]
  const objects = keys.map((key, i) => {
    const side = i ? 'player' : 'enemy',
      slot = i ? i - 1 : fight.pos
    const num = i ? playerIds[slot] : id
    const first = draws.find((q) => q.side === side && q.slot === slot)
    assert(first && !first.fading && first.order < band.order, `${key} first appearance`)
    const [x, y] = i ? anchors[slot] : [pos.x, pos.y + stats.yPosOffset]
    const expected = i && prepared.boss && num === 5 ? 1 : 0
    const frame = res.sprite(side, num)[expected]
    assert.deepEqual(
      [first.frame, first.x, first.y, first.size],
      [expected, x, y, [frame.width, frame.height]],
      key,
    )
    if (i) assert.equal(asset(first.asset), num, key)
    return { frame, x, y, key }
  })
  const prior = of('entry-band').find((q) => q.band === 5)
  const row = rows
    .filter((q) => q.atMs > prior.atMs && q.atMs < complete.atMs && q.effects.battle)
    .sort((a, b) => Math.abs(a.atMs - band.atMs) - Math.abs(b.atMs - band.atMs))[0]
  assert(row && Math.abs(row.atMs - band.atMs) < 20, 'unbound complete fighter reveal')
  const pattern = footprint(objects, res.palette)
  return { row, objects, pattern, res }
}

function retirement(ctx, fight, objects) {
  const of = (kind) => ctx.recording.events.filter((q) => q.kind === kind)
  const applied = of('cave-victory-applied')[0]
  const summary = of('victory-summary-drawn')[0]
  const cast = of('fighter-drawn')
  const fading = []
  for (const q of cast) {
    const enemy = q.side === 'enemy'
    const p = objects[enemy ? 0 : 1 + q.slot]
    if (enemy) assert.equal(q.slot, fight.pos)
    else {
      assert.equal(q.side, 'player')
      assert.equal(asset(q.asset), teamAssets[q.slot])
      assert(!q.fading)
    }
    assert.deepEqual(
      [q.x, q.y, q.frame, q.size],
      [p.x, p.y, 0, [p.frame.width, p.frame.height]],
      p.key,
    )
    if (q.fading) {
      assert(applied.order < q.order && q.order < summary.order, `${p.key} disappearance`)
      fading.push(q)
    }
  }
  assert.deepEqual(compact(cast.filter((q) => q.side === 'enemy').map((q) => q.fading)), [
    false,
    true,
  ])
  if (ctx.r.engine === 'game') assert.equal(fading.length, 1)
  else {
    const alpha = fading.map((q) => q.alpha ?? 1)
    assert(
      alpha[0] === 1 && alpha.at(-1) < 0.05 && alpha.every((q, i) => !i || q < alpha[i - 1]),
      'enemy opacity',
    )
    assert(Math.abs(fading.at(-1).atMs - fading[0].atMs - 1152) < 65, 'enemy fade duration')
  }
  return [fading.length, fading[0].order, fading.at(-1).order]
}

export function inspectFighters(ctx, fight) {
  const { row, objects, pattern, res } = opening(ctx, fight)
  const samples = checkFrame(row, pattern, objects)
  const exit = fight.foe === 519 ? undefined : retirement(ctx, fight, objects)
  return { frame: row.id, samples, exit, resources: res.files }
}
