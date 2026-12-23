import assert from 'node:assert/strict'
import test from 'node:test'
import { chapterPictureWindow } from './continuous-media-probe.mjs'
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
