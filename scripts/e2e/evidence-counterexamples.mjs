import assert from 'node:assert/strict'
import { compareNpcStateTraces, readNpcTrace } from './npc-transition-contract.mjs'

// Bind the report bytes used by the comparison. A second read after the
// counterexamples finish could describe a replacement file.
export async function readCounterPair(paths) {
  assert.equal(paths.length, 2, 'expected Game and Reforge report paths')
  const recordings = await Promise.all(paths.map(readNpcTrace))
  const fragment = recordings[0].report.fragment
  assert(typeof fragment === 'string' && fragment.length > 0, 'counterexample fragment missing')
  recordings.forEach(({ report, artifactBinding }, index) => {
    const engine = ['game', 'reforge'][index]
    // The standalone 001 Game recording embeds its matrix under phase1-game.
    const producer = fragment === '001' && engine === 'game' ? 'phase1-game' : engine
    assert.equal(report.engine, producer, `${fragment} counterexample engine order changed`)
    assert.equal(report.fragment, fragment, `expected fragment ${fragment}`)
    assert.equal(report.status, 'passed', `${fragment} requires a passed ${engine} report`)
    assert.equal(
      artifactBinding.status,
      'verified',
      'counterexample trace requires a digest and size',
    )
  })
  return recordings
}

export async function readCounterReports(fragment, paths) {
  const recordings = await readCounterPair(paths)
  assert.equal(recordings[0].report.fragment, fragment, `expected fragment ${fragment}`)
  return recordings
}

export async function readCounterRecordings(fragment, gamePath, reforgePath) {
  const paths = [gamePath, reforgePath]
  const recordings = await readCounterReports(fragment, paths)
  const inputs = recordings.map(({ reportSha256 }, index) => ({
    path: paths[index],
    sha256: reportSha256,
  }))
  return { game: recordings[0].trace, reforge: recordings[1].trace, inputs }
}

/** A known incomplete recording can still falsify an independently proved obligation.
 * Never call it a passing baseline, and never count its pre-existing unknown as a rejection.
 */
function assertCounterBaseline(comparison, fragment) {
  if (fragment === '003')
    assert.deepEqual(comparison.findings, [], 'counterexamples require a passing real baseline')
  assert(
    comparison.findings.every((e) => e.proof?.status === 'unknown'),
    'counter baseline contains an actual failed obligation',
  )
  assert.equal(
    (comparison.holdIntent ?? comparison.innTiming ?? comparison.kitchenTiming).status,
    'passed',
  )
}

/** Shared evidence contract, exercised through the full comparator on captured callers. */
export function evidenceCounterexamples(game, reforge, fragment) {
  const baseline = compareNpcStateTraces(game, reforge, fragment)
  assertCounterBaseline(baseline, fragment)
  assert(!baseline.findings.some((e) => e.field === 'collector-integrity'))
  const variants = []
  for (const engine of ['game', 'reforge'])
    for (const [name, change] of [
      [
        'collector error',
        (t) => {
          t.errors = ['collector lost receipt']
        },
      ],
      [
        'collector overflow',
        (t) => {
          t.overflow = true
        },
      ],
      [
        'missing error receipt',
        (t) => {
          delete t.errors
        },
      ],
      [
        'missing overflow receipt',
        (t) => {
          delete t.overflow
        },
      ],
    ])
      variants.push([`${engine} ${name}`, engine, change, 'collector-integrity'])
  for (const phase of ['wait-start', 'wait-end'])
    variants.push([
      `reforge foreground ${phase} clock detached`,
      'reforge',
      (t) => {
        const start = t.causes.find(
          (e) =>
            e.phase === 'wait-start' &&
            e.occurrence?.timing === 'interactive' &&
            t.causes.some((end) => end.phase === 'wait-end' && end.waitId === e.waitId),
        )
        assert(start, 'clock counter requires an actual complete foreground wait')
        t.causes.find((e) => e.phase === phase && e.waitId === start.waitId).now += 100
      },
      null,
    ])
  const results = variants.map(([name, engine, change, field]) => {
    const traces = { game: structuredClone(game), reforge: structuredClone(reforge) }
    change(traces[engine])
    const result = compareNpcStateTraces(traces.game, traces.reforge, fragment)
    assert(result.findings.length, `comparator missed ${fragment}: ${name}`)
    if (field) assert(result.findings.some((e) => e.field === field && e.engine === engine))
    else
      assert(
        (result.holdIntent ?? result.innTiming ?? result.kitchenTiming).errors.some((e) =>
          e.includes('actual gameplay clock'),
        ),
      )
    return { name, status: 'rejected' }
  })
  return { baseline, results }
}
