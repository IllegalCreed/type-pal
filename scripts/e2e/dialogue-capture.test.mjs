import assert from 'node:assert/strict'
import test from 'node:test'
import { assertDialogueCapture, bindDialoguePictures } from './dialogue-capture.mjs'

test('the first two capture samples can share one paint but cannot borrow the next picture', () => {
  // First two Game paints in the departure pharmacy capture, rounded to milliseconds.
  const frames = [
    { id: 0, atMs: 3655, pixels: 0 },
    { id: 1, atMs: 3738, pixels: 1 },
  ]
  const media = [
    { captureFrame: 0, atMs: 3682, native: 0, pixels: 0 },
    { captureFrame: 1, atMs: 3685, native: 0, pixels: 0 },
  ]
  const pixels = [80, 100].map((value) => Buffer.alloc(64 * 40, value).toString('base64'))
  assertDialogueCapture({ media, frames, pixels }, 2)
  media[0].pixels = 1
  assert.throws(() => assertDialogueCapture({ media, frames, pixels }, 2), /capture pixels/)
})

test('the split panel must still show the original dialogue at the trimmed time', () => {
  const pixels = Buffer.alloc(64 * 40, 100).toString('base64')
  const witness = { id: 'dlg.1203', seconds: 2, pixels }
  const decoded = [
    { seconds: 1.6, luma: Buffer.alloc(64 * 40, 108) },
    { seconds: 2, luma: Buffer.alloc(64 * 40, 100) },
  ]
  const [match] = bindDialoguePictures(decoded, [witness], 0.4)
  assert.deepEqual(match, { id: 'dlg.1203', seconds: 2, error: 8, status: 'passed' })
  decoded[0].luma.fill(109)
  const [mismatch] = bindDialoguePictures(decoded, [witness], 0.4)
  assert.equal(mismatch.status, 'missing-native-witness')
})
