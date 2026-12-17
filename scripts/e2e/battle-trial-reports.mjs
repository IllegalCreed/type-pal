import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { dirname } from 'node:path'
import { validateRecording } from './battle-recording.mjs'
import { assertBattleRevision } from './battle-recording-revision.mjs'
import {
  assertBattleInputs,
  assertBattleObservations,
  assertBattleParty,
} from './battle-trial-receipts.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import {
  assertDependencyClosure,
  hashRepositoryFiles,
  localDependencyGraph,
  recordingDependencies,
} from './evidence-dependencies.mjs'

// A judge can change independently of the recording. Include the rules it imports.
export async function identifyBattleJudge(root, entry) {
  const judgeRevision = execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: root,
    encoding: 'utf8',
  }).trim()
  const { files } = await localDependencyGraph(root, [entry])
  assertBattleRevision(root, judgeRevision, files)
  return { judgeRevision, judgeHashes: await hashRepositoryFiles(root, files) }
}

export function assertTrialProfile(report, engine, selector, name, repeats) {
  assert.equal(report.engine, engine)
  assert.equal(report.lane, 'Q2', 'trial lane')
  assert.equal(report.name, name, 'trial identity')
  assert.equal(report.selector, selector, 'trial selector')
  assert.equal(report.status, 'passed', 'native battle did not finish')
  assert.deepEqual(report.errors, [], 'trial errors')
  assert.equal(report.repeats, repeats, 'trial repetitions')
  assert.deepEqual(report.hashes, report.dependencies.hashes, 'inconsistent trial hashes')
}

export async function checkTrialSources(root, report, entry, sources) {
  const { definition } = report.dependencies
  assert.equal(definition.entry, entry)
  assert.equal(definition.packageName, report.engine)
  assert.equal(definition.traceConfig, `scripts/e2e/battle-${report.engine}.config.mts`)
  for (const source of sources)
    assert(definition.declared.includes(source), `missing source binding ${source}`)
  const current = await recordingDependencies(root, definition)
  assertDependencyClosure(report.dependencies, current)
  assert.deepEqual(report.hashes, current.hashes, 'producer sources have changed')
  assertBattleRevision(root, report.revision, Object.keys(current.hashes))
}

export function assertTrialOrder(report, scenarios) {
  const runs = scenarios.flatMap(({ id, commands }) =>
    Array.from({ length: report.repeats }, (_, i) => ({ runId: `${id}-${i + 1}`, commands })),
  )
  assertBattleInputs(report, runs)
  assert.deepEqual(
    report.cases.map(({ runId }) => runId),
    runs.map(({ runId }) => runId),
  )
}

export async function readTrialTrace(reportPath, engine, result, configured, seed) {
  assert.deepEqual(result.configured, configured)
  const { value: trace, binding } = await readEvidenceArtifact(dirname(reportPath), result.trace)
  assert.equal(binding.status, 'verified')
  assert.equal(trace.engine, engine)
  assert.equal(trace.runId, result.runId)
  validateRecording(trace, { id: configured.id, random: { algorithm: 'mulberry32', seed } })
  assert(trace.actions.length, 'missing native trial actions')
  assertBattleObservations(trace, result.initial, result.terminal)
  const native = assertBattleParty(result.initial, engine, configured.party, trace.runId, 'initial')
  // Only Game carries the original role index. Compare the common stats after checking it.
  const players = native.map(({ gameRole: _gameRole, ...player }) => player)
  return { trace, players }
}
