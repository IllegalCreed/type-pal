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
import { inspectCaptureHolds, returnCaptureCadence } from './return-to-inn-capture-cadence.mjs'
import { decodeSceneHandoff } from './scene-handoff.mjs'
import {
  checkControlVideo,
  decodedPaints,
  journeyWindows,
  paintWitness,
  submittedPaints,
} from './story-video-windows.mjs'
import { publishWorldDialogueSplit } from './world-dialogue-review.mjs'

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
  inspectCaptureHolds(presentation)

  const recording = resolve(directory, basename(report.media.video.path))
  const recordingSha256 = report.media.video.sha256
  assert.equal(sha256(await readFile(recording)), recordingSha256)
  const decoded = await decodeSceneHandoff(recording)
  const startClock = report.media.browser.startedAt
  const seconds = (atMs) => (atMs - startClock) / 1000
  const { startAtMs } = report.storyBounds
  const anchor = seconds(startAtMs)
  assert(Number.isFinite(anchor) && anchor >= 0)
  const windows = journeyWindows(report.storyBounds, 'story')
  assert(side.witnesses.length >= 30, 'missing visible dialogue and choreography witnesses')
  const witnesses = [
    { id: 'palace-gate-control', frame: report.markers.start.frameId },
    ...side.witnesses,
    { id: 'grave-farewell-control', frame: report.markers.end.frameId },
  ].map((point) => paintWitness(presentation, point))
  const samples = submittedPaints(presentation)
  const nativeBindings = checkControlVideo(decoded, { windows, witnesses, samples, startClock })
  assert(
    nativeBindings.every(({ status }) => status === 'passed'),
    JSON.stringify(nativeBindings),
  )
  framesByEngine.set(side.engine, {
    witnesses,
    windows,
    startClock,
    samples: decodedPaints(decoded, startClock),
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
    checkControlVideo(await decodeSceneHandoff(clip, panel), framesByEngine.get(engine), trim),
  { frameRate: 120 },
)
