import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { repoRoot } from './browser-journey.mjs'
import { runCheckpointPairs } from './journey-pairs.mjs'
import { kitchenArguments } from './kitchen-contract.mjs'
import { assertRecordedStoryParity } from './recompare-recording.mjs'

const options = kitchenArguments(process.argv.slice(2), true)
const out = resolve(
  repoRoot,
  'build/e2e',
  `both-003-${new Date().toISOString().replace(/[:.]/g, '-')}`,
)
await mkdir(out, { recursive: true })
const { results, interrupted } = await runCheckpointPairs({
  options,
  entryFor: (engine) => `kitchen-${engine}.mjs`,
})
const comparison = {
  fragment: '003',
  status: 'failed',
  children: results,
  scope:
    'independent real 002 checkpoints; common dialogue/story boundary, no pickup; routes/timing remain independent',
}
try {
  assert(!interrupted, '003 interrupted')
  assert(
    results.every((r) => r.code === 0),
    'one or both independent 003 journeys failed',
  )
  const reports = await Promise.all(
    results.map(async (result) => {
      assert(
        typeof result.report === 'string' &&
          result.report.startsWith(resolve(repoRoot, 'build/e2e') + sep),
      )
      const report = JSON.parse(await readFile(result.report, 'utf8'))
      assert.equal(report.status, 'passed')
      assert.equal(report.core.status, 'passed')
      assert.equal(report.route.status, 'passed')
      return report
    }),
  )
  assert.equal(reports[0].revision, reports[1].revision)
  assert.deepEqual(reports[0].core.sourceHashes, reports[1].core.sourceHashes)
  assert.deepEqual(reports[0].core.rows, reports[1].core.rows)
  comparison.npc = await assertRecordedStoryParity({
    output: resolve(out, 'acceptance.json'),
    gameReportPath: results.find((r) => r.engine === 'game').report,
    reforgeReportPath: results.find((r) => r.engine === 'reforge').report,
    fragment: '003',
  })
  comparison.status = 'passed'
  comparison.revision = reports[0].revision
  comparison.core = reports.map((report) => ({
    engine: report.engine,
    verdict: report.core,
    checkpoint: report.checkpoint,
    predecessor: report.predecessor,
  }))
} catch (error) {
  if (error.comparison) comparison.npc = error.comparison
  comparison.failure = error.message
  process.exitCode = interrupted ? 130 : 1
}
await writeFile(resolve(out, 'comparison.json'), JSON.stringify(comparison, null, 2))
console.log(`[003 both] ${comparison.status}: ${out}`)
