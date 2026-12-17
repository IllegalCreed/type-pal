import assert from 'node:assert/strict'
import { recordBattlePlan, requireFullPlan } from './battle-command-runner.mjs'
import { battleFoundationInputSources } from './battle-foundation-scenarios.mjs'
import { installGameBattleAdapter } from './battle-game-adapter.mjs'
import { battleStatusCases } from './battle-status-scenarios.mjs'
import { battleStatusSources, readBattleStatusSources } from './battle-status-sources.mjs'
import { repoRoot, runBrowserJourney } from './browser-journey.mjs'

const [engine, selector = 'all', mode, ...extra] = process.argv.slice(2)
assert(
  ['game', 'reforge'].includes(engine) && extra.length === 0,
  'usage: node scripts/e2e/battle-status.mjs game|reforge [group|case[,case]] [--probe|--capture]',
)
assert(
  mode === undefined || mode === '--probe' || mode === '--capture',
  'unknown battle status mode',
)
const selected = battleStatusCases(selector)
assert(mode !== '--capture' || selected.length === 1, 'review capture is one fixed battle')
const repeats = mode ? 1 : 2
const { prepare } = await readBattleStatusSources(repoRoot)

function inspectStatusMenu(scenario, result) {
  const probe = scenario.silenceMenuProbe
  const indexOf = (view) => (engine === 'game' ? view.selectedAction : view.selection?.menuIndex)
  return async (state, step, read) => {
    // The stolen item is reported by an automatic scroll. Wait for its native end.
    if (scenario.id === 'steal-item' && state.canConfirmDialogue) {
      await step(null)
      return true
    }
    if (
      !probe ||
      result.silenceMenuProbe ||
      state.busy ||
      state.phase !== 'selectAction' ||
      state.turn !== probe.turn ||
      state.selectingPlayerId !== probe.actorId ||
      (state.menuState !== 'main' && state.selection?.phase !== 'menu')
    )
      return false
    await step('ArrowLeft')
    const after = await read()
    result.silenceMenuProbe = {
      turn: state.turn,
      actorId: state.selectingPlayerId,
      before: indexOf(state),
      after: indexOf(after),
      phase: engine === 'game' ? after.menuState : after.selection?.phase,
    }
    return true
  }
}

function statusProbes({ id, family }) {
  const probes = {
    observeMagicOverlays: true,
    observePhysicalOverlays: true,
    observePlayerAppearance: id.startsWith('trance-'),
  }
  if (family === 'revival')
    probes.portraitProbe = {
      slot: 0,
      points: [
        { x: 12, y: 14 },
        { x: 20, y: 14 },
        { x: 24, y: 14 },
        { x: 16, y: 8 },
        { x: 0, y: 0 },
        { x: 33, y: 18 },
      ],
    }
  return probes
}

await runBrowserJourney({
  name: `q2-status-${engine}-${mode?.slice(2) ?? 'verify'}`,
  packageName: `@type-pal/${engine}`,
  traceConfig: `scripts/e2e/battle-${engine}.config.mts`,
  environment: { E2E: '1', Q2_COUNTER: 'none' },
  arguments: ['--headless', ...(mode === '--capture' ? [mode] : [])],
  viewport: { width: 960, height: 720 },
  journeyTimeoutMs: Math.max(240_000, selected.length * repeats * 45_000),
  sources: [...(await battleFoundationInputSources(repoRoot)), ...battleStatusSources],
  initScripts: engine === 'game' ? [installGameBattleAdapter] : [],
  async journey(browser) {
    const { report } = browser
    const failures = []
    Object.assign(report, { engine, lane: 'Q2', selector, repeats, cases: [], counter: 'none' })
    for (const scenario of selected) {
      const spec = prepare(scenario)
      for (let index = 1; index <= repeats; index++) {
        const runId = `${scenario.id}-${index}`
        const result = { id: scenario.id, runId, configured: spec }
        report.cases.push(result)
        await recordBattlePlan(browser, failures, {
          result,
          runId,
          commands: scenario.commands,
          timeoutMs: 75_000,
          fragment: `q2-${scenario.id}`,
          probes: statusProbes(scenario),
          inspectMenu: inspectStatusMenu(scenario, result),
          verifyEnd(_terminal, submitted) {
            requireFullPlan(runId, submitted, scenario.commands)
          },
        })
      }
    }
    assert.deepEqual(failures, [])
  },
})
