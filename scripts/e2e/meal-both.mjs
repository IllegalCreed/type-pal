import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { repoRoot } from './browser-journey.mjs'
import { runCheckpointPairs } from './journey-pairs.mjs'
import { assertMealSuite, MEAL_CASES, mealArguments } from './meal-contract.mjs'
import { assertRecordedStoryParity } from './recompare-recording.mjs'

const options = mealArguments(process.argv.slice(2), true)
const out = resolve(
  repoRoot,
  'build/e2e',
  `both-004-${new Date().toISOString().replace(/[:.]/g, '-')}`,
)
await mkdir(out, { recursive: true })
const { results, interrupted } = await runCheckpointPairs({
  options,
  entryFor: (engine) => `meal-${engine}.mjs`,
  cases: MEAL_CASES,
})
const comparison = {
  fragment: '004',
  status: 'failed',
  children: results,
  scope:
    'full 004 coverage: both engines, all three separate story/items/saves cases; independent genuine 003 checkpoints and timing',
}
try {
  assert(!interrupted, '004 interrupted')
  assert(
    results.every((r) => r.code === 0),
    'one or both independent 004 journeys failed',
  )
  const reports = await Promise.all(
    results.map(async (result) => {
      assert(
        typeof result.report === 'string' &&
          result.report.startsWith(resolve(repoRoot, 'build/e2e') + sep),
      )
      const report = JSON.parse(await readFile(result.report, 'utf8'))
      assert.equal(report.engine, result.engine)
      assert.equal(report.case, result.case)
      assert.equal(report.predecessor.report, options[`--${result.engine}-report`])
      return report
    }),
  )
  assertMealSuite(reports)
  comparison.status = 'passed'
  comparison.revision = reports[0].revision
  const storyReports = reports.filter((report) => report.case === 'story')
  comparison.npc = await assertRecordedStoryParity({
    output: resolve(out, 'acceptance.json'),
    fragment: '004',
    gameReportPath: `${storyReports.find((report) => report.engine === 'game').output}/report.json`,
    reforgeReportPath: `${storyReports.find((report) => report.engine === 'reforge').output}/report.json`,
  })
  comparison.core = reports.map((report) => ({
    engine: report.engine,
    case: report.case,
    scope: report.scope,
    verdict: report.core,
    checkpoint: report.checkpoint,
    predecessor: report.predecessor,
  }))
} catch (error) {
  comparison.status = 'failed'
  comparison.failure = error.message
  if (error.comparison) comparison.npc = error.comparison
  process.exitCode = interrupted ? 130 : 1
}
await writeFile(resolve(out, 'comparison.json'), JSON.stringify(comparison, null, 2))
console.log(`[004 both] ${comparison.status}: ${out}`)
