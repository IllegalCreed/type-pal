import assert from 'node:assert/strict'
import test from 'node:test'
import { checkControlVideo, journeyWindows } from './story-video-windows.mjs'

test('a twenty millisecond remainder keeps the final control pose in a full proof window', () => {
  const windows = journeyWindows({ startAtMs: 0, endAtMs: 8165 }, 'story')
  assert.deepEqual(
    windows.map((w) => [w.source.atMs, w.firstTargetDialogue.atMs]),
    [
      [80, 4090],
      [4090, 8100],
    ],
  )
  // The observer submits at 30 Hz. Decode at 60 Hz with a small luma
  // shift, so comparing the decoded stream with itself cannot pass.
  const samples = Array.from({ length: 250 }, (_, captureFrame) => ({
    atMs: (captureFrame * 1000) / 30,
    captureFrame,
    luma: Buffer.alloc(64 * 40, captureFrame < 245 ? 42 : 130).toString('base64'),
  }))
  const field = Buffer.alloc(64 * 40, 41)
  const control = Buffer.alloc(64 * 40, 126)
  const frames = Array.from({ length: 499 }, (_, i) => ({
    seconds: i / 60,
    luma: i / 60 >= 8.15 ? control : field,
  }))
  const evidence = {
    windows,
    samples,
    startClock: 0,
    witnesses: [{ id: 'inn-door-control', atMs: 8165, luma: Buffer.alloc(64 * 40, 130) }],
  }
  const inspect = () => checkControlVideo(frames, evidence)
  const checks = inspect()
  assert.deepEqual(
    checks.map((c) => c.status),
    ['passed', 'passed', 'passed', 'passed'],
  )
  assert.deepEqual(
    checks.slice(0, 2).map((c) => c.maximumError),
    [1, 1],
  )
  assert.equal(checks.at(-1).error, 4)
  frames.at(-1).luma = field
  assert.throws(inspect, /does not hold inn-door-control/)
})
