import assert from 'node:assert/strict'
import { casualtyScenarios } from './battle-casualty-scenarios.mjs'
import { commandScenarios } from './battle-command-scenarios.mjs'
import { enemyScenarios } from './battle-enemy-scenarios.mjs'
import { defineThrownSword, itemScenarios } from './battle-item-scenarios.mjs'
import { attachAudioOracle } from './battle-scenario-audio.mjs'
import { copy } from './battle-scenario-builder.mjs'
import { attachSpellPaintOracle } from './battle-scenario-effects.mjs'
import { offensiveSpellScenarios, supportSpellScenarios } from './battle-spell-scenarios.mjs'

export {
  battleFoundationInputSources,
  verifyBattleFoundationSources,
} from './battle-foundation-sources.mjs'

// Several fixed scenarios share pose tables. Protect the catalogue itself, and
// clone each selection independently so callers can change a trial in isolation.
function freezeTemplate(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const nested of Object.values(value)) freezeTemplate(nested)
    Object.freeze(value)
  }
  return value
}

export const BATTLE_FOUNDATION_SCENARIOS = freezeTemplate(
  [
    ...commandScenarios(),
    ...enemyScenarios(),
    ...casualtyScenarios(),
    ...offensiveSpellScenarios(),
    defineThrownSword(),
    ...supportSpellScenarios(),
    ...itemScenarios(),
  ].map((scenario) => attachSpellPaintOracle(attachAudioOracle(scenario))),
)

export function battleFoundationScenarioGroup(id) {
  return selectGroup(id).map(copy)
}

function selectGroup(id) {
  if (id === 'all') return BATTLE_FOUNDATION_SCENARIOS
  if (id === 'enemy-cast')
    return BATTLE_FOUNDATION_SCENARIOS.filter(({ expected }) => expected.enemyCasts)
  if (id === 'status-followup') {
    const ids = new Set([
      'sleep-cleanse',
      'player-party-healing',
      'player-protect',
      'item-throw-drain',
      'item-salt-throw',
    ])
    return BATTLE_FOUNDATION_SCENARIOS.filter((scenario) => ids.has(scenario.id))
  }
  if (id === 'item-effects')
    return BATTLE_FOUNDATION_SCENARIOS.filter(({ id: name }) => name.startsWith('item-'))
  if (id === 'coop-sleep-followup') {
    const names = new Set([
      'player-cooperative-fallback',
      'player-sleep-hit',
      'player-sleep-resisted',
    ])
    return BATTLE_FOUNDATION_SCENARIOS.filter(({ id: scenarioId }) => names.has(scenarioId))
  }
  assert(['established', 'player-actions'].includes(id), `unknown battle foundation group: ${id}`)
  return BATTLE_FOUNDATION_SCENARIOS.filter(
    ({ id: scenarioId }) =>
      !scenarioId.startsWith('item-') &&
      scenarioId.startsWith('player-') === (id === 'player-actions'),
  )
}

export function battleFoundationScenario(id) {
  const scenario = BATTLE_FOUNDATION_SCENARIOS.find((entry) => entry.id === id)
  assert(scenario, `unknown battle foundation scenario: ${id}`)
  return copy(scenario)
}

/** The browser receives setup inputs only; the factual producer never receives the oracle. */
export function battleLaunchSpec(scenario) {
  return copy({
    id: scenario.id,
    seed: scenario.random.seed,
    party: scenario.party,
    enemies: scenario.enemies,
    game: scenario.game,
    reforge: scenario.reforge,
  })
}
