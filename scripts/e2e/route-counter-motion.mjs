import assert from 'node:assert/strict'
import { readCounterReports } from './evidence-counterexamples.mjs'
import { verifyMotionSlotLifetimes } from './motion-slot-contract.mjs'
import { movementTransitions, renderedPoseEvidence } from './npc-transition-contract.mjs'
import { verifyRuntimeHandoffs } from './runtime-handoff-contract.mjs'
import { verifyStaticSourceExitTouch } from './source-exit-touch.mjs'
import { checkSpriteResources } from './sprite-resource-contract.mjs'
import { verifyStoryMotion } from './story-motion-contract.mjs'
import {
  reservedMotionBeats,
  storyProofPrefix,
  verifyStoryWaits,
} from './story-presentation-intent.mjs'

export async function readRoutePair(fragment, paths) {
  const recordings = await readCounterReports(fragment, paths)
  for (const { report, trace } of recordings) {
    assert.equal(report.case, 'story', 'route counters require the story recording')
    assert(trace.renderScope, 'route counter lacks a story scope')
  }
  const [game, reforge] = recordings.map(({ trace, rawTrace }) => storyProofPrefix(trace, rawTrace))
  const resources = await checkSpriteResources(recordings[1].trace, 'reforge', process.cwd())
  assert.equal(resources.status, 'proved', 'route motion requires bound Reforge frames')
  const reports = recordings.map(({ reportSha256, traceSha256 }) => ({
    report: reportSha256,
    raw: traceSha256,
  }))
  return { game, reforge, reports, frameCounts: resources.frameCounts }
}

// Each counter changes its own copy. Prove reservations on that copy before
// deciding which ticks actually owed a step, just as in the story comparator.
export function verifyRouteMotion(trace, actors, frameCounts, exits = []) {
  const handoffs = verifyRuntimeHandoffs(trace)
  const slots = verifyMotionSlotLifetimes(trace.causes)
  const waits = verifyStoryWaits(trace, handoffs, renderedPoseEvidence, slots, frameCounts)
  const touches = exits.map((exit) => verifyStaticSourceExitTouch(trace, exit))
  return verifyStoryMotion(
    trace,
    slots,
    actors,
    movementTransitions,
    handoffs,
    undefined,
    reservedMotionBeats(waits, touches),
  )
}
