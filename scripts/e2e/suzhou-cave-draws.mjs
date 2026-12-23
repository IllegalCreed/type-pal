import assert from 'node:assert/strict'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { asset } from './story-world-frames.mjs'
import { caveEntities } from './suzhou-cave-entities.mjs'
import { caveHunters } from './suzhou-cave-hunt.mjs'
import { caveBeats, caveFormation } from './suzhou-cave-party.mjs'
import { caveBattles, caveMusic } from './suzhou-cave-returns.mjs'
import { CAVE_ROUTE } from './suzhou-cave-route.mjs'
import { caveStage, caveTransfers, exposure, witness } from './suzhou-cave-stage.mjs'
import { sceneActors, windows } from './suzhou-world-draws.mjs'

const visits = CAVE_ROUTE.map((leg) => leg.scene)
function exits(scenes) {
  return CAVE_ROUTE.slice(0, -1).map((leg) => {
    const exit = scenes[leg.scene].eventObjects.find((a) => leg.id === `to-e${a.id}`)
    const ip = Number(exit.triggerLabel.slice(2))
    const point = fixedRoutePlan('game', leg).steps.at(-1).to
    const distance = Math.abs(point[0] - exit.x) + 2 * Math.abs(point[1] - exit.y)
    assert(distance < (exit.triggerMode - 4) * 32 + 16, leg.id)
    return [ip + 1, point]
  })
}

function scenery(config, sources, parts, active) {
  const { rooms, visible, overlays } = caveStage(config, config.trace, parts, sources, active)
  const animated = caveEntities(config, rooms, sources, active)
  const pursuit = caveHunters(config, rooms, sources, active)
  return { rooms, visible, overlays, animated, pursuit }
}

export function auditCaveDraws(ctx, source) {
  const { r: report, story, rows, fresh, reloaded, recording } = ctx
  const game = report.engine === 'game'
  const { start, end, freshStep } = report.markers
  const config = { ...source, report, game, story, fresh, trace: story }
  assert(
    rows.at(-1).id === end.frameId && rows.every((row, i) => row.id === start.frameId + i),
    'missing cave frames',
  )
  const sources = sceneActors(source.scenes)
  const { fights, hidden, active } = caveBattles(config, rows, recording.events, sources)
  const field = rows.filter((row) => row.lit || !hidden.has(row))
  const parts = windows(
    field,
    visits.map((scene) => [scene, 'night']),
  )
  const ports = exits(source.scenes)
  const { masked, fades } = caveTransfers(config, field, visits, ports)
  for (const row of field) {
    exposure(row, game)
    assert(!row.slots.length && !row.marks.length, `unexpected cave dialogue ${row.id}`)
    if (!masked.has(row) && !hidden.has(row))
      assert(row.lit && !row.fading && !row.backdropBlack, `unexpected darkness ${row.id}`)
  }
  const music = caveMusic(config, recording.events, rows, fights)
  const beats = caveBeats(story, game, fights)
  const { rooms, ...stage } = scenery({ ...config, fights, beats }, sources, parts, active)
  let readbackStage, readbackBeats
  if (fresh) {
    assert(reloaded[freshStep.frameId]?.id === freshStep.frameId, 'missing readback limit')
    for (const [i, row] of reloaded.entries()) {
      assert(
        row.id === i && row.lit && !row.fading && !row.backdropBlack,
        `wrong cave readback ${i}`,
      )
      exposure(row, game)
      assert.equal(asset(row.effects.music), music[0], 'music after cave restore')
    }
    const again = windows(reloaded, [['s041', 'night']])
    const alive = (id) => !fights.some((f) => f.id === id)
    readbackBeats = caveBeats(fresh, game, [])
    readbackStage = scenery(
      { ...config, trace: fresh, fights: [], beats: readbackBeats },
      sources,
      again,
      alive,
    )
  }
  const { rooms: rest, ...readback } = readbackStage ?? {}
  const { motion, restored, gait } = caveFormation(
    { ...config, beats, readbackBeats },
    rooms,
    rest?.[0],
    fights,
    ports,
  )
  const returns = fights.map(
    ({ id, before, entry, closing, fade, firstLight, end, outMs, inMs }) => ({
      id,
      before,
      entry,
      closing,
      fade,
      firstLight,
      end,
      outMs,
      inMs,
    }),
  )
  return {
    shared: { motion, restored },
    cast: { fades, ...stage, gait, returns, ...(fresh && { restored: readback }) },
    gestures: [
      witness(rows[0], start, 'cave-entrance-control'),
      ...fades.map((f, i) => ({ id: `cave-reveal-${i + 1}`, frame: f.firstLight })),
      ...fights.flatMap((f) => [
        { id: `cave-contact-${f.id}`, frame: f.before },
        { id: `cave-return-${f.id}`, frame: f.firstLight },
      ]),
      witness(rows.at(-1), end, 'serpent-approach-control'),
    ].toSorted((a, b) => a.frame - b.frame),
    music,
  }
}
