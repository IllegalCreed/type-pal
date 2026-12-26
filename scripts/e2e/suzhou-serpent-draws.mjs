import assert from 'node:assert/strict'
import { cityCover } from './suzhou-city-cover.mjs'
import { cityRestore } from './suzhou-city-motion.mjs'
import { restoredStride } from './suzhou-party-clock.mjs'
import { serpentAudio } from './suzhou-serpent-audio.mjs'
import { lamp, serpentCuts } from './suzhou-serpent-lights.mjs'
import { serpentParty } from './suzhou-serpent-party.mjs'
import { brokenRoom } from './suzhou-serpent-room.mjs'
import { stage } from './suzhou-serpent-stage.mjs'
import {
  escort,
  inspectLayers,
  inspectPresence,
  leader,
  renderPasses,
  sceneActors,
} from './suzhou-world-draws.mjs'

export { serpentCamera } from './suzhou-serpent-stage.mjs'

function readback(config, rows, sources) {
  const { fresh, game, report } = config
  const first = report.markers.freshStep.frameId
  assert(rows[first]?.id === first, 'truncated partner readback')
  const restored = cityRestore(config, sources, new Set(['e633']))
  const step = report.route.legs.find((l) => l.context === 'terminal-restore').replay.steps[0]
  const movement = fresh.events.find((e) => e.order === step.order)
  const { lift, turns } = restoredStride(fresh, game, movement)
  const idle = [...turns].find((t) => t > movement.tick)
  const next = renderPasses(fresh)
  const cover = cityCover(config.scenes.s039, report.hashes, game)
  let lifted = false
  for (const [i, row] of rows.entries()) {
    const pass = next(row),
      key = `restored partners ${row.id}`
    assert(row.id === i && row.lit && !row.fading && !row.slots.length && !row.marks.length, key)
    assert.deepEqual(
      [row.world.scene, row.world.ambience, row.cast.length],
      ['s039', 'night', 2],
      key,
    )
    inspectPresence(row, pass, sources.get('s039'), game, () => false)
    inspectLayers(row, sources.get('s039'), game, report.hashes)
    cover(row, pass)
    const walk = pass.tick >= movement.tick
    const foot = walk && (idle == null || pass.tick < idle) ? lift : 0
    lifted ||= foot !== 0
    const lead = leader(row),
      follower = row.cast.find((a) => a.id === escort)
    assert.deepEqual(
      [lead.asset, lead.position, lead.facing, lead.frame],
      walk ? [7, [752, 904], 'left', 3 + foot] : [7, [768, 912], 'up', 6],
      key,
    )
    assert.deepEqual(
      [follower?.asset, follower?.position, follower?.facing, follower?.frame],
      [2, [736, 928], 'up', 6 + foot],
      key,
    )
  }
  assert(lifted && idle !== undefined, 'missing readback landing or stationary pose')
  assert.equal(fresh.final.actors.party.walking, false)
  assert.equal(leader(rows[first]).frame, 3)
  return restored
}

export function auditSerpentDraws(ctx, source) {
  const { r: report, rows, story, fresh, recording } = ctx
  const game = report.engine === 'game'
  const { start, end } = report.markers
  assert(rows[0].id === start.frameId && rows.at(-1).id === end.frameId, 'truncated serpent frames')
  assert(
    rows.every((r, i) => r.id === start.frameId + i),
    'missing serpent frame',
  )
  const config = { ...source, game, story, fresh, report }
  const sources = sceneActors(source.scenes)
  const { parts, fades } = serpentCuts(rows, game)
  const { frames, ...cast } = stage(config, parts, sources)
  const { motion, gait, witnesses } = serpentParty(config, frames)
  const room = brokenRoom(config, frames[3])
  const lighting = lamp(config, frames[3])
  const { music, silence, birdsong } = serpentAudio(config, rows, recording.events, parts)
  const restored =
    report.mode === 'continuous' ? undefined : readback(config, ctx.reloaded, sources)
  return {
    shared: { motion, ...(restored && { restored }), music },
    ...cast,
    gait,
    fades,
    roomLamp: lighting,
    music,
    silence,
    birdsong,
    witnesses: [
      ...witnesses,
      ...room.witnesses,
      ...fades.map((f, i) => ({ id: `serpent-reveal-${i + 1}`, frame: f.firstLight })),
      { id: 'hillside-partners-control', frame: end.frameId },
    ],
  }
}
