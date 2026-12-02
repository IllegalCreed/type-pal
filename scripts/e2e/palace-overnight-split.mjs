import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { blackoutNarrationIp, checkBlackoutNarrationColor } from './palace-overnight-color.mjs'
import { comparePalaceOvernight, readPalacePresentation } from './palace-overnight-compare.mjs'
import { bindSceneHandoffVideo, decodeSceneHandoff } from './scene-handoff.mjs'
import { publishWorldDialogueSplit } from './world-dialogue-review.mjs'

const [game, reforge, output, receipt] = process.argv.slice(2).map((name) => resolve(name))
assert(
  game && reforge && output && receipt,
  'usage: palace-overnight-split GAME_REPORT REFORGE_REPORT OUTPUT RECEIPT',
)

const proof = await comparePalaceOvernight(game, reforge)
assert.equal(
  proof.status,
  'passed',
  '011 must pass the two native presentations before publication',
)

const observations = new Map()
const reports = [game, reforge]
for (const [index, side] of proof.recordings.entries()) {
  const { report, presentation } = await readPalacePresentation(reports[index], side.engine)
  assert.equal(report.profile, 'capture')
  assert.equal(report.media.status, 'passed')
  assert.equal(report.media.semanticEnd.event, 'morning-control-returned')
  assert.equal(presentation.media.length, side.mediaFrames)
  const recording = resolve(dirname(reports[index]), basename(report.media.video.path))
  assert.equal(sha256(await readFile(recording)), report.media.video.sha256)
  const startClock = report.media.browser.startedAt
  const anchor = (report.storyBounds.startAtMs - startClock) / 1000
  assert(Number.isFinite(anchor) && anchor >= 0)
  const recordedFrames = presentation.media.map(({ atMs, captureFrame, pixels }) => ({
    atMs,
    captureFrame,
    luma: presentation.pixels[pixels],
  }))
  const frames = await decodeSceneHandoff(recording)
  const windows = side.reveals.map(({ from, through }, i) => {
    const source = presentation.frames[from]
    const target = presentation.frames[through]
    assert(source && target)
    return {
      phase: ['wedding-room', 'morning', 'return-to-palace-door'][i],
      source: { atMs: source.atMs - 180 },
      firstTargetDialogue: { atMs: target.atMs + 360 },
    }
  })
  const terminal = recordedFrames.at(-1).atMs
  windows.push({
    phase: 'terminal-control',
    source: { atMs: terminal - 420 },
    firstTargetDialogue: { atMs: terminal },
  })
  const native = windows.map((window) => ({
    phase: window.phase,
    ...bindSceneHandoffVideo(frames, recordedFrames, window, startClock),
  }))
  assert(
    native.every(({ status }) => status === 'passed'),
    JSON.stringify(native),
  )
  observations.set(side.engine, { startClock, recordedFrames, windows, native })
  const openings = side.cues.filter(
    ({ start, rows }) => start >= 0 && rows[0].ip !== blackoutNarrationIp,
  )
  assert(openings.length > 0)
  side.spans = openings.map(({ start, rows }) => {
    const time = (presentation.frames[start].atMs - startClock) / 1000
    return { id: rows[0].id, start: time, end: time + 0.1, minLitFraction: 0.08 }
  })
  Object.assign(side, {
    recording,
    recordingSha256: report.media.video.sha256,
    anchor,
    lastSeconds: frames.at(-1).seconds,
    native,
  })
}

await publishWorldDialogueSplit(proof, output, receipt, async (source, clip, trim, panel) => {
  const frames = await decodeSceneHandoff(clip, panel)
  const { recordedFrames, startClock, windows } = observations.get(source.engine)
  const checks = windows.map((window) => ({
    phase: window.phase,
    ...bindSceneHandoffVideo(frames, recordedFrames, window, startClock, trim),
  }))
  const { window, color } = source.blackoutNarration
  checks.push({
    phase: 'blackout-narration-color',
    ...(await checkBlackoutNarrationColor(clip, window, color.expected, { trim, panel })),
  })
  return checks
})
