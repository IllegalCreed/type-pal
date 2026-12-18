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
  assert.deepEqual(side.witnesses.at(-1), {
    id: 'inn-door-control',
    frame: report.markers.end.frameId,
  })
  assert(side.handoffs.length >= 6 && side.pages.length === 8 && side.witnesses.length >= 14)
  const witnesses = [
    { id: 'graveyard-control', frame: report.markers.start.frameId },
    ...side.witnesses,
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
    checkControlVideo(await decodeSceneHandoff(clip, panel), framesByEngine.get(engine), trim),
  { frameRate: 120 },
)
