import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { compareBoatStory } from './boat-observations.mjs'
import { readCapturedAmbientAncestors } from './captured-ambient-cycle.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import {
  dependencyImpact,
  hashRepositoryFiles,
  localDependencyGraph,
  recordingDependencies,
} from './evidence-dependencies.mjs'
import { compareNpcStateTraces, readNpcTrace } from './npc-transition-contract.mjs'
import { auditStoryCapabilities } from './obligation-registry.mjs'
import { assertDeclaredInputs } from './producer-inputs.mjs'
import {
  checkRecordedStory,
  readStoryContract,
  STORY_PRODUCERS,
} from './recorded-story-contract.mjs'
import { assessRecordingApplicability, requirePeerStoryInputs } from './recording-applicability.mjs'
import { checkSpriteResources } from './sprite-resource-contract.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const hashFile = async (path) =>
  createHash('sha256')
    .update(await readFile(path))
    .digest('hex')

/** Recorded provenance is immutable; current verifier provenance is a separate receipt. */
export async function recompareRecording(fragment, gamePath, reforgePath) {
  if (fragment === 'dragon-pillar') {
    const { recomparePillar } = await import('./dragon-pillar/compare.mjs')
    return recomparePillar(root, resolve(gamePath), resolve(reforgePath))
  }
  if (fragment === '007') {
    const { recompareIslandEntrance } = await import('./island-entrance-comparison.mjs')
    return recompareIslandEntrance(root, resolve(gamePath), resolve(reforgePath))
  }
  if (fragment === '008') {
    const { recompareFairyIslandMaze } = await import('./fairy-island-maze-comparison.mjs')
    return recompareFairyIslandMaze(root, resolve(gamePath), resolve(reforgePath))
  }
  if (fragment === '009') {
    const { recompareFairyIslandPool } = await import('./fairy-island-pool-comparison.mjs')
    return recompareFairyIslandPool(root, resolve(gamePath), resolve(reforgePath))
  }
  if (fragment === '010') {
    const { recompareWaterMoonPalace } = await import('./water-moon-palace-comparison.mjs')
    return recompareWaterMoonPalace(root, resolve(gamePath), resolve(reforgePath))
  }
  if (fragment === '013') {
    const { compareInnRecovery } = await import('./inn-recovery-compare.mjs')
    return compareInnRecovery(resolve(gamePath), resolve(reforgePath))
  }
  if (fragment === '014' || fragment === '014-stairs') {
    const { compareNightExit } = await import('./night-exit-compare.mjs')
    return compareNightExit(
      resolve(gamePath),
      resolve(reforgePath),
      fragment === '014' ? 'story' : 'stairs',
    )
  }
  if (fragment === '015') {
    const { compareMountainTemple } = await import('./mountain-temple-compare.mjs')
    return compareMountainTemple(resolve(gamePath), resolve(reforgePath))
  }
  if (fragment === '016') {
    const { compareJiuJianxianTeaching } = await import('./jiu-jianxian-compare.mjs')
    return compareJiuJianxianTeaching(resolve(gamePath), resolve(reforgePath))
  }
  const { storyComparators } = await import('./story-comparison-registry.mjs')
  const compareStory = storyComparators.get(fragment)
  if (compareStory) return compareStory(resolve(gamePath), resolve(reforgePath))
  assert(Object.hasOwn(STORY_PRODUCERS, fragment), 'unknown offline acceptance fragment')
  const contract = await readStoryContract(fragment, root)
  const loaded = await Promise.all([gamePath, reforgePath].map(readNpcTrace))
  const recordings = [],
    provenanceFindings = [],
    applicability = [],
    storyProofs = []
  for (const [index, { report, tracePath, reportSha256, traceSha256 }] of loaded.entries()) {
    const engine = ['game', 'reforge'][index]
    assert.equal(report.fragment, fragment, 'report fragment differs from requested fragment')
    // The current opening Game producer calls itself phase1-game; later producers use game.
    assert.equal(
      report.engine,
      fragment === '001' && index === 0 ? 'phase1-game' : engine,
      'report belongs to the wrong engine',
    )
    assert.equal(report.status, 'passed', 'recorded independent journey did not pass')
    assert.deepEqual(report.errors, [], 'recorded journey has errors')
    assert.equal((report.matrixVerdict ?? report.core)?.status, 'passed')
    if (fragment !== '001') assert.equal(report.route?.status, 'passed')
    const sources = {}
    for (const group of [
      report.assets,
      report.runnerHashes,
      report.hashes,
      report.matrixVerdict?.sourceHashes,
      report.core?.sourceHashes,
    ])
      for (const [path, hash] of Object.entries(group ?? {})) {
        if (path in sources) assert.equal(sources[path], hash, 'recorded source receipts disagree')
        sources[path] = hash
      }
    assert(Object.keys(sources).length, 'recording lacks source provenance')
    const reportPath = resolve([gamePath, reforgePath][index])
    if (!report.dependencies) {
      provenanceFindings.push({
        type: 'evidence-gap',
        engine,
        field: 'producer-dependency-manifest',
      })
      applicability.push({ engine, status: 'missing-dependency-manifest' })
    } else {
      const definition = {
        ...STORY_PRODUCERS[fragment](engine),
        packageName: engine,
        declared: report.dependencies.definition.declared,
      }
      const current = await recordingDependencies(root, definition)
      const { status } = assessRecordingApplicability({ recorded: report.dependencies, current })
      applicability.push({ engine, status })
      assertDeclaredInputs(report.dependencies, Object.keys(contract.hashes), fragment, engine)
      assert.deepEqual(
        report.hashes,
        report.dependencies.hashes,
        'producer hashes differ from dependency receipt',
      )
    }
    try {
      storyProofs.push({
        engine,
        ...(await checkRecordedStory(reportPath, loaded[index], contract)),
      })
    } catch (error) {
      storyProofs.push({ engine, status: 'rejected', reason: String(error), artifacts: [] })
    }
    recordings.push({
      engine,
      report: { path: reportPath, sha256: reportSha256 },
      trace: { path: resolve(tracePath), sha256: traceSha256 },
      revision: report.revision,
      predecessor: report.predecessor ?? null,
      sources,
      dependencies: report.dependencies ?? null,
    })
  }
  const peerRecordingSources = requirePeerStoryInputs(
    loaded.map(({ report }) => ({
      hashes: (report.matrixVerdict ?? report.core).sourceHashes,
      dependencies: report.dependencies,
    })),
  )
  const resourceProofs = await Promise.all(
    loaded.map(async ({ trace }, index) => ({
      engine: ['game', 'reforge'][index],
      ...(await checkSpriteResources(trace, ['game', 'reforge'][index], root)),
    })),
  )
  const verifierGraph = await localDependencyGraph(root, ['scripts/e2e/recompare-recording.mjs'])
  const tools = [...verifierGraph.files, 'pnpm-lock.yaml', 'package.json']
  const capturedAncestors =
    fragment === '004'
      ? await readCapturedAmbientAncestors(
          loaded.map((e) => e.report),
          readNpcTrace,
          resourceProofs[1].frameCounts,
        )
      : undefined
  const comparison = compareNpcStateTraces(loaded[0].trace, loaded[1].trace, fragment, {
    rawGame: loaded[0].rawTrace,
    rawReforge: loaded[1].rawTrace,
    frameCounts: resourceProofs[1].status === 'proved' ? resourceProofs[1].frameCounts : {},
    capturedAncestors,
  })
  const cameraSources = Object.assign({}, ...Object.values(comparison.camera).map((p) => p.sources))
  // Semantic adapters read these independent inputs today. Do not retroactively add
  // them to the historical producer receipt or confuse them with verifier code.
  const semanticPaths = [
    ...Object.keys(cameraSources),
    ...new Set(resourceProofs.flatMap((proof) => Object.keys(proof.sources))),
    ...Object.keys(contract.hashes),
    'data/extracted/data/event-objects.json',
    'projects/pal/content/actors.json',
    'projects/pal/content/sprites.json',
    ...new Set(
      loaded.flatMap(({ trace }) =>
        [...(trace.initialEvents ?? []), ...trace.events]
          .map((event) => event.scene)
          .filter((scene) => /^s\d{3}$/u.test(scene))
          .map((scene) => `projects/pal/content/scenes/${scene}.json`),
      ),
    ),
  ].sort()
  const paths = [
    ...new Set([...tools, ...semanticPaths, ...recordings.flatMap((r) => Object.keys(r.sources))]),
  ].sort()
  const current = await hashRepositoryFiles(root, paths)
  const verifierSources = Object.fromEntries(tools.sort().map((path) => [path, current[path]]))
  const currentRecordedSources = Object.fromEntries(
    [...new Set(recordings.flatMap((r) => Object.keys(r.sources)))]
      .sort()
      .map((path) => [path, current[path]]),
  )
  const sourceChanges = recordings.flatMap((r) =>
    Object.entries(r.sources)
      .filter(([path, hash]) => current[path] !== hash)
      .map(([path, recorded]) => ({
        engine: r.engine,
        path,
        recorded,
        current: current[path],
        impact: r.dependencies ? dependencyImpact(r.dependencies, path) : 'unknown',
      })),
  )
  for (const [path, hash] of Object.entries(cameraSources))
    assert.equal(current[path], hash, 'camera oracle changed during comparison')
  comparison.resources = resourceProofs
  for (const proof of resourceProofs) {
    for (const [path, hash] of Object.entries(proof.sources))
      assert.equal(current[path], hash, 'resource oracle changed during comparison')
    if (proof.status !== 'proved')
      comparison.findings.push({
        type: proof.status === 'unknown' ? 'evidence-gap' : 'resource-conformance',
        engine: proof.engine,
        field: 'actual-sprite-bytes',
        proof,
      })
  }
  if (peerRecordingSources.length)
    provenanceFindings.push({
      type: 'source-applicability',
      field: 'shared-recording-source-impact',
      status: 'requires-impact-review',
      peerRecordingSources,
      recordedSources: sourceChanges.filter(({ impact }) => impact !== 'declared-oracle'),
    })
  comparison.findings.push(...provenanceFindings)
  for (const proof of storyProofs)
    if (proof.status !== 'proved')
      comparison.findings.push({
        type: 'story-contract',
        engine: proof.engine,
        field: `${fragment}:story-special-contract`,
        reason: proof.reason,
      })
  if (fragment === '006' && storyProofs.every((proof) => proof.status === 'proved')) {
    const { boat, findings } = compareBoatStory(
      storyProofs[0].observations,
      storyProofs[1].observations,
      comparison.storyTiming,
    )
    comparison.boat = boat
    comparison.findings.push(...findings)
  }
  for (const { report, artifactBinding } of loaded)
    if (artifactBinding.status !== 'verified')
      comparison.findings.push({
        type: 'evidence-gap',
        engine: report.engine,
        field: 'recorded-artifact-binding',
        missing: artifactBinding.missing,
      })
  const { capabilityAudit, findings: evidenceGaps } = auditStoryCapabilities(fragment, loaded)
  comparison.findings.push(...evidenceGaps)
  // Recheck bytes before publication so a concurrently replaced input cannot acquire this verdict.
  assert.deepEqual(
    await hashRepositoryFiles(root, paths),
    current,
    'verifier or semantic source changed during comparison',
  )
  for (const recording of recordings)
    for (const input of [recording.report, recording.trace])
      assert.equal(await hashFile(input.path), input.sha256, 'raw input changed during comparison')
  for (const proof of storyProofs)
    for (const artifact of proof.artifacts)
      assert.equal(
        await hashFile(artifact.path),
        artifact.sha256,
        'specialized raw input changed during comparison',
      )
  return {
    kind: 'archived-recording-recomparison',
    fragment,
    status: comparison.findings.length ? 'needs-review' : 'passed',
    scope:
      'Verdict on these recorded journeys; source changes require impact review, not automatic rerecording or current-runtime certification.',
    recordings,
    currentRecordedSources,
    currentSemanticSources: Object.fromEntries(semanticPaths.map((path) => [path, current[path]])),
    verifier: {
      entry: 'scripts/e2e/recompare-recording.mjs',
      inventoryScope:
        'transitive local imports plus explicit contract/semantic inputs and dependency lockfile',
      external: verifierGraph.external,
      sources: verifierSources,
      sha256: createHash('sha256').update(JSON.stringify(verifierSources)).digest('hex'),
    },
    sourceChanges,
    applicability,
    capabilityAudit,
    storyProofs,
    comparison,
  }
}

