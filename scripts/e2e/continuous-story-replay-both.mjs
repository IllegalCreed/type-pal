import assert from 'node:assert/strict'
import { fork, spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { repoRoot } from './browser-journey.mjs'
import {
  createContinuousChapterComparison,
  recompareContinuousStory,
} from './continuous-chapter-parity.mjs'
import { createContinuousEnginePair } from './continuous-engine-pair.mjs'
import { chapterStoryPlan } from './continuous-live-story.mjs'
import {
  continuousRunProgress,
  createContinuousFragmentGate,
  createContinuousPreflightGate,
} from './continuous-preflight-gate.mjs'
import { replayStepSamples } from './continuous-step-preflight.mjs'
import { continuousRecordingSources } from './continuous-story-evidence.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import { hashRepositoryFiles, localDependencyGraph } from './evidence-dependencies.mjs'
import {
  chapterStorySources,
  dockPlan,
  requestedChapter,
  verifyChapterSources,
  wholeChapter,
} from './suzhou-chapter.mjs'
import { createSuzhouChapterComparison, recompareSuzhouChapter } from './suzhou-chapter-parity.mjs'
import { reviewSuzhouChapter } from './suzhou-chapter-review.mjs'

import { yangzhouChapters } from './yangzhou-chapter.mjs'

const { values } = parseArgs({
  options: {
    'review-hold': { type: 'boolean' },
    suzhou: { type: 'boolean' },
    baihe: { type: 'boolean' },
    guiyin: { type: 'boolean' },
    yangzhou: { type: 'boolean' },
    capital: { type: 'boolean' },
    shushan: { type: 'boolean' },
    'game-from': { type: 'string' },
    'reforge-from': { type: 'string' },
    chapter: { type: 'boolean' },
    headless: { type: 'boolean' },
    headed: { type: 'boolean' },
    hold: { type: 'boolean' },
    record: { type: 'boolean' },
    preflight: { type: 'boolean' },
    'stop-at': { type: 'string' },
    recompare: { type: 'string' },
    status: { type: 'string' },
  },
})
assert(!(values.headless && values.headed))
const chapter = requestedChapter(values)
const selectPlan = (id) => (id === undefined || id === 1 ? chapterStoryPlan : dockPlan(id))
if (values.preflight)
  assert.equal(
    Object.keys(values).length,
    chapter > 1 ? 2 : 1,
    '--preflight runs offline without browser inputs',
  )
if (values.status) {
  assert.equal(Object.keys(values).length, 1, '--status reads one recorded chapter execution')
  const recorded = JSON.parse(await readFile(values.status, 'utf8'))
  assert.equal(recorded.kind, 'continuous-story-replay')
  assert.equal(recorded.execution, 'fragment-drivers')
  assert.equal(typeof recorded.terminal, 'string')
  const progress = continuousRunProgress(selectPlan(recorded.chapter)(recorded.terminal), recorded)
  console.log(JSON.stringify({ execution: 'same-page', status: recorded.status, ...progress }))
  process.exit(0)
}
if (values.recompare) {
  const { chapter } = JSON.parse(await readFile(values.recompare, 'utf8'))
  const proof = await (chapter > 1 ? recompareSuzhouChapter : recompareContinuousStory)(
    values.recompare,
  )
  await new Promise((done, reject) =>
    process.stdout.write(`${JSON.stringify(proof, null, 2)}\n`, (error) =>
      error ? reject(error) : done(),
    ),
  )
  process.exit(proof.status === 'passed' ? 0 : 1)
}
const { hold, record, headless } = values
const fromDock = chapter > 1
const reviewHold = values['review-hold']
if (reviewHold) assert(fromDock && !hold, 'review hold requires paired checkpoint inputs')
if (fromDock && !values.preflight)
  assert(values['game-from'] && values['reforge-from'], 'both chapter checkpoints required')
const plan = selectPlan(chapter)(values['stop-at'])
const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const output = resolve(repoRoot, 'build/e2e', `continuous-both-${stamp}`)
const terminal = plan.at(-1)
const engines = ['game', 'reforge']
// The preflight-only command must catch missing files too. Keep this
// independent of the engine's actual declaration and verify both at release.
const required = new Map()
if (fromDock) {
  for (const engine of engines) {
    const sources = await chapterStorySources(engine, plan)
    required.set(engine, await hashRepositoryFiles(repoRoot, sources))
  }
}
// Regress known transition variants before allocating either recording. Use
// the same suite as test:e2e-tools, including new failure cases added later.
const tests = wholeChapter(chapter, terminal)
  ? (await readdir(resolve(repoRoot, 'scripts/e2e')))
      .filter((name) => name.endsWith('.test.mjs'))
      .sort()
      .map((name) => `scripts/e2e/${name}`)
  : []
const verifierGraph = await localDependencyGraph(repoRoot, [
  'scripts/e2e/suzhou-chapter-review.mjs',
  'scripts/e2e/continuous-chapter-parity.mjs',
  'scripts/e2e/suzhou-chapter-parity.mjs',
  'scripts/e2e/continuous-step-preflight.mjs',
])
// A comparator can agree with old evidence even if a change to a shared
// clock breaks another caller. Exercise both kinds of touch entry, late
// frames and actor cadence before starting the continuous browsers.
const timingTests = [
  'main.scene-entry',
  'main.battle-launch',
  'main.save-flows',
  'main.touch-landing',
  'main.mobile-touch',
  'main.party-nudge-flows',
  'main.auto-pose-authority',
  'main.auto-cadence',
  'main.auto-walk-handoff',
  'main.auto-action-ownership',
  'main.auto-checkpoints',
  'main.auto-scene-transitions',
  'pal-boat-motion-shell',
  'main.presentation-clock',
  'main.screen-transitions',
  'world-motion-runtime',
].map((name) => `packages/reforge/src/${name}.test.ts`)

async function checkRuntimeTiming() {
  const manifest = fileURLToPath(import.meta.resolve('vitest/package.json'))
  const { bin } = JSON.parse(await readFile(manifest, 'utf8'))
  const files = timingTests.map((path) => resolve(repoRoot, path)).sort()
  const directory = await mkdtemp(resolve(tmpdir(), 'chapter-runtime-'))
  const outputFile = resolve(directory, 'timing.json')
  let report
  try {
    const result = spawnSync(
      process.execPath,
      [
        resolve(dirname(manifest), bin.vitest),
        'run',
        '--reporter=default',
        '--reporter=json',
        `--outputFile.json=${outputFile}`,
        ...files,
      ],
      { cwd: resolve(repoRoot, 'packages/reforge'), stdio: ['ignore', 'inherit', 'inherit'] },
    )
    if (result.error) throw result.error
    if (result.status !== 0)
      throw new Error('chapter runtime timing regression before browser startup')
    report = JSON.parse(await readFile(outputFile, 'utf8'))
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
  assert.deepEqual(report.testResults.map(({ name }) => name).sort(), files)
  assert(report.success && report.testResults.every((suite) => suite.assertionResults.length > 0))
  assert.equal(report.numPassedTests, report.numTotalTests, 'incomplete runtime timing tests')
  return { files: files.length, tests: report.numTotalTests, pass: report.numPassedTests }
}

const verifierPaths = [
  ...verifierGraph.files,
  'scripts/e2e/continuous-story-replay-both.mjs',
  'scripts/e2e/continuous-preflight-gate.mjs',
  'scripts/e2e/continuous-engine-pair.mjs',
  ...tests,
  ...(tests.length
    ? [
        ...timingTests,
        'packages/reforge/src/__tests__/runtime-shell/project.ts',
        'packages/reforge/src/__tests__/runtime-shell/audio-host.ts',
        'packages/reforge/src/__tests__/runtime-shell/dom-host.ts',
        'packages/reforge/src/__tests__/runtime-shell/scenarios.ts',
        'packages/reforge/src/__tests__/runtime-shell/automatic-scene.ts',
        'packages/reforge/src/__tests__/runtime-shell/quick-restore.ts',
        'packages/reforge/src/__tests__/deferred.ts',
        'packages/reforge/src/__tests__/runtime-shell/scene-entry.ts',
        'packages/reforge/src/__tests__/runtime-shell/presentation-clock.ts',
        'packages/reforge/src/__tests__/runtime-shell/presented-dialogue.ts',
        'packages/reforge/src/__tests__/runtime-shell/driver.ts',
        'packages/reforge/src/main.ts',
        'packages/reforge/src/world-motion-runtime.ts',
      ]
    : []),
]
const verifier = await hashRepositoryFiles(repoRoot, verifierPaths)
let regression
if (wholeChapter(chapter, terminal)) {
  assert(tests.length, 'no chapter regressions found')
  const result = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...tests], {
    cwd: repoRoot,
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
  })
  if (result.error) throw result.error
  if (result.stderr) process.stderr.write(result.stderr)
  process.stdout.write(result.stdout)
  const totals = Object.fromEntries(
    [...result.stdout.matchAll(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)\s*$/gmu)].map(
      ([, name, count]) => [name, Number(count)],
    ),
  )
  if (result.status !== 0 || !totals.tests || totals.pass !== totals.tests) {
    throw new Error('chapter preflight incomplete or failed before browser startup')
  }
  const runtime = await checkRuntimeTiming()
  const steps = await replayStepSamples(resolve(repoRoot, 'build/e2e'), plan)
  assert.deepEqual(
    await hashRepositoryFiles(repoRoot, verifierPaths),
    verifier,
    'preflight inputs changed',
  )
  regression = { files: tests.length, ...totals, runtime }
  console.log('[chapter preflight]', JSON.stringify(regression))
  console.log(
    '[recorded automatic steps]',
    JSON.stringify({
      samples: steps.checked.length,
      verified: steps.checked.reduce((n, sample) => n + sample.verified, 0),
      poseHolds: steps.checked.reduce((n, sample) => n + sample.poseHolds, 0),
      hostScreens: steps.checked.filter((sample) => sample.poseContext === 'host').length,
      missing: steps.missing,
    }),
  )
  regression.steps = steps
}
if (values.preflight) process.exit(0)
await mkdir(output, { recursive: true })
const engineReports = new Map()
const recordings = new Map()
let comparisonFailure
const pair = createContinuousEnginePair()
const preflight = createContinuousPreflightGate(pair.send)
let cancelled = false
const cancel = () => {
  cancelled = true
}
const review = reviewHold
  ? await reviewSuzhouChapter({
      chapter,
      output,
      paths: verifierPaths,
      initial: verifier,
      aborted: () => cancelled,
    })
  : null
