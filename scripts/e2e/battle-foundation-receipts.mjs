import assert from 'node:assert/strict'
import { battleLaunchSpec } from './battle-foundation-scenarios.mjs'
import { assertBattleObservations, assertBattleParty } from './battle-trial-receipts.mjs'

// Offline judges execute outside the browser's import graph. Pin the same files on both sides.
export const battleJudges = Object.freeze([
  'scripts/e2e/battle-foundation-compare.mjs',
  'scripts/e2e/battle-foundation-receipts.mjs',
  'scripts/e2e/battle-trial-receipts.mjs',
  'scripts/e2e/battle-foundation-scenarios.mjs',
  'scripts/e2e/battle-scenario-builder.mjs',
  'scripts/e2e/battle-command-scenarios.mjs',
  'scripts/e2e/battle-enemy-scenarios.mjs',
  'scripts/e2e/battle-casualty-scenarios.mjs',
  'scripts/e2e/battle-spell-scenarios.mjs',
  'scripts/e2e/battle-item-scenarios.mjs',
  'scripts/e2e/battle-scenario-audio.mjs',
  'scripts/e2e/battle-scenario-effects.mjs',
  'scripts/e2e/battle-foundation-sources.mjs',
  'scripts/e2e/battle-comparison.mjs',
  'scripts/e2e/battle-presentation.mjs',
  'scripts/e2e/battle-rendered-frames.mjs',
  'scripts/e2e/battle-hit-presentation.mjs',
  'scripts/e2e/battle-item-presentation.mjs',
  'scripts/e2e/battle-spell-presentation.mjs',
  'scripts/e2e/battle-audio-cues.mjs',
  'scripts/e2e/battle-casualty-presentation.mjs',
  'scripts/e2e/battle-enemy-cast-presentation.mjs',
  'scripts/e2e/battle-random-instrumentation.mjs',
  'scripts/e2e/battle-rules.mjs',
  'scripts/e2e/battle-recording.mjs',
  'scripts/e2e/battle-trace-values.mjs',
  'scripts/e2e/battle-trace-contract.mjs',
  'scripts/e2e/battle-trace-observer.mjs',
])

export function assertBattleRun(engine, entry, trace, scenario) {
  const label = `${engine}/${entry.runId}`
  assert.deepEqual(entry.configured, battleLaunchSpec(scenario), `wrong battle setup: ${label}`)
  assertBattleObservations(trace, entry.initial, entry.last?.terminal)
  assert.deepEqual(entry.last?.snapshot, trace.terminal?.after, `final snapshot differs: ${label}`)
  for (const stage of ['initial', 'last']) {
    const view = entry[stage]
    const players = assertBattleParty(view, engine, scenario.party, label, stage)
    for (const { slot, equipmentIndex, itemId } of scenario.expected.retainedEquipment ?? [])
      assert.equal(
        players[slot].equipment[equipmentIndex],
        itemId,
        `${label}: equipped item ${itemId} at ${stage}`,
      )
  }
}
