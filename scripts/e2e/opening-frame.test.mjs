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

test('pixel reader hashes actual RGBA and does not mutate the supplied pixels', async () => {
  const data = new Uint8ClampedArray([0, 0, 0, 255, 10, 20, 30, 255])
  const original = data.slice()
  const document = {
    querySelectorAll: () => [
      { width: 2, height: 1, getContext: () => ({ getImageData: () => ({ data }) }) },
    ],
  }
  const read = new Function('document', 'crypto', `return (${readOpeningFrame.toString()})();`)
  const frame = await read(document, globalThis.crypto)
  assert.equal(frame.nonBlack, 1)
  assert.equal(frame.sha256, createHash('sha256').update(original).digest('hex'))
  assert.deepEqual(data, original)
  data[4] = 11
  assert.notEqual((await read(document, globalThis.crypto)).sha256, frame.sha256)
})
