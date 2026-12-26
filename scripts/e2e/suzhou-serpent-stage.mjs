import assert from 'node:assert/strict'
import { gardenPatrol } from './suzhou-alarm-garden.mjs'
import { cityCover } from './suzhou-city-cover.mjs'
import { runner } from './suzhou-serpent-patrol.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { verifyStreetReceipts } from './suzhou-street-receipts.mjs'
import { lights } from './suzhou-tournament-lights.mjs'
import {
  inspectLayers,
  inspectPresence,
  leader,
  member,
  renderPasses,
} from './suzhou-world-draws.mjs'

const fixed = {
  e573: [1152, 1248, 0],
  e577: [1216, 1248, 0],
  e578: [1200, 1240, 0],
  e581: [1088, 1264, 3],
  e602: [1072, 696, 0],
  e604: [1120, 688, 0],
  e605: [800, 480, 0],
  e606: [928, 384, 0],
  e607: [816, 472, 0],
  e614: [928, 384, 0],
  e615: [800, 480, 0],
}
const absent = new Set([
  'e572',
  'e574',
  'e576',
  'e590',
  'e591',
  'e592',
  'e593',
  'e594',
  'e595',
  'e601',
  'e603',
])
const runners = new Set(['e575', 'e597', 'e598', 'e599'])
const changing = new Set(['e596', 'e616', 'e617', 'e618', 'e619', 'e633'])
export function serpentCamera(row) {
  const lead = leader(row)
  if (!lead) return false
  const [x, y] = lead.position,
    [a, b] = row.world.camera
  if (row.world.scene === 's037')
    return (
      a === 896 &&
      b === 576 &&
      x >= 928 &&
      x <= 1056 &&
      (1056 - x) % 16 === 0 &&
      2 * (y - 688) === 1056 - x
    )
  return x === a + 160 && y === b + 112
}

export function stage(config, parts, sources) {
  const { game, story, report } = config
  const next = renderPasses(story),
    frames = [],
    visible = {},
    patrol = {}
  const advances = game ? null : verifyStreetReceipts(story)
  let overlays = 0,
    lighting
  for (const rows of parts) {
    const scene = rows[0].world.scene
    const cast = sources.get(scene)
    const cover = cityCover(config.scenes[scene], report.hashes, game)
    const views = rows.map((row) => ({ row, pass: next(row) }))
    for (const view of views) {
      const { row, pass } = view,
        key = `serpent frame ${row.id}`
      assert.equal(new Set(row.cast.map((a) => a.id)).size, row.cast.length, key)
      for (const a of row.cast) {
        if (member(a.id)) continue
        assert.equal(a.asset, cast.get(a.id)?.spriteNum, `${key} ${a.id}`)
        visible[a.id] = (visible[a.id] ?? 0) + 1
      }
      inspectPresence(row, pass, cast, game, (id) => {
        if (absent.has(id)) return false
        if (changing.has(id) || runners.has(id)) return pass.actors.get(id)?.visible
        return true
      })
      inspectLayers(row, cast, game, report.hashes, serpentCamera)
      overlays += cover(row, pass)
      for (const id of cast.keys()) {
        if (!fixed[id]) continue
        const [x, y, d] = fixed[id]
        checkPose(view, game, id, [x, y], d, d * cast.get(id).nSpriteFrames)
      }
    }
    if (scene === 's034')
      lighting = lights(
        story,
        new Map(views.map((v) => [v.row, v.pass])),
        cast,
        config.commands,
        advances,
        true,
      )
    if (scene === 's035')
      Object.assign(patrol, gardenPatrol({ ...config, resumeFish: true }, views, cast))
    for (const id of runners) if (cast.has(id)) patrol[id] = runner(config, views, id, cast.get(id))
    frames.push(views)
  }
  return { frames, visible, overlays, patrol, lighting }
}
