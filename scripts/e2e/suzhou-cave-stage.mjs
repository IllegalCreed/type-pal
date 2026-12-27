import assert from 'node:assert/strict'
import { checkPresentationEffects } from './presentation-contract.mjs'
import { cameraAt, hasInk } from './story-world-frames.mjs'
import { cityCover } from './suzhou-city-cover.mjs'
import { destination } from './suzhou-city-paths.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import {
  blackoutWindows,
  directions,
  inspectLayers,
  inspectPresence,
  leader,
  member,
  renderPasses,
} from './suzhou-world-draws.mjs'

export const nightField = (scene) =>
  ![
    's043',
    's049',
    's052',
    's053',
    's054',
    's056',
    's057',
    's058',
    's059',
    's060',
    's061',
    's063',
    's064',
    's065',
    's066',
    's055',
    's067',
    's068',
    's069',
    's070',
    's073',
    's074',
    's076',
    's077',
    's078',
    's080',
    's083',
    's092',
    's101',
    's102',
    's104',
    's105',
    's106',
  ].includes(scene)

// Reforge retires an explicit dissolve immediately after putting step 72
// on the canvas, before the presentation recorder reads the active effect.
// Bind every draw, including that untagged target, to its own submission.
export function explicitDissolves({ story, rows }, layers, duration) {
  const proof = checkPresentationEffects(story)
  assert.equal(proof.status, 'proved')
  const draws = story.causes.filter(
    (c) => c.phase === 'presentation-draw' && c.presentation.step != null,
  )
  const groups = Array.from(Map.groupBy(draws, (c) => c.effectId).values())
  assert.equal(groups.length, layers.length)
  const indexed = new Map(rows.map((r) => [r.id, r]))
  return groups.map((group, i) => {
    const layer = layers[i]
    assert.equal(group.length, layer.length + 1)
    const first = layer[0]
    for (const [n, d] of group.entries()) {
      const id = first.id + n
      const row = indexed.get(id)
      assert.equal(d.clock.frameId, group[0].clock.frameId + n)
      assert.equal(d.scene, first.world.scene)
      assert.equal(d.presentation.ms, duration)
      assert(d.atMs >= indexed.get(id - 1).atMs && d.atMs <= row.atMs, `dither draw ${id}`)
      assert(row.painted && row.lit && !row.fading && !hasInk(row))
      if (n < layer.length) {
        assert.equal(row, layer[n])
        assert.equal(row.effects.dither, d.presentation.step)
      } else {
        assert.equal(d.presentation.step, 72)
        assert.equal(row.effects.dither, null)
        assert.equal(row.world.scene, first.world.scene)
        assert.deepEqual(row.world.camera, first.world.camera)
        assert.equal(row.pixels, layer.at(-1).backdrop, 'dissolve did not reach target')
        assert.equal(row.pixels, row.backdrop)
      }
    }
    return indexed.get(first.id + layer.length)
  })
}

export function exposure(row, game) {
  const fx = row.effects,
    key = `lighting at frame ${row.id}`
  assert(!fx.battle && !row.cinematic && !fx.dither && !fx.shake, key)
  if (row.world?.scene === 's059') {
    assert.equal(fx.wave, 2, key)
    assert.equal(fx.fieldMotion?.shift, 0, key)
    if (row.painted) assert.equal(fx.fieldMotion?.wave?.[0], 2, key)
  } else assert(!fx.wave, key)
  if (row.black) return
  const dark = nightField(row.world.scene)
  if (game) assert.deepEqual([fx.paletteNumber, fx.nightPalette], [0, dark], key)
  else assert.deepEqual(fx.tint, dark ? [117, 229, 255] : [255, 255, 255], key)
}

