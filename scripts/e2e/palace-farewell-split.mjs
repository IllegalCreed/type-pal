import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { comparePalaceFarewell } from './palace-farewell-compare.mjs'
import {
  PALACE_FAREWELL_END,
  PALACE_FAREWELL_SCENES,
  PALACE_FAREWELL_START,
} from './palace-farewell-route.mjs'
import { returnCaptureCadence } from './return-to-inn-capture-cadence.mjs'
import { bindSceneHandoffVideo, decodeSceneHandoff } from './scene-handoff.mjs'
import { publishWorldDialogueSplit } from './world-dialogue-review.mjs'

function assertSubmittedFrames({ frames, media }) {
  for (const [index, sample] of media.entries()) {
    if (index === 0) continue
    const previous = media[index - 1]
    assert.equal(sample.captureFrame, previous.captureFrame + 1)
    assert(sample.native >= previous.native, 'capture went backward in the native paint sequence')
    const missed = frames
      .slice(previous.native + 1, sample.native)
      .find(({ pixels }) => pixels !== previous.pixels && pixels !== sample.pixels)
    assert(!missed, `capture skipped a distinct native frame ${missed?.id}`)
  }
}

function lumaDistance(expected, actual) {
  assert.equal(expected.length, actual.length)
  let difference = 0
  for (const [index, pixel] of expected.entries()) difference += Math.abs(pixel - actual[index])
  return difference / expected.length
}

function checkDecodedFrames(decoded, proof, trim = 0) {
  const { windows, witnesses, samples, startClock } = proof
  const windowsChecked = windows.map((window) => ({
    id: window.id,
    ...bindSceneHandoffVideo(decoded, samples, window, startClock, trim),
  }))
  const witnessesChecked = witnesses.map(({ id, atMs, luma }) => {
    const seconds = (atMs - startClock) / 1000 - trim
    const nearest = decoded
      .filter((frame) => Math.abs(frame.seconds - seconds) <= 0.085)
      .map((frame) => ({ seconds: frame.seconds, error: lumaDistance(luma, frame.luma) }))
      .toSorted((a, b) => a.error - b.error)[0]
    assert(nearest && nearest.error <= 8, `missing ${id} at ${seconds.toFixed(3)}s`)
    return { id, seconds, nearest, status: 'passed' }
  })
  const terminal = witnesses.find(({ id }) => id === 'grave-farewell-control')
  const last = decoded.at(-1)
  assert(last.seconds >= (terminal.atMs - startClock) / 1000 - trim + 0.1)
  const error = lumaDistance(terminal.luma, last.luma)
  assert(error <= 8, 'the recording does not hold the actual final grave-side frame')
  return [...windowsChecked, ...witnessesChecked, { id: 'terminal-hold', error, status: 'passed' }]
}

