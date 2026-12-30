import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkWorldDialoguePixels } from './world-dialogue-pixels.mjs'

const window = { start: 0.075, end: 0.244, minLitFraction: 0.3 }
const complete = [0, 0.06, 0.12, 0.18, 0.24, 0.3].map((seconds) => ({
  seconds,
  litFraction: seconds === 0 || seconds === 0.3 ? 0 : 0.92,
}))

test('a single frame covered by the curtain fails inside the spoken window', () => {
  assert.equal(checkWorldDialoguePixels(complete, window).status, 'passed')
  const blackFrame = complete.map((frame) =>
    frame.seconds === 0.12 ? { ...frame, litFraction: 0 } : frame,
  )
  const result = checkWorldDialoguePixels(blackFrame, window)
  assert.equal(result.status, 'background-hidden')
  assert.deepEqual(result.firstDarkFrame, { seconds: 0.12, litFraction: 0 })
})

test('the frame already displayed at the first syllable counts, and missing coverage fails', () => {
  const blackStart = complete.map((frame) =>
    frame.seconds < window.start ? { ...frame, litFraction: 0 } : frame,
  )
  assert.equal(checkWorldDialoguePixels(blackStart, window).firstDarkFrame.seconds, 0.06)
  assert.equal(checkWorldDialoguePixels(complete.slice(2), window).status, 'missing-frames')
  assert.equal(checkWorldDialoguePixels(complete.slice(0, -1), window).status, 'missing-frames')
  const gap = checkWorldDialoguePixels([complete[1], complete[4], complete[5]], window)
  assert.equal(gap.status, 'missing-frames')
  assert.equal(gap.firstGapAt, 0.24)
})

test('a dark movie can have an off-center subject, but every frame still needs a picture', () => {
  const movie = complete.map(({ seconds }) => ({
    seconds,
    litFraction: 0,
    pictureLitFraction: 0.14,
  }))
  const span = { ...window, sample: 'picture', minLitFraction: 0.1 }
  assert.equal(checkWorldDialoguePixels(movie, span).status, 'passed')
  const hidden = movie.map((frame) =>
    frame.seconds === 0.12 ? { ...frame, pictureLitFraction: 0 } : frame,
  )
  const result = checkWorldDialoguePixels(hidden, span)
  assert.equal(result.status, 'background-hidden')
  assert.equal(result.firstDarkFrame.seconds, 0.12)
})

test('梦境只在两名角色、床和当页字幕都在黑底上时放行，单帧漏人也拒绝', async () => {
  const { checkDreamFrames, dreamPixels } = await import('./shushan-split.mjs')
  const spans = ['dlg.9827', 'dlg.9829', 'dlg.9831', 'dlg.9832.v-a4e078f7'].map((id, i) => ({
    id,
    start: i + 1.04,
    end: i + 1.17,
  }))
  // Four decoded masks at 80 × 50. The text alone is bright enough to
  // hide the loss of a sprite from a whole-picture brightness check.
  const pictures = spans.map((_, i) => {
    const frame = new Uint8Array(80 * 50)
    const fill = (x, y, w, h) => {
      for (let j = y; j < y + h; j++) frame.fill(180, j * 80 + x, j * 80 + x + w)
    }
    fill(28, 21, 2, 10)
    fill(42, 30, 5, 3)
    fill(45, 33, 6, 3)
    fill(37, 37, 21, 6)
    fill(46, 32, 11, 5)
    if (i === 1) fill(15, 32, 18, 4)
    else fill(11, 6, [34, 0, 5, 14][i], 6)
    return frame
  })
  const frames = pictures.flatMap((frame, i) =>
    [0, 0.075, 0.15, 0.225].map((t) => ({ seconds: i + t, ...dreamPixels(frame) })),
  )
  assert.deepEqual(
    checkDreamFrames(frames, spans, 1).map((s) => s.checkedFrames),
    [3, 3, 3, 3],
  )
  const check = (i, pixels) => {
    const copy = frames.slice()
    copy[4 * i + 1] = { ...copy[4 * i + 1], ...dreamPixels(pixels) }
    checkDreamFrames(copy, spans, 1)
  }
  const missing = pictures[0].slice()
  for (let y = 20; y < 31; y++) missing.fill(0, y * 80 + 26, y * 80 + 32)
  assert.throws(() => check(0, missing), /missing Yueru/)
  assert.throws(() => check(0, pictures[0].slice().fill(0, 37 * 80)), /missing Xiaoyao or bed/)
  assert.throws(() => check(1, pictures[2]), /caption/)
  assert.throws(() => check(2, pictures[2].slice().fill(255, 3, 6)), /unexpected scenery/)
})
