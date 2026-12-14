import assert from 'node:assert/strict'
import {
  assertBoatLeaderApproach,
  assertBoatLeaderDeparture,
  assertBoatMotion,
  assertBoatVillageDeparture,
} from './boat-contract.mjs'
import { boatMotionEvidence } from './boat-motion-evidence.mjs'
import { assertErrandCollector } from './errand-contract.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import { kitchenGrid } from './kitchen-contract.mjs'
import { npcStoryBoundary } from './npc-story-scope.mjs'

// Only the rigid-offset check uses grid units. Persist the original committed poses
// so the independent reader can derive the result again from the native draws.
function gameGridPose(sample) {
  return {
    ...sample,
    position: kitchenGrid(sample.position, 'game'),
    e116: kitchenGrid(sample.e116, 'game'),
    e117: kitchenGrid(sample.e117, 'game'),
  }
}

/** Close the original story cut before the drivers open menus or restore a checkpoint. */
export async function recordBoatArrival(out, { engine, route }, trace, states) {
  assertErrandCollector(trace, '006')
  const leaderApproach = assertBoatLeaderApproach(trace, { route })
  const leaderDeparture = assertBoatLeaderDeparture(trace, { route })
  const villageDeparture = assertBoatVillageDeparture(trace, { route })
  const boarding = route.legs.find((leg) => leg.phase === 'island-arrival')
  assert(boarding, '006 island-arrival route receipt missing')
  const end = npcStoryBoundary(trace)
  const motion = boatMotionEvidence(trace, boarding.startOrder, end.afterOrder)
  const verdict = assertBoatMotion(engine === 'game' ? motion.map(gameGridPose) : motion)
  assert(
    trace.events.some(
      (event) =>
        event.kind === 'actor' && event.id === 'e203' && event.scene === 's014' && event.source,
    ),
    '006 island arrival requires actual committed actor evidence',
  )
  const source = '006-boat-motion.json'
  const artifact = await writeEvidenceArtifact(out, source, motion)
  const stateTrace = await writeEvidenceArtifact(out, '006-state-trace.json', states)
  return {
    end,
    leaderApproach,
    leaderDeparture,
    villageDeparture,
    boatMotion: {
      ...verdict,
      final: motion.at(-1),
      source,
      artifact,
      interval: { startOrder: boarding.startOrder, endOrder: end.afterOrder },
    },
    stateTrace: { ...stateTrace, samples: states.length },
  }
}
