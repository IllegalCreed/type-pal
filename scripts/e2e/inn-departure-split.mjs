import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { compareInnDeparture } from './inn-departure-compare.mjs'
import {
  INN_DEPARTURE_END,
  INN_DEPARTURE_SCENES,
  INN_DEPARTURE_START,
} from './inn-departure-route.mjs'
import { checkBlackoutNarrationColor } from './palace-overnight-color.mjs'
import { returnCaptureCadence } from './return-to-inn-capture-cadence.mjs'
import { bindSceneHandoffVideo, decodeSceneHandoff } from './scene-handoff.mjs'
import { publishWorldDialogueSplit } from './world-dialogue-review.mjs'

const args = process.argv.slice(2).map((path) => resolve(path))
assert.equal(args.length, 6, 'need both verify reports, both capture reports, an MP4 and a receipt')
const [gameVerify, reforgeVerify, gameCapture, reforgeCapture, output, receipt] = args
const [verify, comparison] = await Promise.all([
  compareInnDeparture(gameVerify, reforgeVerify),
  compareInnDeparture(gameCapture, reforgeCapture),
])
for (const result of [verify, comparison]) {
  assert.deepEqual(result.sourceChanges, [])
  assert.equal(result.status, 'passed', JSON.stringify(result.comparison.findings))
}
assert.equal(verify.kind, 'verify')
assert.equal(comparison.kind, 'capture')
const palette = JSON.parse(await readFile(resolve(repoRoot, 'data/extracted/data/palette/0.json')))
const originalChecks = new Map()
// The Game recordings show four opaque pixels for each of the two punctuation glyphs.
const minimumInk = [8, 8, 4, 4]

function bindVideo(video, native, windows, witnesses, startedAt, trim = 0) {
  const samples = native.media.map(({ atMs, captureFrame, pixels }) => ({
    atMs,
    captureFrame,
    luma: native.pixels[pixels],
  }))
  const result = windows.map((window) => ({
    id: window.id,
    ...bindSceneHandoffVideo(video, samples, window, startedAt, trim),
  }))
  for (const { id, frame } of witnesses) {
    const row = native.frames[frame]
    const seconds = (row.atMs - startedAt) / 1000 - trim
    const expected = Buffer.from(native.pixels[row.pixels], 'base64')
    const local = video.filter((sample) => Math.abs(seconds - sample.seconds) <= 0.085)
    const error = local.reduce(
      (best, { luma }) =>
        Math.min(
          best,
          expected.reduce((sum, value, i) => sum + Math.abs(value - luma[i]), 0) / expected.length,
        ),
      Infinity,
    )
    result.push({ id, seconds, error, status: error <= 8 ? 'passed' : 'missing-native-witness' })
  }
  const terminal = native.frames[witnesses.at(-1).frame]
  const target = Buffer.from(native.pixels[terminal.pixels], 'base64')
  const after = (terminal.atMs - startedAt) / 1000 - trim
  const held = video.filter(({ seconds }) => seconds >= after + 0.017)
  const endsOnTerminal =
    held.length > 0 &&
    held.at(-1).seconds >= after + 0.1 &&
    held.every(
      ({ luma }) =>
        target.reduce((sum, channel, index) => sum + Math.abs(channel - luma[index]), 0) /
          target.length <=
        8,
    )
  result.push({
    id: 'terminal-hold',
    frames: held.length,
    status: endsOnTerminal ? 'passed' : 'wrong-terminal-hold',
  })
  return result
}

