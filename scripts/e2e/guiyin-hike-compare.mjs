import assert from 'node:assert/strict'
import { verifyHikeBattles } from './guiyin-hike-battle.mjs'
import { trailStage } from './guiyin-hike-stage.mjs'
import { hikeSource, readHikeRecording } from './guiyin-hike-walk.mjs'
import { verifyPleaState } from './guiyin-rescue-compare.mjs'
import { verifyPassDeparture } from './mountain-patrol.mjs'
import { compareSuzhouPair } from './suzhou-recording.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

export { hikeSource, readHikeRecording }

export function inspectHikeEvidence(ctx, source) {
  const { r, story, fresh, side, steps } = ctx
  if (r.engine === 'reforge') {
    verifyWorldCadence(story)
    if (fresh) verifyWorldCadence(fresh)
  }
  if (source.spec.fragment === '054') {
    verifyPleaState(JSON.parse(ctx.original), r.engine === 'game')
    verifyPleaState(ctx.save, r.engine === 'game')
  }
  if (['085', '092'].includes(source.spec.fragment))
    verifyPassDeparture(r, story, source.spec.fragment)
  const stage = trailStage(ctx, source)
  const battle = verifyHikeBattles(ctx, source, source.plan)
  const { formation, strides, visible, overlays, fades, cast } = stage
  const { encounters, music, gains, clocks, retirements, receipts } = battle
  assert.equal(stage.fights.length, encounters.length)
  const witnesses = [...stage.witnesses, ...battle.witnesses].sort((a, b) => a.frame - b.frame)
  return {
    shared: { formation, steps: steps.steps, encounters, music, gains },
    side: {
      ...side,
      steps: steps.steps,
      pages: [],
      cast: { visible, overlays, cast, strides, fades },
      battle: { pages: [], receipts, clocks, retirements, ambient: battle.emitted },
      music,
      state: gains,
      witnesses,
    },
  }
}
export async function inspectHike(path, engine, source, findings) {
  return inspectHikeEvidence(await readHikeRecording(path, engine, source, findings), source)
}
export async function compareHike(spec, game, reforge) {
  return compareSuzhouPair(spec.fragment, game, reforge, await hikeSource(spec), inspectHike)
}
