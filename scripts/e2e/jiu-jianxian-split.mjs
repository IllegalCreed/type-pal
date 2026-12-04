import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { compareJiuJianxianTeaching } from './jiu-jianxian-compare.mjs'
import { returnCaptureCadence } from './return-to-inn-capture-cadence.mjs'
import { bindSceneHandoffVideo, decodeSceneHandoff } from './scene-handoff.mjs'
import { publishWorldDialogueSplit } from './world-dialogue-review.mjs'

const args = process.argv.slice(2)
assert.equal(args.length, 4, 'expected Game capture, Reforge capture, split MP4, and receipt')
const [game, reforge, output, receipt] = args.map((path) => resolve(path))
const comparison = await compareJiuJianxianTeaching(game, reforge)
assert.equal(comparison.status, 'passed', JSON.stringify(comparison.comparison.findings))
const captures = new Map()
for (const side of comparison.recordings) {
  const directory = dirname(side.report)
  const report = JSON.parse(await readFile(side.report, 'utf8'))
  assert.equal(report.profile, 'capture')
  assert.equal(report.media.status, 'passed')
  assert.deepEqual(report.media.semanticStart, {
    event: 'teaching-approach',
    scene: 's011',
    grid: [46, 3],
  })
  assert.deepEqual(report.media.semanticEnd, {
    event: 'teaching-control-returned',
    scene: 's011',
    grid: [46, 4],
  })
  assert.equal(report.media.browser.cleanup.complete, true)
  const { value: presentation } = await readEvidenceArtifact(directory, report.presentation)
  const cadence = returnCaptureCadence(presentation, ['s011'])
  assert.equal(cadence.status, 'passed', JSON.stringify(cadence.findings))
  const capturedFilm = new Set(
    presentation.media.flatMap(({ native }) => {
      const sample = presentation.frames[native]?.effects.film?.frame
      return sample === undefined ? [] : [sample]
    }),
  )
  assert.equal(capturedFilm.size, 410, 'capture skipped an authored film frame')
  const recording = resolve(directory, basename(report.media.video.path))
  assert.equal(sha256(await readFile(recording)), report.media.video.sha256)
  const startClock = report.media.browser.startedAt
  const seconds = (atMs) => (atMs - startClock) / 1000
  const anchor = seconds(report.storyBounds.startAtMs)
  assert(Number.isFinite(anchor) && anchor >= 0)
  const windows = [
    {
      id: 'full-teaching',
      source: { atMs: report.storyBounds.startAtMs + 65 },
      firstTargetDialogue: { atMs: report.storyBounds.endAtMs - 65 },
    },
    {
      id: 'last-film-frame-to-first-dawn-dialogue',
      source: { atMs: side.filmEnd - 140 },
      firstTargetDialogue: side.pages[5],
    },
  ]
  const spans = side.pages.map(({ ids, atMs }) => ({
    id: ids[0],
    start: seconds(atMs) + 0.04,
    end: seconds(atMs) + 0.2,
    minLitFraction: 0.08,
  }))
  const decoded = await decodeSceneHandoff(recording)
  const samples = presentation.media.map(({ captureFrame, native, atMs, pixels }) => {
    assert(presentation.frames[native])
    return { atMs, captureFrame, luma: presentation.pixels[pixels] }
  })
  const nativeBindings = windows.map((window) => ({
    id: window.id,
    ...bindSceneHandoffVideo(decoded, samples, window, startClock),
  }))
  assert(
    nativeBindings.every(({ status }) => status === 'passed'),
    JSON.stringify(nativeBindings),
  )
  captures.set(side.engine, {
    windows,
    samples: decoded.map(({ seconds: at, luma }, captureFrame) => ({
      atMs: startClock + at * 1000,
      captureFrame,
      luma: luma.toString('base64'),
    })),
  })
  Object.assign(side, {
    recording,
    recordingSha256: report.media.video.sha256,
    startClock,
    anchor,
    lastSeconds: decoded.at(-1).seconds,
    spans,
    cadence,
    nativeBindings,
    capturedFilmFrames: capturedFilm.size,
  })
}

await publishWorldDialogueSplit(comparison, output, receipt, async (side, video, trim, panel) => {
  const { windows, samples } = captures.get(side.engine)
  const decoded = await decodeSceneHandoff(video, panel)
  return windows.map((window) => ({
    id: window.id,
    ...bindSceneHandoffVideo(decoded, samples, window, side.startClock, trim),
  }))
})