if (review) {
  process.once('SIGINT', cancel)
  process.once('SIGTERM', cancel)
}
const fragments = createContinuousFragmentGate({
  plan,
  compare:
    review?.compare ??
    (fromDock ? createSuzhouChapterComparison(chapter) : createContinuousChapterComparison()),
  persist: (detail) => writeEvidenceArtifact(output, `${detail.fragment}-comparison.json`, detail),
  release(engine, fragment) {
    if (!(hold && fragment === terminal)) pair.send(engine, { release: fragment })
  },
})

function registerRecording(engine, recording) {
  assert(!recordings.has(engine), `duplicate engine recording ${engine}`)
  assert.equal(dirname(recording.directory), resolve(repoRoot, 'build/e2e'))
  assert(basename(recording.directory).startsWith(`continuous-${engine}-`))
  continuousRecordingSources([...recordings.values(), recording])
  if (fromDock) verifyChapterSources(required.get(engine), recording)
  recordings.set(engine, recording)
  preflight.ready(engine)
}

const launch = (engine) =>
  fork(
    fileURLToPath(new URL('./continuous-story-replay-engine.mjs', import.meta.url)),
    [
      engine === 'game' ? '--game' : '--reforge',
      headless ? '--headless' : '--headed',
      ...(record ? ['--record'] : []),
      ...(chapter === 8
        ? ['--shushan']
        : chapter === 7
          ? ['--capital']
          : chapter === 5
            ? ['--yangzhou']
            : chapter === 4
              ? ['--guiyin']
              : chapter === 3
                ? ['--baihe']
                : []),
      ...(fromDock ? ['--from', resolve(values[`${engine}-from`])] : []),
      ...(reviewHold ? ['--review-hold'] : []),
      '--stop-at',
      terminal,
      ...(hold ? ['--hold'] : []),
    ],
    { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] },
  )

