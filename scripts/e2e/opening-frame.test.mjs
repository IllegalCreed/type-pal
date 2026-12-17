import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { openingFrameMatches, readOpeningFrame } from './opening-frame.mjs'

test('loaded state is not enough: black/partial frame and wrong room hash fail', () => {
  const end = {
    width: 320,
    height: 200,
    nonBlack: 52888,
    sha256: 'e820679e5e9c85b697d01a96dab1eb4c1b7f1951e0f1b64934b7d18209c4277f',
  }
  assert.equal(openingFrameMatches({ ...end }, end), true)
  assert.equal(openingFrameMatches({ ...end, nonBlack: 0 }, end), false)
  assert.equal(openingFrameMatches({ ...end, nonBlack: 320 }, end), false)
  assert.equal(openingFrameMatches({ ...end, sha256: 'c'.repeat(64) }, end), false)
  assert.equal(openingFrameMatches({ ...end, width: 640 }, end), false)
  assert.equal(openingFrameMatches(null, end), false)
})

test('a standalone frame needs an RGBA digest and a possible count of painted pixels', () => {
  const frame = { width: 320, height: 200, nonBlack: 12800, sha256: 'b'.repeat(64) }
  assert.equal(openingFrameMatches(frame), true)
  for (const invalid of [
    {},
    { ...frame, nonBlack: 12799 },
    { ...frame, nonBlack: 64001 },
    { ...frame, nonBlack: 12800.5 },
    { ...frame, width: '320' },
    { ...frame, height: undefined },
    { ...frame, sha256: undefined },
    { ...frame, sha256: 'bad' },
  ])
    assert.equal(openingFrameMatches(invalid), false, JSON.stringify(invalid))
})

test('a restore cannot show a different pixel count under the same RGBA digest', () => {
  const frame = { width: 320, height: 200, nonBlack: 52888, sha256: 'a'.repeat(64) }
  assert.equal(openingFrameMatches({ ...frame, nonBlack: 52889 }, frame), false)
})

test('pixel reader hashes unmodified native RGBA from a copy without reading the display context', async () => {
  const data = new Uint8ClampedArray([0, 0, 0, 255, 10, 20, 30, 255])
  const original = data.slice()
  const canvas = {
    width: 2,
    height: 1,
    getContext: () => ({
      getImageData() {
        assert.fail('readback on game canvas')
      },
    }),
  }
  const document = { querySelectorAll: () => [canvas] }
  class FrameCopy {
    constructor(width, height) {
      assert.deepEqual([width, height], [2, 1])
    }
    getContext(kind, options) {
      assert.equal(kind, '2d')
      assert.equal(options.willReadFrequently, true)
      let pixels
      return {
        drawImage(source, x, y) {
          assert.equal(source, canvas)
          assert.deepEqual([x, y], [0, 0])
          pixels = data
        },
        getImageData(x, y, width, height) {
          assert.deepEqual([x, y, width, height], [0, 0, 2, 1])
          return { data: pixels }
        },
      }
    }
  }
  const read = new Function(
    'document',
    'crypto',
    'OffscreenCanvas',
    `return (${readOpeningFrame.toString()})();`,
  )
  const frame = await read(document, globalThis.crypto, FrameCopy)
  assert.equal(frame.nonBlack, 1)
  assert.equal(frame.sha256, createHash('sha256').update(original).digest('hex'))
  assert.deepEqual(data, original)
  data[4] = 11
  assert.notEqual((await read(document, globalThis.crypto, FrameCopy)).sha256, frame.sha256)
})
