import assert from 'node:assert/strict'
import test from 'node:test'
import { inspectDraws } from './story-world-frames.mjs'

// A 2×1 sprite and a 1×2 sprite can have identical linear buffers. The
// recorder stores the dimensions both in the draw and in its resource.
async function compareSprite(original, width, height) {
  const resource = {
    order: 7,
    kind: 'sprite-frame',
    atMs: 10,
    width,
    height,
    pixels: [0, 17],
    opaque: [0, 1],
  }
  const actor = {
    id: 'party',
    position: [320, 224],
    rect: [319, 224, width, height],
    asset: 2,
    frame: 0,
    facing: 'down',
    drawOrder: 0,
    frameResourceId: 7,
  }
  const row = {
    id: 3,
    world: { scene: 's004', map: 'map-001', camera: [160, 112], cover: [] },
    cast: [actor],
    effects: { battle: false },
    lit: true,
    painted: true,
  }
  const findings = []
  await inspectDraws(
    [row],
    { resources: [resource] },
    new Map([['2/0', original]]),
    (issue, frame, details) => findings.push([issue, frame.id, details]),
    { s004: 'map-001' },
  )
  return findings
}

test('a recorded rectangle and resource cannot agree on the wrong scanline length', async () => {
  const source = Promise.resolve({
    width: 2,
    height: 1,
    pixels: Uint8Array.of(0, 17),
    opaque: Uint8Array.of(0, 1),
  })
  assert.deepEqual(await compareSprite(source, 2, 1), [])
  assert.deepEqual(await compareSprite(source, 1, 2), [
    ['wrong-original-sprite-resource', 3, { id: 'party', asset: 2, frame: 0, frameResourceId: 7 }],
  ])
})

test('a failed source read blocks comparison without claiming the recorded pixels differ', async () => {
  const missing = Object.assign(new Error('missing sprite'), { code: 'ENOENT' })
  assert.deepEqual(await compareSprite(Promise.reject(missing), 2, 1), [
    [
      'unavailable-original-sprite-resource',
      3,
      { id: 'party', asset: 2, frame: 0, frameResourceId: 7, reason: 'ENOENT' },
    ],
  ])
})
