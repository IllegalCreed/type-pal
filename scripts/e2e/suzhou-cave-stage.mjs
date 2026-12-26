import assert from 'node:assert/strict'
import { cameraAt } from './story-world-frames.mjs'
import { cityCover } from './suzhou-city-cover.mjs'
import { destination } from './suzhou-city-paths.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import {
  blackoutWindows,
  inspectLayers,
  inspectPresence,
  leader,
  member,
  renderPasses,
} from './suzhou-world-draws.mjs'

export const nightField = (scene) =>
  !['s043', 's049', 's052', 's053', 's054', 's056'].includes(scene)

export function exposure(row, game) {
  const fx = row.effects,
    key = `lighting at frame ${row.id}`
  assert(!fx.battle && !row.cinematic && !fx.dither && !fx.shake && !fx.wave, key)
  if (row.black) return
  const dark = nightField(row.world.scene)
  if (game) assert.deepEqual([fx.paletteNumber, fx.nightPalette], [0, dark], key)
  else assert.deepEqual(fx.tint, dark ? [117, 229, 255] : [255, 255, 255], key)
}

// A late onEnter can leave the day/night change until after the reveal.
// Inspect the submitted tint from first light, including the repeated yard.
export function caveTransfers({ commands, game }, rows, visits, ports) {
  const op = script(commands)
  const cuts = blackoutWindows(rows)
  assert.equal(cuts.length, visits.length - 1, 'cave route blackouts')
  assert.equal(cuts.length, ports.length, 'cave route ports')
  const masked = new Set()
  const fades = cuts.map(({ from, firstBlack, end, to }, i) => {
    const [ip, point] = ports[i]
    const incoming = cameraAt(destination(op(ip, 0x46)))
    const departing = cameraAt(point)
    const before = rows[from - 1],
      after = rows[end + 1],
      full = rows[to + 1]
    const key = `cave transfer L_${ip}`
    assert(before.lit && after.lit && full.lit && from < firstBlack && end < to, key)
    assert.equal(commands[ip - 1].sceneId, Number(visits[i + 1].slice(1)) + 1, key)
    op(ip + 1, 0x50)
    const outMs = rows[firstBlack].atMs - rows[from].atMs
    const ramp = after.effects.paletteFade - rows[to].effects.paletteFade
    const inMs = game ? rows[to].atMs - rows[end].atMs : (rows[to].atMs - after.atMs) / ramp
    if (!game) assert(after.effects.paletteFade >= 0.8 && ramp > 0.75, key)
    assert(Math.abs(outMs - 600) < 100 && Math.abs(inMs - 600) < 110, `${key} duration`)
    for (let j = from - 1; j <= to + 1; j++) {
      const row = rows[j],
        leaving = j < firstBlack
      if (j >= from && j <= to) masked.add(row)
      if (row.black) continue
      assert(row.lit || (row.effects.held && leaving), key)
      assert.deepEqual(
        [row.world.scene, row.world.camera, row.slots, row.marks],
        [visits[i + Number(!leaving)], leaving ? departing : incoming, [], []],
        `${key} at ${row.id}`,
      )
      if (row.effects.held) assert.deepEqual(row.cast, before.cast, `${key} held actors`)
      if (!masked.has(row)) continue
      if (game) assert.equal(row.effects.paletteFade, leaving ? 'out' : 'in', key)
      else {
        const last = rows[j - 1].effects.paletteFade
        // The first held copy can be submitted at progress zero.
        const origin = j === from && row.effects.held && row.effects.paletteFade === 0 && last === 0
        assert(
          leaving ? origin || row.effects.paletteFade > last : row.effects.paletteFade < last,
          `${key} fade direction`,
        )
      }
    }
    return {
      from: rows[from].id,
      firstBlack: rows[firstBlack].id,
      firstLight: after.id,
      end: rows[to].id,
      outMs,
      inMs,
    }
  })
  return { masked, fades }
}

export function caveStage(config, trace, parts, sources, active) {
  const { game, scenes, report } = config
  const next = renderPasses(trace),
    visible = {}
  let overlays = 0
  const rooms = parts.map((rows) => {
    const scene = rows[0].world.scene,
      cast = sources.get(scene)
    const cover = cityCover(scenes[scene], report.hashes, game)
    return rows.map((row) => {
      const pass = next(row)
      const key = `cast at frame ${row.id}`
      assert.equal(new Set(row.cast.map((a) => a.id)).size, row.cast.length, key)
      for (const a of row.cast) {
        if (member(a.id)) continue
        assert.equal(a.asset, cast.get(a.id)?.spriteNum, `${key} ${a.id}`)
        visible[a.id] = (visible[a.id] ?? 0) + 1
      }
      inspectPresence(row, pass, cast, game, (id) => active(id, row, pass))
      inspectLayers(row, cast, game)
      overlays += cover(row, pass)
      return { row, pass }
    })
  })
  return { rooms, visible, overlays }
}

export function witness(row, marker, id) {
  const actor = leader(row)
  assert.deepEqual(
    [row.id, row.atMs, actor.position, actor.facing, row.slots, row.marks],
    [marker.frameId, marker.atMs, marker.position, marker.facing, [], []],
    id,
  )
  return { id, frame: row.id }
}
