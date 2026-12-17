import assert from 'node:assert/strict'
import { battleLaunchSpec } from './battle-foundation-scenarios.mjs'
import { assertBattleObservations } from './battle-trial-receipts.mjs'

// Offline judges execute outside the browser's import graph. Pin the same files on both sides.
export const battleJudges = Object.freeze([
  'scripts/e2e/battle-foundation-compare.mjs',
  'scripts/e2e/battle-foundation-receipts.mjs',
  'scripts/e2e/battle-trial-receipts.mjs',
  'scripts/e2e/battle-foundation-scenarios.mjs',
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
  for (const stage of ['initial', 'last']) {
    const view = entry[stage]
    assert.equal(view?.engine, engine, `wrong observation owner: ${label}/${stage}`)
    const players = view.nativePlayers
    assert(
      Array.isArray(players) && players.length === scenario.party.length,
      `incomplete party: ${label}/${stage}`,
    )
    for (const [slot, member] of scenario.party.entries()) {
      const player = players[slot]
      assert(
        player?.id === member.id && player.slot === slot,
        `wrong party slot: ${label}/${stage}/${slot}`,
      )
      if (engine === 'game')
        assert.equal(player.gameRole, member.gameRole, `wrong Game role: ${label}/${slot}`)
      assert(
        Array.isArray(player.equipment) && player.equipment.length === 6,
        `incomplete equipment: ${label}/${slot}`,
      )
    }
    for (const { slot, equipmentIndex, itemId } of scenario.expected.retainedEquipment ?? [])
      assert.equal(
        players[slot].equipment[equipmentIndex],
        itemId,
        `${label}: equipped item ${itemId} at ${stage}`,
      )
  }
}
