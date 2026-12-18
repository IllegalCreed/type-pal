import assert from 'node:assert/strict'
import test from 'node:test'
import { checkControlVideo, decodedPaints, journeyWindows } from './story-video-windows.mjs'

test('a twenty millisecond remainder keeps the final control pose in a full proof window', () => {
  const windows = journeyWindows({ startAtMs: 0, endAtMs: 8165 }, 'story')
  assert.deepEqual(
    windows.map((w) => [w.source.atMs, w.firstTargetDialogue.atMs]),
    [
      [80, 4090],
      [4090, 8100],
    ],
  )
  const field = Buffer.alloc(64 * 40, 42)
  const control = Buffer.alloc(64 * 40, 130)
  const frames = Array.from({ length: 499 }, (_, i) => ({
    seconds: i / 60,
    luma: i / 60 >= 8.15 ? control : field,
  }))
  const evidence = {
    windows,
    samples: decodedPaints(frames, 0),
    startClock: 0,
    witnesses: [{ id: 'inn-door-control', atMs: 8165, luma: control }],
  }
  const inspect = () => checkControlVideo(frames, evidence)
  const checks = inspect()
  assert.deepEqual(
    checks.map((c) => c.status),
    ['passed', 'passed', 'passed', 'passed'],
  )
  assert.equal(checks.at(-1).error, 0)
  frames.at(-1).luma = field
  assert.throws(inspect, /does not hold inn-door-control/)
})
