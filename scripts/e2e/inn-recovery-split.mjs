import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { compareInnRecovery } from './inn-recovery-compare.mjs'
import { RECOVERY_END, RECOVERY_SCENES, RECOVERY_WALK } from './inn-recovery-route.mjs'
import { returnCaptureCadence } from './return-to-inn-capture-cadence.mjs'
import { bindSceneHandoffVideo, decodeSceneHandoff } from './scene-handoff.mjs'
import {
  checkWorldSpritePixels,
  publishWorldDialogueSplit,
  readWorldSpritePose,
} from './world-dialogue-review.mjs'

const paths = process.argv.slice(2).map((path) => resolve(path))
const [game, reforge, output, receipt] = paths
assert(paths.length === 4, 'expected both 013 capture reports, output and receipt')
const comparison = await compareInnRecovery(game, reforge)
assert.equal(comparison.status, 'passed', JSON.stringify(comparison.comparison.findings))

const sources = new Map()
const [aunt, collapsed] = await Promise.all([
  readWorldSpritePose(215, 2, true),
  readWorldSpritePose(193, 0, true),
])
async function checkActors(side, video, trim = 0, panel) {
  const night = side.cues.find(({ id }) => id === 'dlg.615')
  const seconds = (night.firstAtMs - side.startClock) / 1000 - trim + 0.15
  return Promise.all(
    [
      ['e39', aunt],
      ['party', collapsed],
    ].map(async ([actor, pose]) => {
      const { rect } = night.cast.find(({ id }) => id === actor)
      assert.deepEqual(rect.slice(2), [pose.width, pose.height])
      const pixelPosition = rect
        .slice(0, 2)
        .map(
          (value, index) =>
            value -
            night.camera[index] +
            (index === 1 && actor === 'party' && side.engine === 'reforge' ? 3 : 0),
        )
      return {
        actor,
        ...(await checkWorldSpritePixels(video, seconds, { ...pose, pixelPosition }, panel)),
      }
    }),
  )
}

for (const [index, side] of comparison.recordings.entries()) {
  const directory = dirname(paths[index])
  const report = JSON.parse(await readFile(paths[index], 'utf8'))
  const { value: presentation } = await readEvidenceArtifact(directory, report.presentation)
  assert.equal(report.profile, 'capture')
  assert.equal(report.media.status, 'passed')
  assert.deepEqual(report.media.semanticStart, {
    event: 'aunt-room-start',
    scene: RECOVERY_WALK.scene,
    grid: RECOVERY_WALK.start,
  })
  assert.deepEqual(report.media.semanticEnd, {
    event: 'bedroom-control',
    scene: RECOVERY_END.scene,
    grid: RECOVERY_END.position,
  })
  const cadence = returnCaptureCadence(presentation, RECOVERY_SCENES)
  assert.equal(cadence.status, 'passed', JSON.stringify(cadence.findings))
  const recording = resolve(directory, basename(report.media.video.path))
  const recordingSha256 = report.media.video.sha256
  assert.equal(sha256(await readFile(recording)), recordingSha256)
  const startClock = report.media.browser.startedAt
  const anchor = (report.storyBounds.startAtMs - startClock) / 1000
  assert(Number.isFinite(anchor) && anchor >= 0)
  const spans = side.cues.map(({ id, firstAtMs }) => {
    const start = (firstAtMs - startClock) / 1000
    return { id, start, end: start + 0.18, minLitFraction: 0.17 }
  })
  const windows = [
    {
      id: 'entire-story',
      source: { atMs: report.storyBounds.startAtMs + 120 },
      firstTargetDialogue: { atMs: report.storyBounds.endAtMs - 80 },
    },
    ...side.transitions,
  ]
  const native = await decodeSceneHandoff(recording)
  const samples = presentation.media.map(({ atMs, captureFrame, pixels }) => ({
    atMs,
    captureFrame,
    luma: presentation.pixels[pixels],
  }))
  const inVideo = windows.map((window) => ({
    id: window.id,
    ...bindSceneHandoffVideo(native, samples, window, startClock),
  }))
  assert(
    inVideo.every(({ status }) => status === 'passed'),
    JSON.stringify(inVideo),
  )
  sources.set(side.engine, {
    windows,
    encoded: native.map(({ seconds, luma }, captureFrame) => ({
      atMs: startClock + seconds * 1000,
      captureFrame,
      luma: luma.toString('base64'),
    })),
  })
  Object.assign(side, {
    recording,
    recordingSha256,
    anchor,
    lastSeconds: native.at(-1).seconds,
    startClock,
    spans,
    cadence,
    native: inVideo,
  })
  side.nativeActors = await checkActors(side, recording)
  assert(
    side.nativeActors.every(({ status }) => status === 'passed'),
    JSON.stringify(side.nativeActors),
  )
}
await publishWorldDialogueSplit(comparison, output, receipt, async (side, video, trim, panel) => {
  const { windows, encoded } = sources.get(side.engine)
  const frames = await decodeSceneHandoff(video, panel)
  return [
    ...windows.map((window) => ({
      id: window.id,
      ...bindSceneHandoffVideo(frames, encoded, window, side.startClock, trim),
    })),
    ...(await checkActors(side, video, trim, panel)),
  ]
})