/** Every live dual-track entry publishes this same offline acceptance, not a parallel verdict. */
export async function assertRecordedStoryParity({
  fragment,
  gameReportPath,
  reforgeReportPath,
  output,
}) {
  const result = await recompareRecording(fragment, gameReportPath, reforgeReportPath)
  const artifact = await writeEvidenceArtifact(dirname(output), basename(output), result)
  const comparison = { ...result.comparison, receipt: { ...artifact, path: resolve(output) } }
  if (result.status !== 'passed') {
    const error = new Error(`${fragment} independent recording acceptance: ${result.status}`)
    error.comparison = comparison
    throw error
  }
  return comparison
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [fragment, game, reforge, output, ...extra] = process.argv.slice(2)
  assert(
    fragment && game && reforge && output && !extra.length,
    'usage: recompare-recording.mjs FRAGMENT GAME_REPORT REFORGE_REPORT NEW_OUTPUT_JSON',
  )
  const result = await recompareRecording(fragment, game, reforge)
  await writeFile(output, `${JSON.stringify(result, null, 2)}\n`, { flag: 'wx' })
  if (result.status !== 'passed') process.exitCode = 1
  console.log(
    `${fragment} offline: ${result.status}; ${result.comparison.findings.length} findings; ${result.sourceChanges.length} recorded-source changes to review; ${output}`,
  )
}
