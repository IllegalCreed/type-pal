import assert from 'node:assert/strict'
import { inspectCaptureHolds } from './return-to-inn-capture-cadence.mjs'
import { lumaDistance } from './scene-handoff.mjs'

// A standalone dialogue capture starts at zero and samples only the canvas.
// A continuous cut can instead start partway through the recorder's sequence.
export function assertDialogueCapture(presentation, canvasFrames) {
  const { media, frames, pixels } = presentation
  assert(media.length >= 2 && media.length === canvasFrames, 'capture submission count')
  let lastTime = -1
  let lastPaint = -1
  for (const [index, { captureFrame, native, atMs, pixels: picture }] of media.entries()) {
    assert.equal(captureFrame, index, 'capture sequence')
    const paint = frames[native]
    assert(
      Number.isSafeInteger(native) && native >= 0 && native >= lastPaint && paint?.id === native,
      'missing or reversed native paint',
    )
    // The frame being copied must already have been drawn. performance.now()
    // can round two successive operations to the same value.
    const next = frames[native + 1]
    assert(
      Number.isFinite(atMs) &&
        atMs > lastTime &&
        paint.atMs <= atMs &&
        (!next || atMs <= next.atMs),
      'capture outside native paint interval',
    )
    assert(picture === paint.pixels && pixels[picture], 'capture pixels differ from native paint')
    lastPaint = native
    lastTime = atMs
  }
  inspectCaptureHolds(presentation)
}

// Match one submitted picture in the source or trimmed panel. A continuous
// transition still needs bindSceneHandoffVideo for every decoded frame.
export function bindDialoguePictures(decoded, witnesses, trim) {
  return witnesses.map(({ id, seconds, pixels }) => {
    const expected = Buffer.from(pixels, 'base64')
    const error = decoded
      .filter((row) => Math.abs(row.seconds - seconds + trim) <= 0.085)
      .reduce((best, row) => Math.min(best, lumaDistance(expected, row.luma)), Infinity)
    return { id, seconds, error, status: error <= 8 ? 'passed' : 'missing-native-witness' }
  })
}