for (const [index, side] of comparison.recordings.entries()) {
  const formal = verify.recordings[index]
  assert.equal(side.revision, formal.revision)
  assert.deepEqual(side.predecessor, formal.predecessor)
  const directory = dirname(side.report)
  const report = JSON.parse(await readFile(side.report))
  const original = JSON.parse(await readFile(formal.report))
  assert.notEqual(report.presentation.sha256, original.presentation.sha256)
  assert.equal(report.media.status, 'passed')
  assert.equal(report.media.browser.cleanup.complete, true)
  for (const [mark, point, event] of [
    [report.media.semanticStart, INN_DEPARTURE_START, 'guest-room-control'],
    [report.media.semanticEnd, INN_DEPARTURE_END, 'aunt-room-control'],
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
  const cadence = returnCaptureCadence(native, INN_DEPARTURE_SCENES)
  assert.equal(cadence.status, 'passed', JSON.stringify(cadence.findings))
  const recording = resolve(directory, basename(report.media.video.path))
  const recordingSha256 = report.media.video.sha256
  assert.equal(sha256(await readFile(recording)), recordingSha256)
  const decoded = await decodeSceneHandoff(recording)
  const startedAt = report.media.browser.startedAt
  const seconds = (atMs) => (atMs - startedAt) / 1000
  const { startAtMs, endAtMs } = side.storyBounds
  if (seconds(startAtMs) < 0) {
    const first = native.media[0]
    const standing = native.frames[report.markers.start.frameId]
    assert.deepEqual(
      [first.captureFrame, first.native, first.pixels],
      [0, standing.id, standing.pixels],
    )
  }
  const witnesses = [
    ...side.sequence.map(({ frame }, n) => ({ id: `entry-${n + 1}`, frame })),
    ...side.pages,
    { id: 'post-entrust-control', frame: side.end.frame },
  ]
  const windows = []
  for (let atMs = startAtMs + 80; atMs < endAtMs - 65; atMs += 8000) {
    windows.push({
      id: `original-speed-part-${windows.length + 1}`,
      source: { atMs },
      firstTargetDialogue: { atMs: Math.min(endAtMs - 65, atMs + 8000) },
    })
  }
  const spans = side.pages
    .filter(({ blackFrames }) => !blackFrames)
    .map(({ id, atMs }) => ({
      id,
      start: seconds(atMs) - 0.075,
      end: seconds(atMs),
      minLitFraction: 0.05,
    }))
  const cards = side.pages
    .filter(({ blackFrames }) => blackFrames)
    .map(({ id, blackFrames, ink, confirmedAtMs }) => {
      const [, value, x, y] = ink.find(([kind]) => kind === 'text')
      const leading = value.match(/^\u3000*/u)[0].length
      return {
        id,
        x: x + leading * 16,
        y,
        start: seconds(native.frames[blackFrames[0]].atMs) + 0.035,
        end: seconds(confirmedAtMs) - 0.035,
      }
    })
  const nativeBindings = bindVideo(decoded, native, windows, witnesses, startedAt)
  assert(
    nativeBindings.every(({ status }) => status === 'passed'),
    JSON.stringify(nativeBindings),
  )
  for (const card of cards) {
    const result = await checkBlackoutNarrationColor(recording, card, palette.colors[0x2d], {
      minimumInk,
    })
    assert.equal(result.status, 'passed', JSON.stringify({ engine: side.engine, card, result }))
  }
  originalChecks.set(side.engine, { native, windows, witnesses, startedAt, cards })
  Object.assign(side, {
    recording,
    recordingSha256,
    cadence,
    spans,
    anchor: Math.max(0, seconds(startAtMs)),
    lastSeconds: decoded.at(-1).seconds,
    nativeBindings,
  })
}

await publishWorldDialogueSplit(
  comparison,
  output,
  receipt,
  async (side, clip, trim, panel) => {
    const { native, windows, witnesses, startedAt, cards } = originalChecks.get(side.engine)
    const decoded = await decodeSceneHandoff(clip, panel)
    return [
      ...bindVideo(decoded, native, windows, witnesses, startedAt, trim),
      ...(await Promise.all(
        cards.map(async (card) => ({
          id: card.id,
          ...(await checkBlackoutNarrationColor(clip, card, palette.colors[0x2d], {
            trim,
            panel,
            minimumInk,
          })),
        })),
      )),
    ]
  },
  { frameRate: 120 },
)
