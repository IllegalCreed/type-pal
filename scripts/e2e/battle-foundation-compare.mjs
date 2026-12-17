import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual as same } from 'node:util'
import { isDirectCommand } from '../direct-command.mjs'
import { compareBattleRepeats, compareBattleTraces } from './battle-comparison.mjs'
import { assertBattleRun, battleJudges } from './battle-foundation-receipts.mjs'
import {
  battleFoundationInputSources,
  battleFoundationScenarioGroup,
} from './battle-foundation-scenarios.mjs'
import { validateBattlePresentation } from './battle-presentation.mjs'
import { validateBattleRules } from './battle-rules.mjs'
import { assertBattleInputs } from './battle-trial-receipts.mjs'
import { readEvidenceArtifact, writeEvidenceArtifact } from './evidence-artifact.mjs'
import { assertDependencyClosure, recordingDependencies } from './evidence-dependencies.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
// The engines sample actual renders on different clocks. Two 40 ms PAL ticks bound the
// cross-engine comparison at the end of the effect and from the first cast pose.
const CAST_CADENCE_TOLERANCE_MS = 80
const herbPlacement = ({ heals }) =>
  heals.map(({ actorId, targetId, casterBase, targetBase, draw }) => ({
    actorId,
    targetId,
    casterBase,
    targetBase,
    number: { right: draw.right, birthY: draw.y + draw.age },
  }))

async function readBattleBundle(engine, path, group, runs, inputs) {
  const absolute = resolve(path)
  const bytes = await readFile(absolute)
  const report = JSON.parse(bytes)
  assert.equal(report.engine, engine)
  assert.equal(report.counter, 'none', 'a counter cannot be published as a normal execution')
  assert.equal(report.profile, 'verify', 'review capture is separate from verification')
  assert.equal(report.group ?? 'all', group, 'runner and judge must use the same fixed group')
  assert.equal(report.status, 'passed', 'execution did not finish cleanly')
  assert.equal(report.errors.length, 0, 'execution contains runtime errors')
  assert.equal(report.dependencies?.definition?.entry, 'scripts/e2e/battle-foundation.mjs')
  assert.equal(
    report.dependencies.definition.traceConfig,
    `scripts/e2e/battle-${engine}.config.mts`,
  )
  assert.equal(report.dependencies.definition.packageName, engine)
  for (const path of inputs)
    assert(
      report.dependencies.definition.declared.includes(path),
      `input omitted from receipt: ${path}`,
    )
  const current = await recordingDependencies(root, report.dependencies.definition)
  assertDependencyClosure(report.dependencies, current)
  assert.deepEqual(
    report.dependencies.hashes,
    current.hashes,
    'stale producer/input/judge dependencies; rerun the frozen candidate',
  )
  assert.deepEqual(
    report.hashes,
    current.hashes,
    'report hash summary differs from dependency receipt',
  )
  assert.deepEqual(
    report.results.map(({ runId, scenarioId }) => [runId, scenarioId]),
    runs.map(({ runId, scenario }) => [runId, scenario.id]),
    'unexpected execution order or identity',
  )
  assertBattleInputs(
    report,
    runs.map(({ runId, scenario }) => ({ runId, commands: scenario.expected.commands })),
  )

  const setups = new Map()
  const traces = new Map()
  const traceBindings = []
  for (const [index, entry] of report.results.entries()) {
    const { value, binding, sha256, byteLength } = await readEvidenceArtifact(
      dirname(absolute),
      entry.trace,
    )
    assert.equal(binding.status, 'verified')
    assert.equal(value.engine, engine)
    assert.equal(value.runId, entry.runId)
    assert.equal(value.scenarioId, entry.scenarioId)
    assertBattleRun(engine, entry, value, runs[index].scenario)
    traces.set(value.runId, value)
    setups.set(
      value.runId,
      entry.initial.nativePlayers.map(({ gameRole: _gameRole, ...player }) => player),
    )
    traceBindings.push({
      runId: value.runId,
      scenarioId: value.scenarioId,
      path: entry.trace.path,
      sha256,
      byteLength,
    })
  }

  return {
    setups,
    report,
    traces,
    path: absolute,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    byteLength: bytes.length,
    traceBindings,
  }
}

function compareCadence(findings, rule, [left, right], segments, actionIndex) {
  for (const segment of segments) {
    const game = left?.[segment]
    const reforge = right?.[segment]
    if (
      !Number.isFinite(game) ||
      !Number.isFinite(reforge) ||
      Math.abs(game - reforge) > CAST_CADENCE_TOLERANCE_MS
    )
      findings.push({
        domain: 'business',
        rule,
        ...(actionIndex === undefined ? {} : { actionIndex }),
        segment,
        game,
        reforge,
      })
  }
}

