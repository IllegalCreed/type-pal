import assert from 'node:assert/strict'
import { checkPresentationEffects } from './presentation-contract.mjs'
import { cameraAt, hasInk } from './story-world-frames.mjs'
import { cityCover } from './suzhou-city-cover.mjs'
import { destination } from './suzhou-city-paths.mjs'
import { inspectCurtain } from './suzhou-curtain.mjs'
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
    's108',
    's117',
    's139',
    's147',
    's148',
    's154',
    's156',
    's161',
    's162',
    's163',
    's165',
    's166',
    's167',
    's168',
    's192',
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
  if (Array.isArray(duration)) assert.equal(duration.length, layers.length)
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
      assert.equal(d.presentation.ms, Array.isArray(duration) ? duration[i] : duration)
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

export function returnLighting(scene, route) {
  if (!route) return nightField(scene)
  const expected = route.get(scene)
  assert(['day', 'night'].includes(expected), `unregistered return lighting for ${scene}`)
  return expected === 'night'
}

// L28863 applies the same two-level wave as the blood pool to both
// floors of the Fire Qilin Cave, even on a return through the teleporter.
export function waveField(scene) {
  return ['s059', 's201', 's212'].includes(scene)
}

export function exposure(row, game, route) {
  const fx = row.effects,
    key = `lighting at frame ${row.id}`
  assert(!fx.battle && !row.cinematic && !fx.dither && !fx.shake, key)
  if (waveField(row.world?.scene)) {
    assert.equal(fx.wave, 2, key)
    assert.equal(fx.fieldMotion?.shift, 0, key)
    if (row.painted) assert.equal(fx.fieldMotion?.wave?.[0], 2, key)
  } else assert(!fx.wave, key)
  if (row.black) return
  const dark = returnLighting(row.world.scene, route)
  if (game) assert.deepEqual([fx.paletteNumber, fx.nightPalette], [0, dark], key)
  else assert.deepEqual(fx.tint, dark ? [117, 229, 255] : [255, 255, 255], key)
}

// A late onEnter can leave the day/night change until after the reveal.
// Inspect the submitted tint from first light, including the repeated yard.
export function caveTransfers(
  {
    commands,
    game,
    firstFullInk,
    firstFullStep,
    faceAfterLanding,
    entryLanding,
    heldPages,
    entryCameras,
  },
  rows,
  visits,
  ports,
) {
  const op = script(commands)
  const cuts = blackoutWindows(rows)
  assert.equal(cuts.length, visits.length - 1, 'cave route blackouts')
  assert.equal(cuts.length, ports.length, 'cave route ports')
  const masked = new Set()
  const fades = cuts.map(({ end }, i) => {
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
    const after = rows[end + 1]
    const key = `cave transfer L_${ip}`
    assert.equal(commands[ip - 1].sceneId, Number(visits[i + 1].slice(1)) + 1, key)
    const facing = faceAfterLanding?.get(ip)
    if (entry !== undefined) op(ip, 0x50)
    else if (facing !== undefined) {
      assert.deepEqual(op(ip + 1, 0x15), [facing, 0, 0])
      op(ip + 2, 0x50)
      assert.equal(leader(after).facing, directions[facing], key)
    } else op(ip + 1, 0x50)
    return inspectCurtain({
      game,
      rows,
      masked,
      cut: cuts[i],
      ip,
      scenes: visits.slice(i, i + 2),
      departing,
      incoming,
      fullCamera,
      moving: entryCameras?.get(ip),
      hold: heldPages?.has(ip),
      firstFullInk,
    })
  })
  return { masked, fades }
}

export function caveStage(config, trace, parts, sources, active) {
  const { game, scenes, report } = config
  const next = renderPasses(trace),
    visible = {}
  let overlays = 0
  const rooms = parts.map((rows) => {
    const scene = rows[0].world.scene
    // Layer changes affect both sort depth and occluding tiles. A local
    // copy keeps later visits, fresh loads and the source document apart.
    const doc = config.layerChanges?.size ? structuredClone(scenes[scene]) : scenes[scene]
    const cast =
      doc === scenes[scene]
        ? sources.get(scene)
        : new Map(doc.eventObjects.filter((e) => e.spriteNum).map((e) => [`e${e.id}`, e]))
    const cover = cityCover(doc, report.hashes, game)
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
      for (const [id, layer] of config.layerChanges?.get(row) ?? []) {
        assert(Number.isInteger(layer) && cast.has(id))
        cast.get(id).sLayer = layer
      }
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
