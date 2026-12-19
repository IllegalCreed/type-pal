import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { sha256 } from '../browser-journey.mjs'
import { assertDialogueCapture, bindDialoguePictures } from '../dialogue-capture.mjs'
import { readEvidenceArtifact } from '../evidence-artifact.mjs'
import { decodeSceneHandoff } from '../scene-handoff.mjs'
import { publishWorldDialogueSplit } from '../world-dialogue-review.mjs'
import { compareSideStory } from './compare.mjs'
import { sideStories } from './routes.mjs'

const [fragment, gameVerify, reforgeVerify, gameCapture, reforgeCapture, mp4, receipt, ...extra] =
  process.argv.slice(2)
assert(
  receipt && !extra.length,
  'side-stories/split.mjs FRAGMENT GAME_VERIFY REFORGE_VERIFY GAME_CAPTURE REFORGE_CAPTURE NEW_MP4 NEW_JSON',
)
const [verify, capture] = await Promise.all([
  compareSideStory(fragment, gameVerify, reforgeVerify),
  compareSideStory(fragment, gameCapture, reforgeCapture),
])
assert.equal(verify.kind, 'verify')
assert.equal(capture.kind, 'capture')
for (const result of [verify, capture]) {
  assert.deepEqual(result.sourceChanges, [])
  assert.equal(result.status, 'passed', JSON.stringify(result.comparison.findings))
}

const clips = new Map()
for (const [index, side] of capture.recordings.entries()) {
  const official = verify.recordings[index]
  assert.equal(side.revision, official.revision)
  assert.deepEqual(side.predecessor, official.predecessor)
  const report = await readFile(side.report).then((raw) => {
    assert.equal(sha256(raw), side.reportSha256, 'capture report changed after comparison')
    return JSON.parse(raw)
  })
  assert.equal(report.media.status, 'passed')
  assert.equal(report.media.browser.cleanup.complete, true)
  const { start } = sideStories[fragment]
  assert.equal(report.media.semanticStart.event, fragment)
  assert.equal(report.media.semanticStart.scene, start.scene)
  assert.deepEqual(report.media.semanticStart.grid, start.position)
  assert.equal(report.media.semanticEnd.scene, report.checkpointWorld.scene)
  assert.equal(report.media.semanticEnd.event, 'side-story-control')
  assert.deepEqual(report.media.semanticEnd.grid, report.checkpointWorld.position)
  const directory = dirname(side.report)
  const { value: raw, binding } = await readEvidenceArtifact(directory, report.presentation)
  assert.equal(binding.status, 'verified')
  const startedAt = report.media.browser.startedAt
  const at = (value) => (value - startedAt) / 1000
  const picture = (id, frame) => ({
    id,
    seconds: Math.max(0, at(frame.atMs)),
    pixels: raw.pixels[frame.pixels],
  })
  assertDialogueCapture(raw, report.media.browser.canvasFrames)
  const firstDialogueFrames = side.dialogue.checked.map(({ rows, firstComplete }) => {
    const frame = raw.frames.find(({ atMs }) => atMs === firstComplete.atMs)
    assert(frame)
    return picture(rows[0].id, frame)
  })
  // The encoder can drop duplicate frames while stopping. Bind the first
  // returned-control frame and every subsequent picture change in the tail.
  const terminalFrames = raw.media
    .map(({ native }) => raw.frames[native])
    .filter((frame) => frame.atMs >= report.storyEnd)
  assert(terminalFrames.length, 'missing recorded control-return frame')
  const terminalPictures = terminalFrames.filter(
    ({ pixels }, index) => index === 0 || pixels !== terminalFrames[index - 1].pixels,
  )
  const witnesses = [
    ...side.composites.visits.map(({ scene, firstLit }) =>
      picture(`enter-${scene}`, raw.frames[firstLit.frame]),
    ),
    ...firstDialogueFrames,
    ...terminalPictures.map((frame, index) =>
      picture(index ? `terminal-control-${index + 1}` : 'terminal-control', frame),
    ),
  ]
  const recording = resolve(directory, basename(report.media.video.path))
  const recordingSha256 = report.media.video.sha256
  assert.equal(sha256(await readFile(recording)), recordingSha256)
  const decoded = await decodeSceneHandoff(recording)
  const checked = bindDialoguePictures(decoded, witnesses, 0)
  assert(
    checked.every(({ status }) => status === 'passed'),
    JSON.stringify(checked),
  )
  clips.set(side.engine, witnesses)
  Object.assign(side, {
    recording,
    recordingSha256,
    anchor: Math.max(0, at(side.startAtMs)),
    lastSeconds: decoded.at(-1).seconds,
    spans: firstDialogueFrames.map(({ id, seconds }) => ({
      id,
      start: seconds - 0.05,
      end: seconds + 0.025,
      minLitFraction: 0.05,
    })),
  })
}

await publishWorldDialogueSplit(
  capture,
  resolve(mp4),
  resolve(receipt),
  async (side, video, trim, panel) =>
    bindDialoguePictures(await decodeSceneHandoff(video, panel), clips.get(side.engine), trim),
  { frameRate: 120 },
)
