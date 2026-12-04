import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { compareInnRescue } from './inn-rescue-compare.mjs'
import { INN_RESCUE_SCENES, INN_RESCUE_START } from './inn-rescue-route.mjs'
import { returnCaptureCadence } from './return-to-inn-capture-cadence.mjs'
import { bindSceneHandoffVideo, decodeSceneHandoff } from './scene-handoff.mjs'
import { publishWorldDialogueSplit } from './world-dialogue-review.mjs'

function bindWindows(frames, samples, windows, startClock, trim = 0) {
  return windows.map((window) => ({
    id: window.id,
    ...bindSceneHandoffVideo(frames, samples, window, startClock, trim),
  }))
}

function verifyCaptureSubmissions(presentation, cadence) {
  const { frames, media } = presentation
  const longerHolds = []
  for (const [index, current] of media.entries()) {
    if (!index) continue
    const previous = media[index - 1]
    const gapMs = current.atMs - previous.atMs
    assert(
      current.captureFrame === previous.captureFrame + 1 && current.native >= previous.native,
      `capture submissions out of order at frame ${current.captureFrame}`,
    )
    const skipped = frames
      .slice(previous.native + 1, current.native)
      .find(({ pixels }) => pixels !== previous.pixels && pixels !== current.pixels)
    assert(!skipped, `capture lost native frame ${skipped?.id} inside a ${gapMs} ms gap`)
    if (gapMs >= 150)
      longerHolds.push({ atMs: current.atMs, gapMs, from: previous.native, to: current.native })
  }
  return { ...cadence, longerHolds }
}

function lumaError(expected, actual) {
  let difference = 0
  for (const [index, pixel] of expected.entries()) difference += Math.abs(pixel - actual[index])
  return difference / expected.length
}

function criticalFrames(decoded, samples, side, startClock, trim = 0) {
  return samples.map(({ id, atMs, luma }) => {
    const seconds = (atMs - startClock) / 1000 - trim
    const raw = Buffer.from(luma, 'base64')
    assert.equal(raw.length, 2560)
    let best = Infinity
    let bestSeconds
    for (const frame of decoded) {
      if (Math.abs(frame.seconds - seconds) > 0.085) continue
      const error = lumaError(raw, frame.luma)
      if (error < best) {
        best = error
        bestSeconds = frame.seconds
      }
    }
    assert(best <= 8, `${side.engine}: ${id} missing at ${seconds.toFixed(3)}s (error ${best})`)
    return { id, seconds, decodedSeconds: bestSeconds, error: best, status: 'passed' }
  })
}

function encodedLastFrame(decoded, terminal, engine) {
  const last = decoded.at(-1)
  const error = lumaError(Buffer.from(terminal.luma, 'base64'), last.luma)
  assert(error <= 8, `${engine}: the clip ends before actual free control (error ${error})`)
  return { id: 'last-frame-at-control', decodedSeconds: last.seconds, error, status: 'passed' }
}