async function receive(engine, message) {
  if (message.preflightReady === true) {
    registerRecording(engine, message.recording)
    return
  }
  if (message.report) {
    engineReports.set(engine, message.report)
    return
  }
  if (!message.checkpoint) return
  const recording = recordings.get(engine)
  assert(recording && preflight.receipt().released, 'fragment arrived before recording preflight')
  console.log(`[${engine}] raw receipt ready for ${message.checkpoint}`)
  const result = await fragments.arrive(engine, message.checkpoint, {
    ...recording,
    receipt: message.receipt,
  })
  if (result) {
    const progress = continuousRunProgress(plan, fragments.receipt())
    console.log(
      `[same-page paired] ${progress.passed}/${progress.planned} passed; last ${progress.lastPassed ?? 'none'}; next ${progress.next ?? 'none'}`,
    )
    if (result.passed) console.log(`[comparison] ${message.checkpoint} PASS`)
    else {
      comparisonFailure = { fragment: message.checkpoint, ...result.verdict }
      pair.stop()
    }
  }
}

const {
  results,
  interrupted,
  controllerFailure: failure,
} = await pair.run(engines, launch, receive)
if (review) {
  process.off('SIGINT', cancel)
  process.off('SIGTERM', cancel)
  await review.close()
}
let controllerFailure = failure
const receipt = {
  kind: 'continuous-story-replay',
  mode: 'story-only',
  execution: 'fragment-drivers',
  scheduling: 'paired-engine-processes',
  results,
  terminal,
  ...(fromDock ? { chapter } : {}),
  wholeChapter: false,
  engineReports: Object.fromEntries(engineReports),
  ...(comparisonFailure ? { comparisonFailure } : {}),
  preflight: { ...preflight.receipt(), ...(regression && { regression }) },
  ...fragments.receipt(),
  verifier: review?.hashes() ?? verifier,
  ...(review && { reviews: review.attempts }),
}
const bothExited = results.length === 2 && results.every(({ code }) => code === 0)
if (bothExited && !comparisonFailure && !controllerFailure && !interrupted) {
  try {
    assert.equal(engineReports.size, 2, 'continuous story lacks browser reports')
    await Promise.all(
      engines.map(async (engine) => {
        const { directory, revision, hashes } = recordings.get(engine)
        const path = engineReports.get(engine)
        assert.equal(path, resolve(directory, 'report.json'))
        const browser = JSON.parse(await readFile(path, 'utf8'))
        assert.deepEqual(
          [browser.status, browser.revision, browser.hashes],
          ['passed', revision, hashes],
        )
      }),
    )
    assert.deepEqual(
      receipt.boundaries.map(({ fragment }) => fragment),
      plan,
      'continuous story missed an ordered comparison',
    )
    assert.deepEqual(
      await hashRepositoryFiles(repoRoot, verifierPaths),
      receipt.verifier,
      'chapter verifier changed during execution',
    )
    receipt.wholeChapter = wholeChapter(chapter, terminal)
    if (chapter === 5 && receipt.wholeChapter)
      receipt.chapters = yangzhouChapters(receipt.boundaries)
  } catch (error) {
    controllerFailure = error.message
  }
}
if (interrupted) receipt.interrupted = true
if (controllerFailure) receipt.controllerFailure = controllerFailure
receipt.status =
  bothExited && !comparisonFailure && !controllerFailure && !interrupted ? 'passed' : 'failed'
await writeFile(resolve(output, 'continuous-both.json'), `${JSON.stringify(receipt, null, 2)}\n`)
assert(
  receipt.status === 'passed',
  `continuous story failed: ${controllerFailure ?? (comparisonFailure && resolve(output, comparisonFailure.path)) ?? JSON.stringify(results)}`,
)
console.log(`[continuous both] PASS ${output}`)
