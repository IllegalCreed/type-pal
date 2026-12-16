import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { readCounterReports } from './evidence-counterexamples.mjs'
import { verifyMotionSlotLifetimes } from './motion-slot-contract.mjs'
import { compareNpcStateTraces, movementTransitions } from './npc-transition-contract.mjs'
import { verifyRuntimeHandoffs } from './runtime-handoff-contract.mjs'
import { checkSpriteResources } from './sprite-resource-contract.mjs'
import { verifyStoryMotion } from './story-motion-contract.mjs'
import { storyProofPrefix } from './story-presentation-intent.mjs'

// The archive identifies two raw inputs. Its prior verdict cannot establish
// that the present comparator exercises the actor a counter is about to change.
export async function readPatrolPair(path) {
  const acceptance = JSON.parse(await readFile(path, 'utf8'))
  assert.equal(acceptance.kind, 'archived-recording-recomparison')
  assert.equal(acceptance.fragment, '005')
  const { recordings } = acceptance
  assert.deepEqual(
    recordings.map(({ engine }) => engine),
    ['game', 'reforge'],
    'patrol counter needs one Game and one Reforge recording in order',
  )
  const pair = await readCounterReports(
    '005',
    recordings.map((row) => row.report.path),
  )
  for (const [i, evidence] of pair.entries()) {
    assert.equal(evidence.report.case, 'story', 'patrol requires the story recording')
    assert.equal(
      evidence.reportSha256,
      recordings[i].report.sha256,
      'patrol report digest mismatch',
    )
    assert.equal(evidence.traceSha256, recordings[i].trace.sha256, 'patrol trace digest mismatch')
  }
  const [game, reforge] = pair
  return { game, reforge, acceptance }
}

export async function comparePatrol(game, trace, rawTrace) {
  const resources = await checkSpriteResources(trace, 'reforge', process.cwd())
  assert.equal(resources.status, 'proved', 'patrol must retain valid resource pixels')
  const comparison = compareNpcStateTraces(game.trace, trace, '005', {
    rawGame: game.rawTrace,
    rawReforge: rawTrace,
    frameCounts: resources.frameCounts,
  })
  return { comparison, resourceProof: resources.status }
}

// These diagnostics start from the two visits in an archived binding. The
// prefix proof still needs the actual registration before the first draw.
export async function readPatrolCycles(path) {
  const { game, reforge, acceptance } = await readPatrolPair(path)
  assert.deepEqual(acceptance.sourceChanges, [])
  const timing = acceptance.comparison.storyTiming
  assert.equal(timing.status, 'passed')
  return {
    game: storyProofPrefix(game.trace, game.rawTrace),
    reforge: storyProofPrefix(reforge.trace, reforge.rawTrace),
    bindings: timing.automaticLanguages.bindings,
  }
}

export function patrolMotionReceipts(trace, binding) {
  const slots = verifyMotionSlotLifetimes(trace.causes)
  const handoffs = verifyRuntimeHandoffs(trace)
  const motion = verifyStoryMotion(trace, slots, [binding], movementTransitions, handoffs)
  return { motion, handoffs }
}