const [mode, ...paths] = process.argv.slice(2)
assert(
  ['story', 'stairs'].includes(mode) && paths.length === 4,
  'expected story|stairs and Game capture, Reforge capture, split MP4, receipt',
)
const [game, reforge, output, receipt] = paths.map((path) => resolve(path))
const comparison = await compareInnRescue(game, reforge, mode)
assert.equal(comparison.status, 'passed', JSON.stringify(comparison.comparison.findings))
const checked = new Map()
for (const [index, side] of comparison.recordings.entries()) {
  const path = [game, reforge][index]
  const directory = dirname(path)
  const report = JSON.parse(await readFile(path, 'utf8'))
  assert.equal(report.profile, 'capture')
  assert.equal(report.media.status, 'passed')
  assert.equal(report.media.browser.cleanup.complete, true)
  const expectedEnd = continuousGrid(report.endWorld.position, side.engine)
  assert.equal(report.media.semanticStart.event, '017-controllable-inn-door')
  assert.equal(
    report.media.semanticEnd.event,
    mode === 'story' ? 'after-battle-control' : 'guard-refusal',
  )
  assert.deepEqual(
    [report.media.semanticStart.scene, report.media.semanticStart.grid],
    [INN_RESCUE_START.scene, INN_RESCUE_START.position],
  )
  assert.deepEqual(
    [report.media.semanticEnd.scene, report.media.semanticEnd.grid],
    [report.endWorld.scene, expectedEnd],
  )
  assert.equal(report.endWorld.controlReturned, true)
  const { value: presentation, binding } = await readEvidenceArtifact(
    directory,
    report.presentation,
  )
  assert.equal(binding.status, 'verified')
  const scenes = mode === 'stairs' ? INN_RESCUE_SCENES.slice(0, 2) : INN_RESCUE_SCENES
  const cadence = returnCaptureCadence(presentation, scenes)
  assert.equal(cadence.status, 'passed', JSON.stringify(cadence.findings))
  const recording = resolve(directory, basename(report.media.video.path))
  const recordingSha256 = report.media.video.sha256
  assert.equal(sha256(await readFile(recording)), recordingSha256)
  const native = await decodeSceneHandoff(recording)
  const startClock = report.media.browser.startedAt
  const { startAtMs, endAtMs } = report.storyBounds
  const seconds = (atMs) => (atMs - startClock) / 1000
  const anchor = seconds(startAtMs)
  assert(Number.isFinite(anchor) && anchor >= 0)
  const windows = [
    {
      id: 'whole-journey',
      source: { atMs: startAtMs + 80 },
      firstTargetDialogue: { atMs: endAtMs - 65 },
    },
    ...[...side.handoffs, ...(side.combat ? [side.combat] : [])].map((window) => ({
      id: window.id,
      source: { atMs: Math.max(startAtMs, window.source.atMs - 360) },
      firstTargetDialogue: { atMs: Math.min(endAtMs, window.firstTargetDialogue.atMs + 360) },
    })),
  ]
  const samples = presentation.media.map(({ atMs, captureFrame, pixels }) => ({
    atMs,
    captureFrame,
    luma: presentation.pixels[pixels],
  }))
  const critical = [
    ...side.handoffs.map(({ id, firstVisible }) => [id, firstVisible.frame]),
    ...side.pages.map(({ ids, frame }) => [ids[0], frame]),
    ...Object.entries(side.motion).flatMap(([stage, tracks]) =>
      Object.entries(tracks).flatMap(([actor, beats]) =>
        beats.map(({ frame }, index) => [`${stage}/${actor}/${index}`, frame]),
      ),
    ),
    ...(side.combat
      ? [
          ['first-active-battle', side.combat.firstFight],
          ['battle-entry-source', side.combat.source.frame],
          ...side.combat.settlements.map(({ index, frame }) => [`victory-page-${index}`, frame]),
          ['first-lit-world-after-battle', side.combat.firstTargetDialogue.frame],
        ]
      : []),
    ['first-control', side.terminal.frame],
  ].map(([id, index]) => {
    const row = presentation.frames[index]
    assert(row, `missing native ${id} frame`)
    return { id, atMs: row.atMs, luma: presentation.pixels[row.pixels] }
  })
  const nativeBindings = [
    ...bindWindows(native, samples, windows, startClock),
    ...criticalFrames(native, critical, side, startClock),
    encodedLastFrame(native, critical.at(-1), side.engine),
  ]
  assert(
    nativeBindings.every(({ status }) => status === 'passed'),
    JSON.stringify(nativeBindings),
  )
  checked.set(side.engine, {
    windows,
    critical,
    encoded: native.map(({ seconds: at, luma }, captureFrame) => ({
      atMs: startClock + at * 1000,
      captureFrame,
      luma: luma.toString('base64'),
    })),
  })
  Object.assign(side, {
    recording,
    recordingSha256,
    startClock,
    anchor,
    lastSeconds: native.at(-1).seconds,
    nativeBindings,
    cadence: verifyCaptureSubmissions(presentation, cadence),
    spans: side.pages.map(({ ids, atMs }) => ({
      id: ids[0],
      start: seconds(atMs) + 0.04,
      end: seconds(atMs) + 0.17,
      minLitFraction: 0.06,
    })),
  })
}

await publishWorldDialogueSplit(
  comparison,
  output,
  receipt,
  async (side, video, trim, panel) => {
    const { windows, encoded, critical } = checked.get(side.engine)
    const decoded = await decodeSceneHandoff(video, panel)
    return [
      ...bindWindows(decoded, encoded, windows, side.startClock, trim),
      ...criticalFrames(decoded, critical, side, side.startClock, trim),
      encodedLastFrame(decoded, critical.at(-1), side.engine),
    ]
  },
  // A native reward page occupies 15 ms, shorter than a single 60 Hz output interval.
  { frameRate: 120 },
)
