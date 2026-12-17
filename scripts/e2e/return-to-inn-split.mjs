import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { returnCaptureCadence } from './return-to-inn-capture-cadence.mjs'
import { compareReturnToInn } from './return-to-inn-compare.mjs'
import { RETURN_ROUTE } from './return-to-inn-route.mjs'
import { bindSceneHandoffVideo, decodeSceneHandoff } from './scene-handoff.mjs'
import { decodedPaints, submittedPaints } from './story-video-windows.mjs'
import { publishWorldDialogueSplit } from './world-dialogue-review.mjs'

const paths = process.argv.slice(2).map((path) => resolve(path))
const [game, reforge, output, receipt] = paths
assert(paths.length === 4 && output && receipt, 'expected both 012 captures and two output paths')
const comparison = await compareReturnToInn(game, reforge)
assert.equal(comparison.status, 'passed', JSON.stringify(comparison.findings))
const sources = new Map()
for (const [index, side] of comparison.recordings.entries()) {
  const directory = dirname(paths[index])
  const report = JSON.parse(await readFile(paths[index], 'utf8'))
  const { value: presentation } = await readEvidenceArtifact(directory, report.presentation)
  assert.equal(report.profile, 'capture')
  assert.equal(report.media.status, 'passed')
  side.cadence = returnCaptureCadence(presentation)
  assert.equal(side.cadence.status, 'passed', JSON.stringify(side.cadence.findings))
  const first = RETURN_ROUTE[0]
  const room = RETURN_ROUTE.at(-1)
  assert.deepEqual(report.media.semanticStart, {
    event: 'palace-return-start',
    scene: first.scene,
    grid: first.start,
  })
  assert.deepEqual(report.media.semanticEnd, {
    event: 'aunt-room-control',
    scene: room.scene,
    grid: room.start,
  })
  const recording = resolve(directory, basename(report.media.video.path))
  assert.equal(sha256(await readFile(recording)), report.media.video.sha256)
  const startClock = report.media.browser.startedAt
  const anchor = (report.storyBounds.startAtMs - startClock) / 1000
  assert(Number.isFinite(anchor) && anchor >= 0)
  const samples = submittedPaints(presentation)
  const native = await decodeSceneHandoff(recording)
  const spans = side.cues.map(({ id, firstAtMs }) => {
    assert(Number.isFinite(firstAtMs))
    const start = (firstAtMs - startClock) / 1000
    return { id, start, end: start + 0.18, minLitFraction: 0.08 }
  })
  const windows = side.reveals.slice(1).map(({ scene, from, through }) => ({
    scene,
    source: { atMs: presentation.frames[from].atMs - 160 },
    firstTargetDialogue: {
      atMs: Math.min(presentation.frames[through].atMs + 340, samples.at(-1).atMs),
    },
  }))
  const inVideo = windows.map((window) => ({
    scene: window.scene,
    ...bindSceneHandoffVideo(native, samples, window, startClock),
  }))
  assert(
    inVideo.every(({ status }) => status === 'passed'),
    JSON.stringify(inVideo),
  )
  // Compare the composite with the decoded input rate. Those frames have already
  // been bound to the browser submissions in the same transition windows.
  const encodedSamples = decodedPaints(native, startClock)
  sources.set(side.engine, { windows, samples: encodedSamples, startClock })
  Object.assign(side, {
    recording,
    recordingSha256: report.media.video.sha256,
    anchor,
    lastSeconds: native.at(-1).seconds,
    spans,
    native: inVideo,
  })
}
await publishWorldDialogueSplit(comparison, output, receipt, async (side, video, trim, panel) => {
  const { windows, samples, startClock } = sources.get(side.engine)
  const frames = await decodeSceneHandoff(video, panel)
  return windows.map((window) => ({
    scene: window.scene,
    ...bindSceneHandoffVideo(frames, samples, window, startClock, trim),
  }))
})
