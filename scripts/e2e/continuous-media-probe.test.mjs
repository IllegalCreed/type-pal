import assert from 'node:assert/strict'
import test from 'node:test'
import { chapterPictureWindow, parkedPictureWindow } from './continuous-media-probe.mjs'
import { terminalPark } from './suzhou-chapter-pauses.mjs'
import { checkWorldDialoguePixels } from './world-dialogue-pixels.mjs'

test('a stop at the final packet verifies a complete window without any padded tail', () => {
  // Both chapter-two clocks stop between the final packet and the next 60 Hz tick.
  const end = 1802.845
  const mark = 1802.8477
  const window = chapterPictureWindow(mark, end, true)
  assert(Math.abs(window.end - window.start - 0.12) < 1e-9)
  const frames = Array.from({ length: 12 }, (_, i) => ({
    seconds: (Math.floor(end * 60) - 11 + i) / 60,
    pictureLitFraction: 0.9,
  }))
  const check = () =>
    checkWorldDialoguePixels(frames, { ...window, minLitFraction: 0.12, sample: 'picture' })
  assert.equal(check().status, 'passed')
  frames.at(-3).pictureLitFraction = 0
  assert.equal(check().status, 'background-hidden')
  assert.throws(() => chapterPictureWindow(mark, end, false), /missing chapter picture window/)
  assert.throws(() => chapterPictureWindow(mark, end - 0.02, true), /mark past recording/)
  const middle = chapterPictureWindow(12, end, false)
  assert.equal(middle.start, 11.96)
  assert.equal(middle.end, 12.08)
})

test('the parked world and a later canvas read must both be backed by native media', () => {
  const report = {
    engine: 'reforge',
    fragment: '052',
    endWorld: { scene: 's049', controlReturned: true },
    markers: { end: { frameId: 1103, atMs: 9500 } },
    storyBounds: { endAtMs: 9500 },
    framePark: {
      media: null,
      native: {
        id: '052/89455',
        requestedAt: 10000,
        document: 100,
        boundary: { fragment: '052', scene: 's049', renderId: 1103 },
        lastFrame: { engine: 'reforge', frameId: 89455, raf: 9988 },
      },
    },
  }
  const mark = { fragment: '052', document: 100, frames: 89512, atMs: 10878, activeElapsedMs: 7878 }
  const media = {
    marks: [mark],
    stats: { startedAt: 1000, finishedAt: 10885, renderedFrames: 89512 },
  }
  const timing = { lastSeconds: 7.859, lastAudioSeconds: 7.839, audioThrough: 7.899 }
  const park = terminalPark(report, media, 2000)
  assert.equal(park.seconds, 7)
  assert.equal(park.observedSeconds, 7.878)
  assert.throws(
    () => chapterPictureWindow(park.observedSeconds, timing.lastSeconds, true),
    /mark past recording/,
  )
  assert.deepEqual(parkedPictureWindow(park, timing), chapterPictureWindow(7, 7.859, true))
  assert.throws(() => parkedPictureWindow(park, { ...timing, audioThrough: 7.87 }), /unrecorded/)
  assert.throws(
    () => parkedPictureWindow(park, { ...timing, lastSeconds: 7.838 }),
    /final audio packet/,
  )
  assert.throws(() => parkedPictureWindow({ ...park, seconds: 7.75 }, timing), /short native park/)
  assert.throws(() => terminalPark(report, media, 1999), assert.AssertionError)
  report.framePark.native.boundary.renderId--
  assert.throws(() => terminalPark(report, media, 2000), assert.AssertionError)
})
