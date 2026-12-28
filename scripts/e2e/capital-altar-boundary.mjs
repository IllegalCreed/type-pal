import assert from 'node:assert/strict'
import { altarExit } from './capital-altar-exit.mjs'
import { mobileBoundary } from './capital-garden-boundary.mjs'
import { altarDeparture } from './capital-ritual-stage.mjs'
import { caveStage } from './suzhou-cave-stage.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { sceneActors } from './suzhou-world-draws.mjs'

// Lin is already walking when the ritual releases control. Keep the
// native exit clock and the altar animation across the two observers.
export function altarBoundary(rows, report, story, source) {
  assert(rows.every((q) => q.world.scene === 's115'))
  const game = report.engine === 'game'
  const actors = sceneActors(source.scenes)
  const active = (id) => (['e2136', 'e2145', 'e2146', 'e2147'].includes(id) ? true : undefined)
  const stage = caveStage({ ...source, game, story, report }, story, [rows], actors, active)
  const [room] = stage.rooms
  if (rows[0].id === 0) {
    const entry = suzhouEntry(story, game)
    altarExit(room, game, story, entry.payload, false, Boolean(entry.previousTrace))
  } else {
    altarDeparture(room, game, story)
    for (const v of room) {
      checkPose(v, game, 'e2136', [1152, 576], 0, 4)
      checkPose(v, game, 'e2145', [1184, 544], 0, 23)
    }
  }
  return mobileBoundary(rows, report, story, { ...stage, sources: actors }, ['e2146', 'e2136'])
}