function checkPresentationTiming(findings, presentation, expected) {
  if (expected.playerCastRecovery !== undefined)
    compareCadence(
      findings,
      'cross-engine-player-cast-cadence',
      presentation.map((side) => side.playerCastRecovery),
      ['fromFireEndToNextMs', 'fromCastStartToNextMs'],
    )
  for (const [index, { actionIndex }] of (expected.enemyCasts ?? []).entries())
    compareCadence(
      findings,
      'cross-engine-enemy-cast-cadence',
      presentation.map((side) => side.enemyCasts?.[index]),
      ['introMs', 'fireMs', 'recoveryMs'],
      actionIndex,
    )
  if (expected.itemFeedback)
    compareCadence(
      findings,
      'cross-engine-item-recovery-cadence',
      presentation.map((side) => side.itemFeedback),
      ['fromRaiseToNumberMs', 'fromNumberToNextMs'],
    )
}

function compareRun([game, reforge], runId, scenario) {
  const left = game.traces.get(runId),
    right = reforge.traces.get(runId)
  assert(left && right, `missing fresh paired execution ${runId}`)

  assert.deepEqual(
    game.setups.get(runId),
    reforge.setups.get(runId),
    `paired effective equipment/stats differ: ${runId}`,
  )
  const comparison = compareBattleTraces(left, right, scenario)
  const presentation = [left, right].map((trace) => validateBattlePresentation(trace, scenario))
  for (const side of presentation)
    for (const finding of side.findings)
      comparison.findings.push({ engine: side.engine, ...finding })
  const [leftHerb, rightHerb] = presentation.map(herbPlacement)
  if (!same(leftHerb, rightHerb))
    comparison.findings.push({
      domain: 'business',
      rule: 'cross-engine-herb-placement',
      game: leftHerb,
      reforge: rightHerb,
    })

  checkPresentationTiming(comparison.findings, presentation, scenario.expected)
  const rules = [left, right].flatMap((trace, index) =>
    comparison.validations[index].status === 'passed' ? [validateBattleRules(trace, scenario)] : [],
  )
  for (const side of rules)
    for (const finding of side.findings)
      comparison.findings.push({ engine: side.engine, ...finding })
  if (comparison.randomObservation?.firstValueDifference)
    comparison.findings.push({
      domain: 'business',
      rule: 'cross-engine-rule-random-value',
      ...comparison.randomObservation.firstValueDifference,
    })
  return {
    ...comparison,
    status: comparison.findings.length ? 'rejected' : 'passed',
    presentation,
    rules,
  }
}

/** Rejudge original hash-bound bytes. A runner's status never substitutes for business evidence. */
export async function compareBattleReports(gamePath, reforgePath, group = 'all') {
  const scenarios = battleFoundationScenarioGroup(group)
  const runs = scenarios.flatMap((scenario) =>
    [1, 2].map((index) => ({ scenario, runId: `${scenario.id}-${index}` })),
  )

  const inputs = await battleFoundationInputSources(root)
  const bundles = [
    await readBattleBundle('game', gamePath, group, runs, inputs),
    await readBattleBundle('reforge', reforgePath, group, runs, inputs),
  ]
  const [game, reforge] = bundles
  for (const source of battleJudges) {
    assert.match(
      game.report.hashes[source] ?? '',
      /^[a-f0-9]{64}$/,
      `missing source identity: ${source}`,
    )
    assert.equal(
      game.report.hashes[source],
      reforge.report.hashes[source],
      `paired judge/source changed: ${source}`,
    )
  }
  const results = []

  for (const scenario of scenarios) {
    const { id } = scenario
    const paired = [1, 2].map((index) => compareRun(bundles, `${id}-${index}`, scenario))
    const repeats = bundles.map(({ traces }) =>
      compareBattleRepeats(traces.get(`${id}-1`), traces.get(`${id}-2`), scenario),
    )
    results.push({ scenarioId: id, paired, repeats })
  }
  return {
    kind: 'battle-foundation-comparison',
    schemaVersion: 1,
    group,
    status: results.every((entry) =>
      [...entry.paired, ...entry.repeats].every((result) => result.status === 'passed'),
    )
      ? 'passed'
      : 'rejected',
    reports: bundles.map(({ path, report, sha256, byteLength, traceBindings }) => ({
      engine: report.engine,
      path,
      sha256,
      byteLength,
      traces: traceBindings,
      revision: report.revision,
      hashes: report.hashes,
    })),
    results,
  }
}

if (isDirectCommand(import.meta.url)) {
  const group = process.argv[5]
  assert(
    process.argv.length === 5 || (process.argv.length === 6 && group.startsWith('--group=')),
    'usage: node battle-foundation-compare.mjs game/report.json reforge/report.json output-directory [--group=GROUP]',
  )
  const result = await compareBattleReports(process.argv[2], process.argv[3], group?.slice(8))
  const out = resolve(process.argv[4])
  await mkdir(out, { recursive: true })
  console.log(JSON.stringify(await writeEvidenceArtifact(out, 'comparison.json', result)))
  assert.equal(result.status, 'passed', JSON.stringify(result.results))
}
