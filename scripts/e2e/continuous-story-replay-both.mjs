import assert from 'node:assert/strict'
import { fork, spawnSync } from 'node:child_process'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { repoRoot } from './browser-journey.mjs'
import {
  createContinuousChapterComparison,
  recompareContinuousStory,
} from './continuous-chapter-parity.mjs'
import { chapterStoryPlan } from './continuous-live-story.mjs'
import {
  continuousRunProgress,
  createContinuousFragmentGate,
  createContinuousPreflightGate,
} from './continuous-preflight-gate.mjs'
import { replayStepSamples } from './continuous-step-preflight.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import { hashRepositoryFiles, localDependencyGraph } from './evidence-dependencies.mjs'

const { values } = parseArgs({
  options: {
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
if (values.preflight)
  assert.equal(Object.keys(values).length, 1, '--preflight runs offline without browser inputs')
if (values.status) {
  assert.equal(Object.keys(values).length, 1, '--status reads one recorded chapter execution')
  const recorded = JSON.parse(await readFile(values.status, 'utf8'))
  assert.equal(recorded.kind, 'continuous-story-replay')
  assert.equal(recorded.execution, 'fragment-drivers')
  assert.equal(typeof recorded.terminal, 'string')
  const progress = continuousRunProgress(chapterStoryPlan(recorded.terminal), recorded)
  console.log(JSON.stringify({ execution: 'same-page', status: recorded.status, ...progress }))
  process.exit(0)
}
if (values.recompare) {
  const proof = await recompareContinuousStory(values.recompare)
  await new Promise((done, reject) =>
    process.stdout.write(`${JSON.stringify(proof, null, 2)}\n`, (error) =>
      error ? reject(error) : done(),
    ),
  )
  process.exit(proof.status === 'passed' ? 0 : 1)
}
const { hold, record, headless } = values
const plan = chapterStoryPlan(values['stop-at'])
const output = resolve(
  repoRoot,
  'build/e2e',
  `continuous-both-${new Date().toISOString().replace(/[:.]/g, '-')}`,
)
const terminal = plan.at(-1)
const engines = ['game', 'reforge']
// Regress known transition variants before allocating either recording. Use
// the same suite as test:e2e-tools, including new failure cases added later.
const tests =
  plan.at(-1) === '024'
    ? (await readdir(resolve(repoRoot, 'scripts/e2e')))
        .filter((name) => name.endsWith('.test.mjs'))
        .sort()
        .map((name) => `scripts/e2e/${name}`)
    : []
const verifierGraph = await localDependencyGraph(repoRoot, [
  'scripts/e2e/continuous-chapter-parity.mjs',
  'scripts/e2e/continuous-step-preflight.mjs',
])
// A comparator can agree with old evidence even if a change to a shared
// clock breaks another caller. Exercise both kinds of touch entry, late
// frames and actor cadence before starting the continuous browsers.
const timingTests = [
  'main.host-boundaries-1',
  'main.auto-pose-authority',
  'main.presentation-clock',
  'world-motion-runtime',
].map((name) => `packages/reforge/src/${name}.test.ts`)

async function checkRuntimeTiming() {
  const manifest = fileURLToPath(import.meta.resolve('vitest/package.json'))
  const { bin } = JSON.parse(await readFile(manifest, 'utf8'))
  const files = timingTests.map((path) => resolve(repoRoot, path)).sort()
  const result = spawnSync(
    process.execPath,
    [resolve(dirname(manifest), bin.vitest), 'run', '--reporter=json', '--silent=true', ...files],
    { cwd: resolve(repoRoot, 'packages/reforge'), encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 },
  )
  if (result.error) throw result.error
  if (result.stderr) process.stderr.write(result.stderr)
  if (result.status !== 0) {
    process.stderr.write(result.stdout)
    throw new Error('chapter runtime timing regression before browser startup')
  }
  const report = JSON.parse(result.stdout)
  assert.deepEqual(report.testResults.map(({ name }) => name).sort(), files)
  assert(report.success && report.testResults.every((suite) => suite.assertionResults.length > 0))
  assert.equal(report.numPassedTests, report.numTotalTests, 'incomplete runtime timing tests')
  return { files: files.length, tests: report.numTotalTests, pass: report.numPassedTests }
}

const verifierPaths = [
  ...verifierGraph.files,
  'scripts/e2e/continuous-story-replay-both.mjs',
  'scripts/e2e/continuous-preflight-gate.mjs',
  ...tests,
  ...(tests.length
    ? [
        ...timingTests,
        'packages/reforge/src/main.ts',
        'packages/reforge/src/world-motion-runtime.ts',
      ]
    : []),
]
const verifier = await hashRepositoryFiles(repoRoot, verifierPaths)
let regression
if (plan.at(-1) === '024') {
  assert(tests.length, 'no chapter regressions found')
  const result = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...tests], {
    cwd: repoRoot,
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
  })
  if (result.error) throw result.error
  if (result.stderr) process.stderr.write(result.stderr)
  const totals = Object.fromEntries(
    [...result.stdout.matchAll(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)\s*$/gmu)].map(
      ([, name, count]) => [name, Number(count)],
    ),
  )
  if (result.status !== 0 || !totals.tests || totals.pass !== totals.tests) {
    process.stderr.write(result.stdout)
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
const children = new Map(),
  engineReports = new Map(),
  recordings = new Map()
let comparisonFailure, controllerFailure, interrupted
function stopChildren() {
  // A rejected pair starts both shutdowns. The first nonzero exit calls us
  // again while its peer may still be saving the browser's failure report.
  for (const child of children.values())
    if (!child.killed && child.exitCode === null && child.signalCode === null) child.kill('SIGTERM')
}
function send(child, message) {
  if (!child?.connected || child.exitCode !== null) return
  child.send(message, (error) => {
    if (error && child.exitCode === null && child.signalCode === null) {
      controllerFailure ??= error.message
      stopChildren()
    }
  })
}
const preflight = createContinuousPreflightGate((engine, message) => {
  send(children.get(engine), message)
})
const fragments = createContinuousFragmentGate({
  plan,
  compare: createContinuousChapterComparison(),
  persist: (detail) => writeEvidenceArtifact(output, `${detail.fragment}-comparison.json`, detail),
  release(engine, fragment) {
    if (!(hold && fragment === terminal)) send(children.get(engine), { release: fragment })
  },
})

function registerRecording(engine, recording) {
  assert(!recordings.has(engine), `duplicate engine recording ${engine}`)
  assert.match(recording.revision, /^[0-9a-f]{40}$/u)
  assert.equal(dirname(recording.directory), resolve(repoRoot, 'build/e2e'))
  assert(basename(recording.directory).startsWith(`continuous-${engine}-`))
  assert(Object.keys(recording.hashes).length, 'recording sources are missing')
  assert.deepEqual(
    recording.hashes,
    recording.dependencies.hashes,
    'recording source receipt differs',
  )
  const peer = recordings.values().next().value
  if (peer) {
    assert.equal(peer.revision, recording.revision, 'continuous story revision differs')
    for (const [path, hash] of Object.entries(peer.hashes))
      if (Object.hasOwn(recording.hashes, path))
        assert.equal(hash, recording.hashes[path], `chapter input changed between engines: ${path}`)
  }
  recordings.set(engine, recording)
  preflight.ready(engine)
}

const start = (engine) => {
  let child
  try {
    child = fork(
      fileURLToPath(new URL('./continuous-story-replay-engine.mjs', import.meta.url)),
      [
        engine === 'game' ? '--game' : '--reforge',
        headless ? '--headless' : '--headed',
        ...(record ? ['--record'] : []),
        '--stop-at',
        terminal,
        ...(hold ? ['--hold'] : []),
      ],
      { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] },
    )
  } catch (error) {
    stopChildren()
    return Promise.resolve({ engine, code: null, signal: null, error: String(error) })
  }
  children.set(engine, child)
  const receive = async (message) => {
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
        stopChildren()
      }
    }
  }
  child.on('message', (message) => {
    void receive(message).catch((error) => {
      controllerFailure ??= error.message
      stopChildren()
    })
  })
  let childError
  child.on('error', (error) => {
    childError = error.message
    stopChildren()
  })
  return new Promise((resolveChild) =>
    child.once('close', (code, signal) => {
      if (code !== 0) stopChildren()
      resolveChild({ engine, code, signal, ...(childError ? { error: childError } : {}) })
    }),
  )
}
const stop = () => {
  interrupted = true
  stopChildren()
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
let results
try {
  results = await Promise.all(engines.map(start))
} finally {
  process.removeListener('SIGINT', stop)
  process.removeListener('SIGTERM', stop)
}
const receipt = {
  kind: 'continuous-story-replay',
  mode: 'story-only',
  execution: 'fragment-drivers',
  scheduling: 'paired-engine-processes',
  results,
  terminal,
  wholeChapter: false,
  engineReports: Object.fromEntries(engineReports),
  ...(comparisonFailure ? { comparisonFailure } : {}),
  preflight: { ...preflight.receipt(), ...(regression && { regression }) },
  ...fragments.receipt(),
  verifier,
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
      verifier,
      'chapter verifier changed during execution',
    )
    receipt.wholeChapter = terminal === '024'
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
