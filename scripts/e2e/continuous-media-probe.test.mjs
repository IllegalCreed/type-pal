import assert from 'node:assert/strict'
import test from 'node:test'
import {
  canvasSampleError,
  chapterPictureWindow,
  nativePictureSize,
  parkedPictureWindow,
  sharedParkTail,
} from './continuous-media-probe.mjs'
import { terminalPark } from './suzhou-chapter-pauses.mjs'
import { checkWorldDialoguePixels } from './world-dialogue-pixels.mjs'

test('画布亮度采样以原图格心为准，整格平均不能掩盖一像素错位', () => {
  const frames = Buffer.alloc(2 * nativePictureSize)
  for (let i = nativePictureSize; i < frames.length; i++) {
    const x = i % 10
    frames[i] = x === 4 ? 120 : x === 5 ? 200 : 0
  }
  const mark = Buffer.alloc(32 * 20, 160)
  assert.equal(canvasSampleError(mark, frames, nativePictureSize), 0)
  assert.equal(canvasSampleError(mark, frames, 0), 160)
  assert.equal(canvasSampleError(Buffer.alloc(64 * 40), frames, nativePictureSize), 0)
  frames.copy(frames, nativePictureSize, nativePictureSize + 1)
  assert.equal(canvasSampleError(mark, frames, nativePictureSize), 60)
})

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

test('晚读画布须有原始帧覆盖，音画共同截止前须有独立送录的停稳画面', () => {
  const fragment = '096'
  const terminal = { fragment, seconds: 7, observedSeconds: 7.52, pausedMs: 2000 }
  const timing = {
    previousVideoSeconds: 7.495,
    lastSeconds: 7.511,
    videoThrough: 7.527,
    lastAudioSeconds: 7.445,
    audioThrough: 7.505,
  }
  const media = {
    marks: [{ fragment, frames: 861, activeElapsedMs: 7520 }],
    stats: { startedAt: 1000, renderedFrames: 861 },
  }
  const report = {
    fragment,
    markers: { end: { frameId: 0, atMs: 9960 } },
    framePark: { native: { requestedAt: 10000, boundary: { renderId: 0, fragment } } },
  }
  const frame = { painted: true, pixels: 0, world: 1, effects: { battle: false } }
  const film = {
    width: 64,
    height: 40,
    pixels: [Buffer.alloc(2560, 50).toString('base64')],
    frames: [
      { ...frame, id: 0, atMs: 9960 },
      { ...frame, id: 1, atMs: 9980 },
    ],
    media: [{ captureFrame: 834, atMs: 10030, native: 1, pixels: 0 }],
  }
  const cut = (overrides = {}, sample = film) =>
    sharedParkTail(terminal, { ...timing, ...overrides }, media, report, sample)
  const stop = {
    previousVideoSeconds: 7.506,
    previousVideoThrough: 7.522,
    lastSeconds: 7.521,
    videoThrough: 7.537,
    lastAudioSeconds: 7.458,
    audioThrough: 7.518,
  }
  const early = cut(stop)
  assert.deepEqual([early.end, early.readStart, early.readEnd], [7.506, 7.506, 7.522])
  for (const previousVideoThrough of [undefined, 7.52, 7.524])
    assert.throws(() => cut({ ...stop, previousVideoThrough }), /last native picture/)
  assert.equal(cut().end, 7.495)
  assert.equal(cut({ audioThrough: 7.518 }).end, 7.511)
  assert.throws(() => cut({ videoThrough: 7.519 }), /last native picture/)
  assert.throws(() => cut({ audioThrough: 7.494 }), /missing shared audio/)
  assert.throws(() => cut({}, { ...film, media: [] }), /no submitted picture/)
  const late = { ...film.media[0], atMs: 10380 }
  assert.throws(() => cut({}, { ...film, media: [late] }), /short shared park/)
  film.frames[1].world++
  assert.throws(() => cut(), assert.AssertionError)
})
