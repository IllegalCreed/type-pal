import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { compareIslandReturn } from './island-return-compare.mjs'
import {
  ISLAND_RETURN_END,
  ISLAND_RETURN_SCENES,
  ISLAND_RETURN_START,
} from './island-return-route.mjs'
import { inspectCaptureHolds, returnCaptureCadence } from './return-to-inn-capture-cadence.mjs'
import { decodeSceneHandoff, lumaDistance } from './scene-handoff.mjs'
import {
  bindWindows,
  decodedPaints,
  journeyWindows,
  paintWitness,
  submittedPaints,
} from './story-video-windows.mjs'
import { publishWorldDialogueSplit } from './world-dialogue-review.mjs'

function checkFrames(frames, critical, startClock, trim = 0) {
  let first = 0
  const checks = critical.map(({ id, atMs, luma }) => {
    const seconds = (atMs - startClock) / 1000 - trim
    const earliest = id === 'palace-gate-control' ? seconds : seconds - 0.085
    while (frames[first] && frames[first].seconds < earliest) first++
    let best
    for (let index = first; frames[index] && frames[index].seconds <= seconds + 0.085; index++) {
      const { seconds: decodedSeconds, luma: pixels } = frames[index]
      const error = lumaDistance(luma, pixels)
      if (!best || error < best.error) best = { decodedSeconds, error }
    }
    assert(best && best.error <= 8, `missing ${id} at ${seconds.toFixed(3)}s`)
    return { id, seconds, ...best, status: 'passed' }
  })
  const terminal = critical.find(({ id }) => id === 'palace-gate-control')
  const last = frames.at(-1)
  const terminalSeconds = (terminal.atMs - startClock) / 1000 - trim
  assert(last.seconds >= terminalSeconds + 0.1, 'the recording did not retain a terminal beat')
  const error = lumaDistance(terminal.luma, last.luma)
  assert(error <= 8, 'the recording did not hold the real palace-gate terminal frame')
  return [
    ...checks,
    { id: 'last-frame-at-control', decodedSeconds: last.seconds, error, status: 'passed' },
  ]
}

const paths = process.argv.slice(2)
assert.equal(
  paths.length,
  6,
  'expected Game verify, Reforge verify, Game capture, Reforge capture, split MP4 and receipt JSON',
)
const [gameVerify, reforgeVerify, game, reforge, output, receipt] = paths.map((path) =>
  resolve(path),
)
const formal = await compareIslandReturn(gameVerify, reforgeVerify)
assert.equal(formal.status, 'passed', JSON.stringify(formal.comparison.findings))
assert(
  formal.recordings.every(({ profile }) => profile === 'verify'),
  '019 publication needs separate verify proofs',
)
const comparison = await compareIslandReturn(game, reforge)
assert.equal(comparison.status, 'passed', JSON.stringify(comparison.comparison.findings))
const origins = [
  '019-presentation.json',
  '019-escape.json',
  '019-trace.json',
  '019-fresh-trace.json',
]
for (const [index, capture] of comparison.recordings.entries()) {
  const verify = formal.recordings[index]
  assert.equal(capture.profile, 'capture')
  assert.equal(capture.revision, verify.revision)
  assert.deepEqual(capture.predecessor, verify.predecessor)
  assert.notEqual(capture.report, verify.report)
  for (const name of origins) {
    const from = (side) => side.originals.find(({ path }) => basename(path) === name)
    const formalArtifact = from(verify)
    const captureArtifact = from(capture)
    assert(formalArtifact && captureArtifact, `missing independent ${name} originals`)
    assert.notEqual(
      captureArtifact.sha256,
      formalArtifact.sha256,
      `reused verify bytes for ${name}`,
    )
  }
}
comparison.formalAcceptance = formal.recordings.map(({ engine, originals }) => ({
  engine,
  report: originals[0],
}))
const checked = new Map()

