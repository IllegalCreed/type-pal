import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { recordBattlePlan } from './battle-command-runner.mjs'
import { battleFoundationInputSources } from './battle-foundation-scenarios.mjs'
import { installGameBattleAdapter } from './battle-game-adapter.mjs'
import { makeSpec, poisonCases } from './battle-poison-scenarios.mjs'
import { poisonSources, verifyPoisonSources } from './battle-poison-sources.mjs'
import { moveIdentity } from './battle-trace-values.mjs'
import { repoRoot, runBrowserJourney } from './browser-journey.mjs'

const [engine, selector = 'all', mode, ...extra] = process.argv.slice(2)
assert(
  ['game', 'reforge'].includes(engine) && extra.length === 0,
  'usage: node scripts/e2e/battle-poison-items.mjs game|reforge [all|GROUP|CASE[,CASE]] [--capture]',
)
assert(mode === undefined || mode === '--capture', 'unknown poison runner option')
const selected = poisonCases(selector)
assert(!mode || selected.length === 1, 'audio review captures one real case')
const premises = await verifyPoisonSources(repoRoot)
const sources = [...poisonSources, 'scripts/e2e/battle-poison-compare.mjs']

await runBrowserJourney({
  name: `q2-poison-boundaries-${engine}-${selector.replaceAll(',', '-')}`,
  packageName: `@type-pal/${engine}`,
  traceConfig: `scripts/e2e/battle-${engine}.config.mts`,
  environment: { E2E: '1', Q2_COUNTER: 'none' },
  arguments: ['--headless', ...(mode ? [mode] : [])],
  viewport: { width: 960, height: 720 },
  journeyTimeoutMs: 420_000,
  sources: [...(await battleFoundationInputSources(repoRoot)), ...sources],
  initScripts: engine === 'game' ? [installGameBattleAdapter] : [],
  async journey(browser) {
    const { report } = browser
    Object.assign(report, { engine, lane: 'Q2', counter: 'none', selector, premises })
    report.cases = []
    const failures = []
    for (const scenario of selected) {
      const { label, commands, focus } = scenario
      const spec = makeSpec(scenario, premises)
      const result = { label, configured: spec, planned: commands, focus }
      report.cases.push(result)
      const trace = await recordBattlePlan(browser, failures, {
        result,
        runId: label,
        commands,
        timeoutMs: 35_000,
        fragment: `q2-poison-${label}`,
        probes: { observeMagicOverlays: true },
        verifyEnd(_terminal, submitted) {
          // Poison may end combat before the planned cleanup attacks. Every focused move must execute.
          assert(
            submitted <= commands.length && focus.every((index) => index < submitted),
            `${label}: incomplete focused commands`,
          )
        },
      })
      const actualCommands = trace.commands.map(moveIdentity)
      if (!same(actualCommands, commands.slice(0, actualCommands.length)))
        failures.push(
          `${label}: native command sequence diverged ${JSON.stringify(actualCommands)}`,
        )
      const actualActions = trace.actions.map(moveIdentity)
      for (const index of focus) {
        const desired = commands[index]
        if (!actualActions.some((action) => same(action, desired)))
          failures.push(`${label}: did not execute focused input ${JSON.stringify(desired)}`)
      }
    }
    assert.deepEqual(failures, [])
  },
})
