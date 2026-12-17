import assert from 'node:assert/strict'
import { recordBattlePlan, requireFullPlan } from './battle-command-runner.mjs'
import { installGameBattleAdapter } from './battle-game-adapter.mjs'
import { battleOpponentScenarios, battleOpponentSources } from './battle-opponent-scenarios.mjs'
import { repoRoot, runBrowserJourney } from './browser-journey.mjs'

const [engine, selector = 'all', mode] = process.argv.slice(2)
assert(
  ['game', 'reforge'].includes(engine) &&
    [undefined, '--probe', '--capture'].includes(mode) &&
    process.argv.length <= 5,
  'usage: node scripts/e2e/battle-opponents.mjs game|reforge [all|team-N[,team-N]] [--probe|--capture]',
)
const scenarios = await battleOpponentScenarios(repoRoot, selector)
const captures = mode === '--capture'
assert(!captures || scenarios.length === 1, 'capture one original formation per recording')
const repeats = mode ? 1 : 2

await runBrowserJourney({
  name: `q2-opponents-${engine}-${mode?.slice(2) ?? 'verify'}`,
  packageName: `@type-pal/${engine}`,
  traceConfig: `scripts/e2e/battle-${engine}.config.mts`,
  environment: { E2E: '1', Q2_COUNTER: 'none' },
  arguments: ['--headless', ...(captures ? ['--capture'] : [])],
  viewport: { width: 960, height: 720 },
  journeyTimeoutMs: Math.max(240_000, scenarios.length * repeats * 45_000),
  sources: await battleOpponentSources(repoRoot, scenarios),
  initScripts: engine === 'game' ? [installGameBattleAdapter] : [],
  async journey(browser) {
    const { report } = browser
    const failures = []
    Object.assign(report, { engine, lane: 'Q2', selector, repeats, cases: [] })
    for (const { id, scene, configured, commands } of scenarios) {
      for (let index = 1; index <= repeats; index++) {
        const runId = `${id}-${index}`
        const result = { id, scene, runId, configured }
        report.cases.push(result)
        await recordBattlePlan(browser, failures, {
          result,
          runId,
          commands,
          timeoutMs: 65_000,
          probes: { observeMagicOverlays: true, observePhysicalOverlays: true },
          fragment: `q2-opponents-${id}`,
          verifyEnd(terminal, submitted) {
            requireFullPlan(runId, submitted, commands)
            assert.deepEqual([terminal.result, terminal.settlementCount], ['victory', 1])
          },
        })
      }
    }
    assert.deepEqual(failures, [])
  },
})