for (const side of comparison.recordings) {
  const directory = dirname(side.report)
  const report = JSON.parse(await readFile(side.report, 'utf8'))
  assert.equal(report.profile, 'capture')
  assert.equal(report.media.status, 'passed')
  assert.equal(report.media.browser.cleanup.complete, true)
  const { semanticStart, semanticEnd } = report.media
  assert.deepEqual(
    [semanticStart.event, semanticStart.scene, semanticStart.grid],
    ['018-bedroom-control', ISLAND_RETURN_START.scene, ISLAND_RETURN_START.position],
  )
  assert.deepEqual(
    [semanticEnd.event, semanticEnd.scene, semanticEnd.grid],
    ['palace-gate-control', ISLAND_RETURN_END.scene, ISLAND_RETURN_END.position],
  )
  const { value: presentation, binding } = await readEvidenceArtifact(
    directory,
    report.presentation,
  )
  assert.equal(binding.status, 'verified')
  const cadence = returnCaptureCadence(presentation, ISLAND_RETURN_SCENES)
  assert.equal(cadence.status, 'passed', JSON.stringify(cadence.findings))
  const recording = resolve(directory, basename(report.media.video.path))
  const recordingSha256 = report.media.video.sha256
  assert.equal(sha256(await readFile(recording)), recordingSha256)
  const native = await decodeSceneHandoff(recording)
  const startClock = report.media.browser.startedAt
  const { startAtMs, endAtMs } = report.storyBounds
  const seconds = (atMs) => (atMs - startClock) / 1000
  const anchor = seconds(startAtMs)
  assert(Number.isFinite(anchor) && anchor >= 0)

  assert(endAtMs - startAtMs - 145 > 2000)
  const windows = journeyWindows(report.storyBounds, 'journey')
  const witnesses = [
    ['bedroom-control', side.initial.frame],
    ...side.handoffs.map(({ id, firstVisible }) => [id, firstVisible.frame]),
    ...side.motion.flatMap(({ id, beats }) => beats.map(({ frame, ip }) => [`${id}/${ip}`, frame])),
    ...side.vessel.frames.map(({ frame }, i) => [`voyage-${i + 1}`, frame]),
    ...side.pages.map(({ ids, frame }) => [ids[0], frame]),
    ...side.fight.pages.map(({ ids, frame }) => [ids[0], frame]),
    ...side.fight.critical.map(({ frame }, i) => [`enemy-escape-${i + 1}`, frame]),
    ['enemy-escape-control', side.fight.returned.frame],
    ['palace-gate-control', side.terminal.frame],
  ]
  const critical = witnesses
    .map(([id, frame]) => paintWitness(presentation, { id, frame }))
    .toSorted((a, b) => a.atMs - b.atMs)
  const samples = submittedPaints(presentation)
  const nativeBindings = [
    ...bindWindows(windows, native, samples, startClock),
    ...checkFrames(native, critical, startClock),
  ]
  assert(
    nativeBindings.every(({ status }) => status === 'passed'),
    JSON.stringify(nativeBindings),
  )
  checked.set(side.engine, {
    windows,
    critical,
    encoded: decodedPaints(native, startClock),
  })
  Object.assign(side, {
    recording,
    recordingSha256,
    startClock,
    anchor,
    lastSeconds: native.at(-1).seconds,
    nativeBindings,
    cadence: {
      ...cadence,
      longerHolds: inspectCaptureHolds(presentation).map(({ atMs, gapMs }) => ({ atMs, gapMs })),
    },
    spans: [...side.pages, ...side.fight.pages].map(({ ids, atMs }) => ({
      id: ids[0],
      start: seconds(atMs) + 0.04,
      end: seconds(atMs) + 0.17,
      minLitFraction: 0.06,
    })),
  })
}

await publishWorldDialogueSplit(
  comparison,
  output,
  receipt,
  async (side, video, trim, panel) => {
    const { windows, critical, encoded } = checked.get(side.engine)
    const decoded = await decodeSceneHandoff(video, panel)
    return [
      ...bindWindows(windows, decoded, encoded, side.startClock, trim),
      ...checkFrames(decoded, critical, side.startClock, trim),
    ]
  },
  { frameRate: 120 },
)
