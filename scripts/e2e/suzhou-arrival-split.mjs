import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { returnCaptureCadence } from './return-to-inn-capture-cadence.mjs'
import { bindSceneHandoffVideo, decodeSceneHandoff } from './scene-handoff.mjs'
import { compareSuzhouArrival } from './suzhou-arrival-compare.mjs'
import { SUZHOU_END, SUZHOU_SCENES, SUZHOU_START } from './suzhou-arrival-route.mjs'
import { publishWorldDialogueSplit } from './world-dialogue-review.mjs'

const args = process.argv.slice(2).map((value) => resolve(value))
assert.equal(args.length, 6, 'need both verify reports, both capture reports, an MP4 and a receipt')
const [gameVerify, reforgeVerify, gameCapture, reforgeCapture, output, receipt] = args
const [verify, comparison] = await Promise.all([
  compareSuzhouArrival(gameVerify, reforgeVerify),
  compareSuzhouArrival(gameCapture, reforgeCapture),
])
for (const outcome of [verify, comparison]) {
  assert.deepEqual(outcome.sourceChanges, [])
  assert.equal(outcome.status, 'passed', JSON.stringify(outcome.comparison.findings))
}
assert.equal(verify.kind, 'verify')
assert.equal(comparison.kind, 'capture')

const owners = new Map()
const distance = (first, second) =>
  first.reduce((sum, value, index) => sum + Math.abs(value - second[index]), 0) / first.length

function verifyEncodedFrames(decoded, owner, trim = 0) {
  const { native, captureSamples, windows, witnesses, startedAt } = owner
  const results = windows.map(({ id, start, end }) => ({
    id,
    ...bindSceneHandoffVideo(
      decoded,
      captureSamples,
      { source: { atMs: start }, firstTargetDialogue: { atMs: end } },
      startedAt,
      trim,
    ),
  }))
  for (const { id, frame } of witnesses) {
    const submission = native.frames[frame]
    const seconds = (submission.atMs - startedAt) / 1000 - trim
    const expected = Buffer.from(native.pixels[submission.pixels], 'base64')
    const error = decoded
      .filter((row) => Math.abs(seconds - row.seconds) <= 0.085)
      .reduce((best, row) => Math.min(best, distance(expected, row.luma)), Infinity)
    results.push({ id, seconds, error, status: error <= 8 ? 'passed' : 'missing-native-witness' })
  }
  const lastSample = captureSamples.at(-1)
  const finalSeconds = (lastSample.atMs - startedAt) / 1000 - trim
  const lastFrame = Buffer.from(lastSample.luma, 'base64')
  const tail = decoded.filter(({ seconds }) => seconds >= finalSeconds - 0.05)
  results.push({
    id: 'final-capture-hold',
    frames: tail.length,
    status:
      tail.length > 0 && tail.every(({ luma }) => distance(lastFrame, luma) <= 8)
        ? 'passed'
        : 'wrong-terminal-hold',
  })
  return results
}

