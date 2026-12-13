import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { compareInnDoorReturn } from './inn-door-return-compare.mjs'
import {
  INN_DOOR_RETURN_END,
  INN_DOOR_RETURN_SCENES,
  INN_DOOR_RETURN_START,
} from './inn-door-return-route.mjs'
import { returnCaptureCadence } from './return-to-inn-capture-cadence.mjs'
import { bindSceneHandoffVideo, decodeSceneHandoff } from './scene-handoff.mjs'
import { publishWorldDialogueSplit } from './world-dialogue-review.mjs'

function assertEveryDistinctDraw({ frames, media }) {
  for (const [index, sample] of media.entries()) {
    if (!index) continue
    const before = media[index - 1]
    assert.equal(sample.captureFrame, before.captureFrame + 1)
    assert(sample.native >= before.native, 'capture went backward in the native paint sequence')
    const missed = frames
      .slice(before.native + 1, sample.native)
      .find(({ pixels }) => pixels !== before.pixels && pixels !== sample.pixels)
    assert(!missed, `capture skipped a distinct native paint ${missed?.id}`)
  }
}

function distance(left, right) {
  assert.equal(left.length, right.length)
  let difference = 0
  for (const [index, pixel] of left.entries()) difference += Math.abs(pixel - right[index])
  return difference / left.length
}

function checkDecoded(decoded, { witnesses, windows, samples, startClock }, trim = 0) {
  const parts = windows.map((window) => ({
    id: window.id,
    ...bindSceneHandoffVideo(decoded, samples, window, startClock, trim),
  }))
  for (const { id, atMs, luma } of witnesses) {
    const seconds = (atMs - startClock) / 1000 - trim
    const nearest = decoded
      .filter((frame) => Math.abs(frame.seconds - seconds) <= 0.085)
      .map((frame) => ({ seconds: frame.seconds, error: distance(luma, frame.luma) }))
      .sort((a, b) => a.error - b.error)[0]
    assert(nearest && nearest.error <= 8, `missing ${id} at ${seconds.toFixed(3)}s`)
    parts.push({ id, seconds, nearest, status: 'passed' })
  }
  const terminal = witnesses.at(-1)
  assert.equal(terminal.id, 'inn-door-control')
  const last = decoded.at(-1)
  assert(last.seconds >= (terminal.atMs - startClock) / 1000 - trim + 0.1)
  const error = distance(terminal.luma, last.luma)
  assert(error <= 8, 'the recording does not hold the actual final inn-door frame')
  return [...parts, { id: 'terminal-hold', error, status: 'passed' }]
}

const paths = process.argv.slice(2).map((path) => resolve(path))
assert.equal(paths.length, 6, 'expected two formal reports, two capture reports, MP4 and receipt')
const [gameVerify, reforgeVerify, gameCapture, reforgeCapture, output, receipt] = paths
const formal = await compareInnDoorReturn(gameVerify, reforgeVerify)
const comparison = await compareInnDoorReturn(gameCapture, reforgeCapture)
for (const result of [formal, comparison]) {
  assert.equal(result.status, 'passed', JSON.stringify(result.findings))
  assert.deepEqual(result.sourceChanges, [])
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
  for (const name of [
    '021-presentation.json',
    '021-trace.json',
    '021-fresh-trace.json',
    '021-escape.json',
  ]) {
    const find = (run) => run.originals.find(({ path }) => basename(path) === name)
    const native = find(side)
    const formalRaw = find(verify)
    assert(native && formalRaw, `missing independent ${name}`)
    assert.notEqual(native.sha256, formalRaw.sha256)
  }

  const directory = dirname(side.report)
  const report = JSON.parse(await readFile(side.report, 'utf8'))
  assert.equal(report.media.status, 'passed')
  assert.equal(report.media.browser.cleanup.complete, true)
  assert.deepEqual(
    [
      report.media.semanticStart.event,
      report.media.semanticStart.scene,
      report.media.semanticStart.grid,
    ],
    ['graveyard-control', INN_DOOR_RETURN_START.scene, INN_DOOR_RETURN_START.position],
  )
  assert.deepEqual(
    [report.media.semanticEnd.event, report.media.semanticEnd.scene, report.media.semanticEnd.grid],
    ['inn-door-control', INN_DOOR_RETURN_END.scene, INN_DOOR_RETURN_END.position],
  )

  const { value: presentation, binding } = await readEvidenceArtifact(
    directory,
    report.presentation,
  )
  assert.equal(binding.status, 'verified')
  const cadence = returnCaptureCadence(presentation, INN_DOOR_RETURN_SCENES)
  assert.equal(cadence.status, 'passed', JSON.stringify(cadence.findings))
  assertEveryDistinctDraw(presentation)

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
  const witnesses = [
    { id: 'graveyard-control', frame: report.markers.start.frameId },
    ...side.witnesses,
    { id: 'inn-door-control', frame: report.markers.end.frameId },
  ].map(({ id, frame }) => {
    const row = presentation.frames[frame]
    assert(row, `missing native paint for ${id}`)
    const luma = Buffer.from(presentation.pixels[row.pixels], 'base64')
    assert.equal(luma.length, 2560)
    return { id, atMs: row.atMs, luma }
  })
  assert(side.handoffs.length >= 6 && side.pages.length === 8 && witnesses.length >= 16)
  const samples = presentation.media.map(({ atMs, captureFrame, pixels }) => ({
    atMs,
    captureFrame,
    luma: presentation.pixels[pixels],
  }))
  const nativeBindings = checkDecoded(decoded, { windows, witnesses, samples, startClock })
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
  const readable = [...side.pages, ...side.encounters.flatMap(({ pages }) => pages)].sort(
    (a, b) => a.atMs - b.atMs,
  )
  Object.assign(side, {
    recording,
    recordingSha256,
    anchor,
    cadence,
    nativeBindings,
    lastSeconds: decoded.at(-1).seconds,
    spans: readable.map(({ ids, atMs }) => ({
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
    checkDecoded(await decodeSceneHandoff(clip, panel), framesByEngine.get(engine), trim),
  { frameRate: 120 },
)
