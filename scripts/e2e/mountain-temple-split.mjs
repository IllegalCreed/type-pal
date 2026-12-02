import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { compareMountainTemple } from './mountain-temple-compare.mjs'
import { TEMPLE_END, TEMPLE_SCENES, TEMPLE_START } from './mountain-temple-route.mjs'
import { returnCaptureCadence } from './return-to-inn-capture-cadence.mjs'
import { bindSceneHandoffVideo, decodeSceneHandoff } from './scene-handoff.mjs'
import { publishWorldDialogueSplit } from './world-dialogue-review.mjs'

const paths = process.argv.slice(2)
assert.equal(paths.length, 4, 'expected Game capture, Reforge capture, split MP4, and receipt')
const [game, reforge, output, receipt] = paths.map((path) => resolve(path))
const comparison = await compareMountainTemple(game, reforge)
assert.equal(comparison.status, 'passed', JSON.stringify(comparison.comparison.findings))
const decoded = new Map()
for (const [i, side] of comparison.recordings.entries()) {
  const reportPath = [game, reforge][i]
  const directory = dirname(reportPath)
  const report = JSON.parse(await readFile(reportPath, 'utf8'))
  assert.equal(report.profile, 'capture')
  assert.equal(report.media.status, 'passed')
  assert.deepEqual(report.media.semanticStart, {
    event: 'hillside-start',
    scene: TEMPLE_START.scene,
    grid: TEMPLE_START.position,
  })
  assert.deepEqual(report.media.semanticEnd, {
    event: 'before-jiu-jianxian',
    scene: TEMPLE_END.scene,
    grid: TEMPLE_END.position,
  })
  const { value: presentation } = await readEvidenceArtifact(directory, report.presentation)
  const cadence = returnCaptureCadence(presentation, TEMPLE_SCENES)
  assert.equal(cadence.status, 'passed', JSON.stringify(cadence.findings))
  const recording = resolve(directory, basename(report.media.video.path))
  assert.equal(sha256(await readFile(recording)), report.media.video.sha256)
  const startClock = report.media.browser.startedAt
  const seconds = (atMs) => (atMs - startClock) / 1000
  const anchor = seconds(report.storyBounds.startAtMs)
  assert(Number.isFinite(anchor) && anchor >= 0)
  const spans = [
    { id: 'hillside-start', start: anchor + 0.06, end: anchor + 0.2, minLitFraction: 0.08 },
    ...side.handoffs.map((cut) => ({
      id: cut.id,
      start: seconds(cut.firstTargetDialogue.atMs) + 0.04,
      end: seconds(cut.firstTargetDialogue.atMs) + 0.16,
      minLitFraction: 0.06,
    })),
  ]
  const windows = [
    {
      id: 'full-journey',
      source: { atMs: report.storyBounds.startAtMs + 100 },
      firstTargetDialogue: { atMs: report.storyBounds.endAtMs - 65 },
    },
    ...side.handoffs,
  ]
  const native = await decodeSceneHandoff(recording)
  const samples = presentation.media.map(({ atMs, captureFrame, pixels }) => ({
    atMs,
    captureFrame,
    luma: presentation.pixels[pixels],
  }))
  const nativeBindings = windows.map((window) => ({
    id: window.id,
    ...bindSceneHandoffVideo(native, samples, window, startClock),
  }))
  assert(
    nativeBindings.every(({ status }) => status === 'passed'),
    JSON.stringify(nativeBindings),
  )
  decoded.set(side.engine, {
    windows,
    samples: native.map(({ seconds: at, luma }, captureFrame) => ({
      atMs: startClock + at * 1000,
      captureFrame,
      luma: luma.toString('base64'),
    })),
  })
  Object.assign(side, {
    recording,
    recordingSha256: report.media.video.sha256,
    anchor,
    lastSeconds: native.at(-1).seconds,
    startClock,
    spans,
    cadence,
    nativeBindings,
  })
}

await publishWorldDialogueSplit(comparison, output, receipt, async (side, video, trim, panel) => {
  const { windows, samples } = decoded.get(side.engine)
  const frames = await decodeSceneHandoff(video, panel)
  return windows.map((window) => ({
    id: window.id,
    ...bindSceneHandoffVideo(frames, samples, window, side.startClock, trim),
  }))
})