for (const [index, side] of comparison.recordings.entries()) {
  const formal = verify.recordings[index]
  assert.equal(side.revision, formal.revision)
  assert.deepEqual(side.predecessor, formal.predecessor)
  const directory = dirname(side.report)
  const [report, verified] = await Promise.all(
    [side.report, formal.report].map(async (path) => JSON.parse(await readFile(path))),
  )
  assert.notEqual(report.presentation.sha256, verified.presentation.sha256)
  assert.equal(report.media.status, 'passed')
  assert.equal(report.media.browser.cleanup.complete, true)
  for (const [mark, point, event] of [
    [report.media.semanticStart, SUZHOU_START, 'aunt-room-control'],
    [report.media.semanticEnd, SUZHOU_END, 'suzhou-pier-control'],
  ]) {
    assert.deepEqual([mark.scene, mark.grid, mark.event], [point.scene, point.position, event])
  }
  const { value: native, binding } = await readEvidenceArtifact(directory, report.presentation)
  assert.equal(binding.status, 'verified')
  for (const [index, sample] of native.media.entries()) {
    if (index === 0) continue
    const previous = native.media[index - 1]
    assert.equal(sample.captureFrame, previous.captureFrame + 1)
    assert(sample.native >= previous.native)
    const skipped = native.frames
      .slice(previous.native + 1, sample.native)
      .find(({ pixels }) => pixels !== previous.pixels && pixels !== sample.pixels)
    assert(!skipped, `native composite ${skipped?.id} was lost in capture`)
  }
  const cadence = returnCaptureCadence(native, SUZHOU_SCENES)
  assert.equal(cadence.status, 'passed', JSON.stringify(cadence.findings))
  const recording = resolve(directory, basename(report.media.video.path))
  const recordingSha256 = report.media.video.sha256
  assert.equal(sha256(await readFile(recording)), recordingSha256)
  const decoded = await decodeSceneHandoff(recording)
  const startedAt = report.media.browser.startedAt
  const seconds = (time) => (time - startedAt) / 1000
  const { startAtMs, endAtMs } = side.storyBounds
  if (seconds(startAtMs) < 0) {
    const first = native.media[0]
    const standing = native.frames[report.markers.start.frameId]
    assert.deepEqual(
      [first.captureFrame, first.native, first.pixels],
      [0, standing.id, standing.pixels],
    )
  }
  const menuWindows = report.gear.map(({ id, selectedFrame, confirmedAtMs }) => ({
    id: `${id}-menu`,
    start: selectedFrame.atMs,
    end: confirmedAtMs - 16,
  }))
  const entryWindows = side.visits.slice(1).map(({ scene, first }) => ({
    id: `visible-entry-${scene}`,
    start: Math.max(startAtMs, first.atMs - 350),
    end: Math.min(endAtMs, first.atMs + 450),
  }))
  const witnesses = [
    ...side.visits.map(({ scene, first }) => ({ id: `entry-${scene}`, frame: first.frame })),
    ...side.pages.map(({ id, frame }) => ({ id, frame })),
    ...side.kit.operations.flatMap(({ id, selectedFrame, previewFrame, committedFrame }) =>
      [selectedFrame, previewFrame, committedFrame].flatMap((entry, n) =>
        entry ? [{ id: `${id}-draw-${n}`, frame: entry.frameId }] : [],
      ),
    ),
    { id: 'dealer-turn-with-clear-screen', frame: side.dealerGreeting.blankFrame },
    ...side.dealerClears.map(({ before, firstBlank }) => ({
      id: `dealer-cleared-${before}`,
      frame: firstBlank,
    })),
    { id: 'boarded-first-light', frame: side.boardedReveal.firstLit },
    { id: 'boarded-hold-at-full-light', frame: side.boardedReveal.fullLight },
    ...side.boat.points.map(({ frame }, n) => ({ id: `boat-step-${n}`, frame })),
    { id: 'suzhou-control', frame: side.end.frame },
  ]
  const windows = [
    ...menuWindows,
    ...entryWindows,
    {
      id: 'dock-dialogue-boarding-voyage-and-arrival',
      start: native.frames[side.dealerGreeting.blankFrame].atMs,
      end: side.pages.at(-1).atMs,
    },
  ]
  const captureSamples = native.media.map(({ atMs, captureFrame, pixels }) => ({
    atMs,
    captureFrame,
    luma: native.pixels[pixels],
  }))
  const owner = { native, captureSamples, windows, witnesses, startedAt }
  const nativeBindings = verifyEncodedFrames(decoded, owner)
  assert(
    nativeBindings.every(({ status }) => status === 'passed'),
    JSON.stringify(nativeBindings),
  )
  owners.set(side.engine, owner)
  Object.assign(side, {
    recording,
    recordingSha256,
    cadence,
    nativeBindings,
    anchor: Math.max(0, seconds(startAtMs)),
    lastSeconds: decoded.at(-1).seconds,
    spans: side.pages.map(({ id, atMs }) => ({
      id,
      start: seconds(atMs) - 0.075,
      end: seconds(atMs),
      minLitFraction: 0.05,
    })),
  })
}

await publishWorldDialogueSplit(
  comparison,
  output,
  receipt,
  async (side, clip, trim, panel) =>
    verifyEncodedFrames(await decodeSceneHandoff(clip, panel), owners.get(side.engine), trim),
  { frameRate: 120 },
)
