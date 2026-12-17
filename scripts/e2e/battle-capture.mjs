import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { basename, resolve } from 'node:path'
import { hashRepositoryFiles } from './evidence-dependencies.mjs'

// Match capture-local's decoded 32×20 sample. Check file hashes and canonical
// names before opening anything in ffmpeg, including a relocated recording.
function isLit(path, seconds) {
  const seek = seconds === undefined ? [] : ['-ss', String(seconds)]
  const pixels = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-nostdin',
      ...seek,
      '-i',
      path,
      '-frames:v',
      '1',
      '-vf',
      'scale=32:20',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      '-',
    ],
    { timeout: 30_000 },
  )
  assert.equal(pixels.length, 32 * 20 * 3, 'missing capture pixels')
  return pixels.some((channel) => channel > 8)
}

function checkMidpointFade(directory, media, handoff) {
  // Only an uncut battle→world transition can explain the 50% sample.
  // Require the actual black draw within 100 ms, then check the encoded
  // midpoint and two lit neighbours inside the two 600 ms fades.
  const midpoint = media.measured.duration / 2
  const sampleAt = media.browser.startedAt + midpoint * 1000
  const black = handoff.find(({ stage }) => stage === 'black')
  const ready = handoff.find(({ stage }) => stage === 'world-ready')
  const reason = 'unconfirmed recorded battle transition'
  assert(!media.timeline && media.browser.boundaryPauses.length === 0, reason)
  assert(black && ready && Math.abs(black.atMs - sampleAt) <= 100, reason)
  const { pixels } = black
  assert(
    pixels.nonBlack === 0 && pixels.opaque > 0 && pixels.opaque === pixels.width * pixels.height,
    reason,
  )
  assert(ready.pixels.nonBlack > 0, reason)
  assert(
    handoff.some(
      (draw) => draw.stage === 'fade-out' && draw.atMs < black.atMs && draw.pixels.nonBlack > 0,
    ),
    reason,
  )
  assert(
    handoff.some(
      ({ stage, atMs }) => stage === 'world-fade-in' && atMs > black.atMs && atMs < ready.atMs,
    ),
    reason,
  )
  const video = resolve(directory, 'story.mp4')
  assert.deepEqual(
    [-0.4, 0, 0.4].map((offset) => isLit(video, midpoint + offset)),
    [true, false, true],
    'recorded fade pixels',
  )
}

// The caller owns the scenario, start and end states. Verify the recording as archived
// beside the report even when its original capture directory no longer exists.
export async function checkBattleCapture(directory, report, start, end, handoff) {
  const { media } = report
  assert.equal(media?.status, 'passed', 'missing successful capture')
  assert.equal(media.kind, 'local-fragment-capture')
  assert.equal(media.engine, report.engine, 'capture engine')
  assert.equal(media.revision, report.revision, 'capture revision')
  assert.equal(media.fragment, report.fragment, 'capture fragment')
  assert.deepEqual(media.input, report.predecessor, 'capture input')
  assert.deepEqual(media.sources, report.hashes, 'capture sources')
  assert.deepEqual(media.semanticStart, start, 'capture start')
  assert.deepEqual(media.semanticEnd, end, 'capture end')
  assert.equal(media.frames.length, 3)
  const copies = [
    ['story.webm', media.native],
    ['story.mp4', media.video],
  ]
  for (const [index, frame] of media.frames.entries()) {
    if (index !== 1 || !handoff) assert.equal(frame.nonBlack, true, 'empty capture frame')
    copies.push([`story-frame-${index + 1}.png`, frame])
  }
  const hashes = await hashRepositoryFiles(
    directory,
    copies.map(([name]) => name),
  )
  for (const [name, file] of copies) {
    assert.equal(basename(file.path), name)
    assert.equal(hashes[name], file.sha256, `capture bytes changed: ${name}`)
  }
  for (const [index, frame] of media.frames.entries()) {
    const path = resolve(directory, `story-frame-${index + 1}.png`)
    assert.equal(isLit(path), frame.nonBlack, 'capture frame flag')
  }
  if (!media.frames[1].nonBlack) checkMidpointFade(directory, media, handoff)
}
