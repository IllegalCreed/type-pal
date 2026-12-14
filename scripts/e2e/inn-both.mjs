import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { repoRoot } from './browser-journey.mjs'
import { innArguments } from './inn-contract.mjs'
import { runCheckpointPairs } from './journey-pairs.mjs'
import { assertRecordedStoryParity } from './recompare-recording.mjs'

const options = innArguments(process.argv.slice(2), true),
  out = resolve(repoRoot, 'build/e2e', `both-002-${new Date().toISOString().replace(/[:.]/g, '-')}`)
await mkdir(out, { recursive: true })
const { results, interrupted } = await runCheckpointPairs({
  options,
  entryFor: (engine) => `${engine}-inn.mjs`,
  extraArgs: options.holdLeader ? ['--hold-leader'] : [],
})
const comparison = {
  fragment: '002',
  status: 'failed',
  children: results,
  scope: 'shared story target; engine routes/positions/timing and checkpoints remain independent',
}
try {
  assert(!interrupted, '002 interrupted')
  assert(
    results.every((r) => r.code === 0),
    'one or both independent 002 journeys failed',
  )
  const reports = await Promise.all(
    results.map(async (r) => {
      assert(
        typeof r.report === 'string' && r.report.startsWith(resolve(repoRoot, 'build/e2e') + sep),
      )
      const p = JSON.parse(await readFile(r.report, 'utf8'))
      assert.equal(p.status, 'passed')
      assert.equal(p.route.status, 'passed')
      assert.equal(p.core.status, 'passed')
      return p
    }),
  )
  assert.equal(reports[0].revision, reports[1].revision)
  assert.deepEqual(reports[0].core.sourceHashes, reports[1].core.sourceHashes)
  assert.equal(reports[0].core.rows, reports[1].core.rows)
  comparison.status = 'passed'
  comparison.revision = reports[0].revision
  comparison.npc = await assertRecordedStoryParity({
    output: resolve(out, 'acceptance.json'),
    fragment: '002',
    gameReportPath: results.find((result) => result.engine === 'game').report,
    reforgeReportPath: results.find((result) => result.engine === 'reforge').report,
  })
  comparison.core = reports.map((r) => ({
    engine: r.engine,
    verdict: r.core,
    checkpoint: r.checkpoint,
    predecessor: r.predecessor,
  }))
} catch (error) {
  comparison.status = 'failed'
  comparison.failure = error.message
  if (error.comparison) comparison.npc = error.comparison
  process.exitCode = interrupted ? 130 : 1
}
await writeFile(resolve(out, 'comparison.json'), JSON.stringify(comparison, null, 2))
console.log(`[002 both] ${comparison.status}: ${out}`)
