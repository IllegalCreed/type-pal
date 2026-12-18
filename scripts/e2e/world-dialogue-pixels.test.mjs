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
