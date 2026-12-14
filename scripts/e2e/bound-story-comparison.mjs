import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  dependencyImpact,
  hashRepositoryFiles,
  localDependencyGraph,
  recordingDependencies,
} from './evidence-dependencies.mjs'
import { storyComparisonFindings } from './obligation-registry.mjs'
import { assessRecordingApplicability } from './recording-applicability.mjs'

const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')

/** Existing presentation comparators keep display order; the receipt names the actual story trace. */
export function bindPresentationRecording({ report, originals }) {
  assert.deepEqual(report.hashes, report.dependencies?.hashes, 'recorded source receipts disagree')
  const [journey, ...artifacts] = originals
  const story = report.contextTraces[0]
  const storyPath = resolve(dirname(journey.path), story.path)
  const trace = artifacts.find(({ path }) => path === storyPath)
  assert(trace?.sha256, 'comparison needs a bound story trace')
  assert.equal(trace.sha256, story.sha256, 'comparison needs a bound story trace')
  return { report, files: [journey, trace, ...artifacts.filter((artifact) => artifact !== trace)] }
}

/** Keep the frozen producer receipt separate from what the current verifier executes. */
export async function recompareBoundStory({
  root,
  fragment,
  verifierModule,
  recordings,
  semanticPaths,
  scope,
  compare,
}) {
  const [game, reforge] = recordings
  assert.equal(
    game.report.revision,
    reforge.report.revision,
    `${fragment} used different candidates`,
  )
  const cli = 'scripts/e2e/recompare-recording.mjs'
  const entry = relative(root, fileURLToPath(verifierModule))
  const graph = await localDependencyGraph(root, [entry])
  const verifierPaths = [...new Set([cli, ...graph.files])].sort()
  const paths = [
    ...new Set([
      ...verifierPaths,
      ...semanticPaths,
      ...recordings.flatMap(({ report }) => Object.keys(report.hashes)),
      'package.json',
      'pnpm-lock.yaml',
    ]),
  ]
  const current = await hashRepositoryFiles(root, paths)
  const semanticSources = Object.fromEntries(semanticPaths.map((path) => [path, current[path]]))
  const proof = await compare({ semanticSources })
  const comparison = { ...proof, findings: [...storyComparisonFindings(proof, fragment)] }
  const sourceChanges = []
  const applicability = []
  for (const { report } of recordings) {
    const { engine, hashes, dependencies } = report
    for (const [path, recorded] of Object.entries(hashes))
      if (current[path] !== recorded)
        sourceChanges.push({
          engine,
          path,
          recorded,
          current: current[path],
          impact: dependencyImpact(dependencies, path),
        })
    const now = await recordingDependencies(root, dependencies.definition)
    try {
      const { status } = assessRecordingApplicability({ recorded: dependencies, current: now })
      applicability.push({ engine, status })
    } catch (error) {
      if (!(error instanceof assert.AssertionError)) throw error
      const reason = error.message.split('\n')[0]
      applicability.push({ engine, status: 'requires-impact-review', closureChange: reason })
      comparison.findings.push({ type: 'producer-dependency-change', engine, reason })
    }
  }
  assert.deepEqual(await hashRepositoryFiles(root, paths), current, 'verifier/source changed')
  for (const { files } of recordings)
    for (const artifact of files)
      assert.equal(digest(await readFile(artifact.path)), artifact.sha256, 'native input changed')
  const sources = Object.fromEntries(verifierPaths.map((path) => [path, current[path]]))
  return {
    kind: 'archived-recording-recomparison',
    fragment,
    status: comparison.findings.length ? 'needs-review' : 'passed',
    scope,
    recordings: recordings.map(({ report, files }) => ({
      engine: report.engine,
      revision: report.revision,
      report: files[0],
      trace: files[1],
      artifacts: files.slice(2),
      predecessor: report.predecessor,
      sources: report.hashes,
      dependencies: report.dependencies,
    })),
    sourceChanges,
    applicability,
    currentSemanticSources: semanticSources,
    verifier: {
      entry: cli,
      module: entry,
      external: graph.external,
      sources,
      sha256: digest(JSON.stringify(sources)),
    },
    comparison,
  }
}
