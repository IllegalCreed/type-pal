import assert from 'node:assert/strict'
import test from 'node:test'
import { isDeepStrictEqual } from 'node:util'
import {
  bindSceneHandoffVideo,
  canvasPanelSample,
  compareSceneHandoff,
  HANDOFF_SAMPLE_HEIGHT,
  HANDOFF_SAMPLE_WIDTH,
  requireSceneTransferCoverage,
} from './scene-handoff.mjs'

test('a moving vertical or horizontal edge uses the same centre pixel as the canvas', () => {
  const panel = Buffer.alloc(640 * 400)
  // These edges straddle the two centre pixels of every cell. A one-pixel
  // shift changes the sample, even when the scene and PTS both match.
  for (let y = 0; y < 400; y++)
    for (let x = 0; x < 640; x++)
      panel[y * 640 + x] = (x % 10 >= 5 ? 64 : 0) + (y % 10 >= 5 ? 128 : 0)
  panel[4 * 640 + 4] = 17
  panel[394 * 640 + 634] = 31
  const expected = Buffer.alloc(64 * 40)
  expected[0] = 17
  expected[expected.length - 1] = 31
  assert.deepEqual(canvasPanelSample(panel).luma, expected)
  assert.throws(() => canvasPanelSample(panel.subarray(1)), /incomplete/)
})

const source = { scene: 's002', map: 'map-012', camera: [1216, 592] }
const target = {
  scene: 's001',
  map: 'map-012',
  camera: [1168, 136],
  leader: { position: [1328, 248], sprite: 193, frame: 11, facing: 'down' },
}
const contract = { source: source.scene, sourceCue: 'parting', targetCue: 'wake', target }

function luma(background, dialogue) {
  return Buffer.from(
    Array.from({ length: HANDOFF_SAMPLE_WIDTH * HANDOFF_SAMPLE_HEIGHT }, (_, i) =>
      i < HANDOFF_SAMPLE_WIDTH * 20 ? background : dialogue,
    ),
  )
}

function example() {
  const frames = []
  const draw = (world, dialogue, effect, pixels) => {
    const i = frames.length
    frames.push({
      world,
      dialogue,
      effect,
      id: i,
      captureFrame: i,
      atMs: i * (1000 / 60),
      luma: pixels.toString('base64'),
    })
  }
  draw(source, ['parting'], 0, luma(100, 180))
  for (let i = 1; i <= 31; i++) {
    const light = 1 - i / 32
    draw(source, ['parting'], 1 - light, luma(Math.round(100 * light), Math.round(180 * light)))
  }
  draw(source, [], 1, luma(0, 0))
  for (let i = 0; i < 13; i++) draw(target, [], 0, luma(200, 200))
  draw(target, ['wake'], 0, luma(200, 200))
  return frames
}

test('every visible reveal frame needs the actual target camera and feet', () => {
  const valid = example()
  const baseline = compareSceneHandoff(valid, contract)
  assert.equal(baseline.status, 'passed')
  // At 1/32 brightness the two bands are already 3 and 6, within the
  // handoff's black threshold (7). The first fully zero sample is 32.
  assert.equal(baseline.firstBlack.captureFrame, 31)
  assert.equal(baseline.firstVisible.captureFrame, 33)
  assert.equal(baseline.firstTargetDialogue.captureFrame, 46)
  for (const [index, change] of [
    [33, { camera: [1040, 248] }],
    [39, { leader: { ...target.leader, position: [1200, 360] } }],
  ]) {
    const bad = valid.with(index, { ...valid[index], world: { ...target, ...change } })
    assert.deepEqual(
      bad.flatMap(({ world }, i) => (isDeepStrictEqual(world, valid[i].world) ? [] : [i])),
      [index],
    )
    const proof = compareSceneHandoff(bad, contract)
    assert.equal(proof.status, 'rejected')
    assert.deepEqual(
      proof.findings.map(({ issue, captureFrame }) => [issue, captureFrame]),
      [['wrong-visible-scene-frame', index]],
    )
  }
})

test('a retained portrait and text must fade with the background', () => {
  const frames = example()
  const bad = frames[12]
  bad.luma = luma(62, 180).toString('base64')
  const proof = compareSceneHandoff(frames, contract)
  assert.equal(proof.status, 'rejected')
  assert.equal(proof.findings[0].issue, 'dialogue-did-not-fade-with-scene')
  assert.equal(proof.findings[0].captureFrame, bad.captureFrame)
})

test('a foreign frame in the encoded handoff fails despite a correct draw journal', () => {
  const recording = example()
  const proof = compareSceneHandoff(recording, contract)
  const encoded = recording.map(({ atMs, luma }) => ({
    seconds: atMs / 1000,
    luma: Buffer.from(luma, 'base64'),
  }))
  assert.equal(bindSceneHandoffVideo(encoded, recording, proof, 0).status, 'passed')
  const index = 33
  encoded[index].luma = luma(20, 240)
  const bad = bindSceneHandoffVideo(encoded, recording, proof, 0)
  assert.equal(bad.status, 'encoded-handoff-mismatch')
  assert.equal(bad.firstUnmatchedSeconds, encoded[index].seconds)
})

test('an encoded frame may retain its last actual sample through a long submission interval', () => {
  const pale = luma(96, 120)
  const dark = luma(12, 24)
  const recording = [
    { atMs: 0, captureFrame: 0, luma: pale.toString('base64') },
    { atMs: 500, captureFrame: 1, luma: dark.toString('base64') },
    { atMs: 800, captureFrame: 2, luma: dark.toString('base64') },
  ]
  const proof = { source: { atMs: 200 }, firstTargetDialogue: { atMs: 750 } }
  const encoded = Array.from({ length: 33 }, (_, index) => {
    const seconds = 0.2 + index / 60
    return { seconds, luma: seconds < 0.5 ? pale : dark }
  })
  assert.equal(bindSceneHandoffVideo(encoded, recording, proof, 0).status, 'passed')
  const stale = encoded.find(({ seconds }) => seconds > 0.6)
  stale.luma = pale
  const result = bindSceneHandoffVideo(encoded, recording, proof, 0)
  assert.equal(result.status, 'encoded-handoff-mismatch')
  assert.equal(result.firstUnmatchedSeconds, stale.seconds)
})

test('an extra scene cannot bypass review by returning to the expected route', () => {
  const frames = example()
  assert.equal(requireSceneTransferCoverage(frames, ['s002', 's001']), null)
  const altered = structuredClone(frames)
  altered[18].world = { ...source, scene: 's017' }
  assert.deepEqual(requireSceneTransferCoverage(altered, ['s002', 's001']).route, [
    's002',
    's017',
    's002',
    's001',
  ])
})

test('neither side of a decoded handoff may use a truncated pixel sample', () => {
  const recording = example()
  const proof = compareSceneHandoff(recording, contract)
  const frames = recording.map(({ atMs, luma }) => ({
    seconds: atMs / 1000,
    luma: Buffer.from(luma, 'base64'),
  }))
  const index = 12
  const short = frames[index].luma.subarray(0, -1)
  const badCapture = recording.with(index, { ...recording[index], luma: short.toString('base64') })
  const badDecode = frames.with(index, { ...frames[index], luma: short })
  assert.throws(() => bindSceneHandoffVideo(frames, badCapture, proof, 0), /canvas sample size/)
  assert.throws(() => bindSceneHandoffVideo(badDecode, recording, proof, 0), /decoded frame size/)
})