// A late onEnter can leave the day/night change until after the reveal.
// Inspect the submitted tint from first light, including the repeated yard.
export function caveTransfers(
  { commands, game, firstFullInk, firstFullStep, faceAfterLanding, entryLanding, heldPages },
  rows,
  visits,
  ports,
) {
  const op = script(commands)
  const cuts = blackoutWindows(rows)
  assert.equal(cuts.length, visits.length - 1, 'cave route blackouts')
  assert.equal(cuts.length, ports.length, 'cave route ports')
  const masked = new Set()
  const fades = cuts.map(({ from, firstBlack, end, to }, i) => {
    const [ip, point] = ports[i]
    // Some transfers deliberately leave 0x46 to the destination entry.
    // The caller proves which onEnter variant was selected.
    const entry = entryLanding?.get(ip)
    const incoming = cameraAt(destination(op(entry ?? ip, 0x46)))
    // A Game onEnter can perform a blocking nudge on the very first
    // update after the fade. All earlier revealed pixels still owe 0x46.
    const step = game && firstFullStep?.get(ip)
    let fullCamera = incoming
    if (step) {
      const [dx, dy] = op(step, 0x6e).map((word) => (word << 16) >> 16)
      fullCamera = [incoming[0] + dx, incoming[1] + dy]
    }
    const departing = cameraAt(point)
    const before = rows[from - 1],
      after = rows[end + 1],
      full = rows[to + 1]
    const key = `cave transfer L_${ip}`
    assert(before.lit && after.lit && full.lit && from < firstBlack && end < to, key)
    assert.equal(commands[ip - 1].sceneId, Number(visits[i + 1].slice(1)) + 1, key)
    const facing = faceAfterLanding?.get(ip)
    if (entry !== undefined) op(ip, 0x50)
    else if (facing !== undefined) {
      assert.deepEqual(op(ip + 1, 0x15), [facing, 0, 0])
      op(ip + 2, 0x50)
      assert.equal(leader(after).facing, directions[facing], key)
    } else op(ip + 1, 0x50)
    const outMs = rows[firstBlack].atMs - rows[from].atMs
    const ramp = after.effects.paletteFade - rows[to].effects.paletteFade
    const inMs = game ? rows[to].atMs - rows[end].atMs : (rows[to].atMs - after.atMs) / ramp
    if (!game) assert(after.effects.paletteFade >= 0.8 && ramp > 0.75, key)
    assert(Math.abs(outMs - 600) < 100 && Math.abs(inMs - 600) < 110, `${key} duration`)
    const hold = heldPages?.has(ip)
    if (hold) assert(before.dialogueWait && hasInk(before), key)
    let origin = from
    for (let j = from - 1; j <= to + 1; j++) {
      const row = rows[j],
        leaving = j < firstBlack
      if (j >= from && j <= to) masked.add(row)
      if (row.black) continue
      assert(row.lit || (row.effects.held && leaving), key)
      if (hold && leaving && row !== before) {
        assert(row.effects.held, key)
        assert.equal(row.dialogueWait, before.dialogueWait, key)
      }
      assert.deepEqual(
        [row.world.scene, row.world.camera, row.slots, row.marks],
        [
          visits[i + Number(!leaving)],
          leaving ? departing : row === full ? fullCamera : incoming,
          ...(hold && leaving
            ? [before.slots, before.marks]
            : row === full && firstFullInk
              ? firstFullInk(ip)
              : [[], []]),
        ],
        `${key} at ${row.id}`,
      )
      if (row.effects.held) assert.deepEqual(row.cast, before.cast, `${key} held actors`)
      if (!masked.has(row)) continue
      if (game) assert.equal(row.effects.paletteFade, leaving ? 'out' : 'in', key)
      else {
        const last = rows[j - 1].effects.paletteFade
        // Resource IO may hold the exact departing pixels before the first
        // fade tick. Check both elapsed times, and never skip a moving tick.
        if (leaving && row.effects.paletteFade === 0) {
          assert(row.effects.held && last === 0 && row.pixels === before.pixels, `${key} preload`)
          assert(row.atMs - rows[from].atMs < 100, `${key} preload delay`)
          origin = j
          continue
        }
        assert(
          leaving ? row.effects.paletteFade > last : row.effects.paletteFade < last,
          `${key} fade direction at ${row.id} (${last} → ${row.effects.paletteFade})`,
        )
      }
    }
    assert(Math.abs(rows[firstBlack].atMs - rows[origin].atMs - 600) < 100, `${key} moving fade`)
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
    const frames = config.submissions
    return rows.map((row, index) => {
      // Every reveal, including the return from combat on the same map,
      // may have real world draws below black. They already arm D27.
      if (!game && frames && (!index || row.id > rows[index - 1].id + 1)) {
        const first = row.id - frames[0].id
        assert.equal(frames[first], row)
        let start = first
        while (start > 0) {
          const prior = frames[start - 1]
          if (
            !prior.black ||
            prior.world?.scene !== scene ||
            (config.beforeReveal?.(prior, row) ?? false) ||
            prior.effects.held ||
            prior.effects.battle
          )
            break
          start--
        }
        const formation = (q) => q.cast.filter((a) => member(a.id)).map((a) => [a.id, a.position])
        for (const hidden of frames.slice(start, first)) {
          assert.deepEqual(hidden.world.camera, row.world.camera)
          assert.deepEqual(formation(hidden), formation(row))
          const pass = next(hidden)
          const layer = config.partyLayer?.(hidden) ?? 0
          inspectLayers(hidden, cast, game, report.hashes, config.cameraOk, layer, pass)
          overlays += cover(hidden, pass, undefined, layer)
        }
      }
      const pass = next(row)
      const key = `cast at frame ${row.id}`
      assert.equal(new Set(row.cast.map((a) => a.id)).size, row.cast.length, key)
      for (const a of row.cast) {
        if (member(a.id)) continue
        assert.equal(a.asset, cast.get(a.id)?.spriteNum, `${key} ${a.id}`)
        visible[a.id] = (visible[a.id] ?? 0) + 1
      }
      inspectPresence(row, pass, cast, game, (id) => active(id, row, pass))
      const layer = config.partyLayer?.(row) ?? 0
      inspectLayers(row, cast, game, report.hashes, config.cameraOk, layer, pass)
      overlays += cover(
        row,
        pass,
        index === 0 ? config.restoredReveal?.(trace, pass) : undefined,
        layer,
      )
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