const paths = process.argv.slice(2).map((path) => resolve(path))
assert.equal(paths.length, 6, 'expected two formal reports, two capture reports, MP4 and receipt')
const [gameVerify, reforgeVerify, gameCapture, reforgeCapture, output, receipt] = paths
const formal = await comparePalaceFarewell(gameVerify, reforgeVerify)
const comparison = await comparePalaceFarewell(gameCapture, reforgeCapture)
for (const proof of [formal, comparison]) {
  assert.equal(proof.status, 'passed', JSON.stringify(proof.comparison.findings))
  assert.deepEqual(proof.sourceChanges, [])
}
assert.equal(new Set(comparison.recordings.map(({ revision }) => revision)).size, 1)
const framesByEngine = new Map()
for (const [index, side] of comparison.recordings.entries()) {
  const verify = formal.recordings[index]
  assert.equal(verify.profile, 'verify')
  assert.equal(side.profile, 'capture')
  assert.equal(side.revision, verify.revision)
  assert.deepEqual(side.predecessor, verify.predecessor)
  assert.notEqual(side.report, verify.report)
  for (const name of ['020-presentation.json', '020-trace.json', '020-fresh-trace.json']) {
    const recorded = (run) => run.originals.find(({ path }) => basename(path) === name)
    assert(recorded(side) && recorded(verify), `missing independent ${name}`)
    assert.notEqual(recorded(side).sha256, recorded(verify).sha256)
  }

  const directory = dirname(side.report)
  const report = JSON.parse(await readFile(side.report, 'utf8'))
  assert.equal(report.media.status, 'passed')
  assert.equal(report.media.browser.cleanup.complete, true)
  const { semanticStart, semanticEnd } = report.media
  assert.deepEqual(
    [semanticStart.event, semanticStart.scene, semanticStart.grid],
    ['019-palace-gate-control', PALACE_FAREWELL_START.scene, PALACE_FAREWELL_START.position],
  )
  assert.deepEqual(
    [semanticEnd.event, semanticEnd.scene, semanticEnd.grid],
    ['grave-farewell-control', PALACE_FAREWELL_END.scene, PALACE_FAREWELL_END.position],
  )
  const { value: presentation, binding } = await readEvidenceArtifact(
    directory,
    report.presentation,
  )
  assert.equal(binding.status, 'verified')
  const cadence = returnCaptureCadence(presentation, PALACE_FAREWELL_SCENES)
  assert.equal(cadence.status, 'passed', JSON.stringify(cadence.findings))
  assertSubmittedFrames(presentation)

  const recording = resolve(directory, basename(report.media.video.path))
  const recordingSha256 = report.media.video.sha256
  assert.equal(sha256(await readFile(recording)), recordingSha256)
  const decoded = await decodeSceneHandoff(recording)
  const startClock = report.media.browser.startedAt
  const seconds = (atMs) => (atMs - startClock) / 1000
  const { startAtMs, endAtMs } = report.storyBounds
  const anchor = seconds(startAtMs)
  assert(Number.isFinite(anchor) && anchor >= 0)
  const from = startAtMs + 80
  const to = endAtMs - 65
  const count = Math.ceil((to - from) / 8000)
  assert(count > 0)
  const span = (to - from) / count
  const windows = Array.from({ length: count }, (_, part) => ({
    id: `story-${part + 1}`,
    source: { atMs: from + part * span },
    firstTargetDialogue: { atMs: from + (part + 1) * span },
  }))
  assert(side.witnesses.length >= 30, 'missing visible dialogue and choreography witnesses')
  const witnesses = [
    { id: 'palace-gate-control', frame: report.markers.start.frameId },
    ...side.witnesses,
    { id: 'grave-farewell-control', frame: report.markers.end.frameId },
  ].map(({ id, frame }) => {
    const row = presentation.frames[frame]
    assert(row, `missing native paint for ${id}`)
    const luma = Buffer.from(presentation.pixels[row.pixels], 'base64')
    assert.equal(luma.length, 2560)
    return { id, atMs: row.atMs, luma }
  })
  const samples = presentation.media.map(({ atMs, captureFrame, pixels }) => ({
    atMs,
    captureFrame,
    luma: presentation.pixels[pixels],
  }))
  const nativeBindings = checkDecodedFrames(decoded, { windows, witnesses, samples, startClock })
  assert(
    nativeBindings.every(({ status }) => status === 'passed'),
    JSON.stringify(nativeBindings),
  )
  framesByEngine.set(side.engine, {
    witnesses,
    windows,
    startClock,
    samples: decoded.map(({ seconds, luma }, captureFrame) => ({
      atMs: startClock + seconds * 1000,
      captureFrame,
      luma: luma.toString('base64'),
    })),
  })

  Object.assign(side, {
    recording,
    recordingSha256,
    anchor,
    lastSeconds: decoded.at(-1).seconds,
    cadence,
    nativeBindings,
    spans: side.pages.map(({ ids, atMs }) => ({
      id: ids[0],
      start: seconds(atMs) + 0.04,
      end: seconds(atMs) + 0.17,
      minLitFraction: 0.06,
    })),
  })
}
comparison.formalAcceptance = formal.recordings.map(({ engine, originals }) => ({
  engine,
  report: originals[0],
}))
await publishWorldDialogueSplit(
  comparison,
  output,
  receipt,
  async ({ engine }, clip, trim, panel) =>
    checkDecodedFrames(await decodeSceneHandoff(clip, panel), framesByEngine.get(engine), trim),
  { frameRate: 120 },
)
