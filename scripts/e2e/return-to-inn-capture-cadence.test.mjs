import assert from 'node:assert/strict'
import test from 'node:test'
import { inspectCaptureHolds, returnCaptureCadence } from './return-to-inn-capture-cadence.mjs'

function capture(longGaps = 0) {
  // A continuous cut can start at a nonzero capture number and reuse a paint.
  const frames = Array.from({ length: 10 }, (_, id) => ({ id, world: 0 }))
  let atMs = 0
  const media = Array.from({ length: 11 }, (_, i) => {
    if (i) atMs += i <= longGaps ? 101 : 100
    return { captureFrame: 62 + i, native: Math.max(0, i - 1), atMs }
  })
  return { frames, media, worlds: [{ scene: 's019' }] }
}

test('one slow submission among ten gaps passes, while the second moves p90 past a walk beat', () => {
  const one = returnCaptureCadence(capture(1), ['s019'])
  assert.equal(one.status, 'passed')
  assert.equal(one.visits[0].p90GapMs, 100)
  const two = returnCaptureCadence(capture(2), ['s019'])
  assert.equal(two.status, 'rejected')
  assert.equal(two.findings[0].p90GapMs, 101)
})

test('a plausible cadence cannot certify a reused capture number or a reversed native paint', () => {
  const duplicate = capture()
  duplicate.media[3].captureFrame = duplicate.media[2].captureFrame
  assert.throws(() => returnCaptureCadence(duplicate, ['s019']), /capture frame/)
  const rewind = capture()
  rewind.media[4].native = 1
  assert.throws(() => returnCaptureCadence(rewind, ['s019']), /native/)
})

test('a missing world is allowed across a fade, but an unresolved world index is not', () => {
  const data = capture()
  data.media.push({ captureFrame: 73, native: 10, atMs: 1100 })
  data.frames.push({ id: 10, world: null })
  assert.equal(returnCaptureCadence(data, ['s019']).status, 'passed')
  data.frames[10].world = 1
  assert.throws(() => returnCaptureCadence(data, ['s019']), /world/)
})

test('a long capture hold can coalesce endpoint images but cannot hide another pose', () => {
  const data = capture()
  data.frames.forEach((frame, i) => {
    frame.pixels = i < 9 ? 1 : 2
  })
  data.media.forEach((sample) => {
    sample.pixels = data.frames[sample.native].pixels
  })
  data.media[9].native = 7
  data.media[10].atMs = 1050
  assert.equal(returnCaptureCadence(data, ['s019']).status, 'passed')
  assert.deepEqual(inspectCaptureHolds(data), [{ atMs: 1050, gapMs: 150, from: 7, to: 9 }])
  data.frames[8].pixels = 3
  assert.throws(() => inspectCaptureHolds(data), /lost native frame 8/)
})
