import assert from 'node:assert/strict'
import test from 'node:test'
import { checkControlVideo, journeyWindows } from './story-video-windows.mjs'
import { bindWaveTail, terminalWave } from './story-wave-tail.mjs'

test('a twenty millisecond remainder keeps the final control pose in a full proof window', () => {
  const windows = journeyWindows({ startAtMs: 0, endAtMs: 8165 }, 'story')
  assert.deepEqual(
    windows.map((w) => [w.source.atMs, w.firstTargetDialogue.atMs]),
    [
      [80, 4090],
      [4090, 8100],
    ],
  )
  // The observer submits at 30 Hz. Decode at 60 Hz with a small luma
  // shift, so comparing the decoded stream with itself cannot pass.
  const samples = Array.from({ length: 250 }, (_, captureFrame) => ({
    atMs: (captureFrame * 1000) / 30,
    captureFrame,
    luma: Buffer.alloc(64 * 40, captureFrame < 245 ? 42 : 130).toString('base64'),
  }))
  const field = Buffer.alloc(64 * 40, 41)
  const control = Buffer.alloc(64 * 40, 126)
  const frames = Array.from({ length: 499 }, (_, i) => ({
    seconds: i / 60,
    luma: i / 60 >= 8.15 ? control : field,
  }))
  const evidence = {
    windows,
    samples,
    startClock: 0,
    witnesses: [{ id: 'inn-door-control', atMs: 8165, luma: Buffer.alloc(64 * 40, 130) }],
  }
  const inspect = () => checkControlVideo(frames, evidence)
  const checks = inspect()
  assert.deepEqual(
    checks.map((c) => c.status),
    ['passed', 'passed', 'passed', 'passed'],
  )
  assert.deepEqual(
    checks.slice(0, 2).map((c) => c.maximumError),
    [1, 1],
  )
  assert.equal(checks.at(-1).error, 4)
  frames.at(-1).luma = field
  assert.throws(inspect, /does not hold inn-door-control/)
})

test('a moving wave keeps the party still and binds every encoded phase through panel padding', () => {
  const cast = [{ id: 'party', asset: 7, position: [912, 1144], facing: 'right', frame: 9 }]
  const world = { scene: 's108', map: 88, camera: [752, 1032], cast }
  const frames = Array.from({ length: 6 }, (_, id) => ({
    id,
    world: 0,
    painted: true,
    atMs: 1000 + 100 * id,
    effects: { wave: 2, fieldMotion: { wave: [2, 19 + id, true] } },
  }))
  const source = { worlds: [world, { ...world, camera: [756, 1034] }], frames }
  assert.deepEqual(terminalWave(source, 0), { frames: 6, advances: 6 })
  frames[2].world = 1
  assert.throws(() => terminalWave(source, 0), /moving wave endpoint/)
  frames[2].world = 0
  frames[1].effects.fieldMotion.wave[1] = 19
  assert.throws(() => terminalWave(source, 0), /wave/)
  const pixels = (id) => Buffer.alloc(64 * 40, 40 + id * 30)
  const samples = frames.map(({ id, atMs }) => ({
    captureFrame: id,
    atMs,
    luma: pixels(id).toString('base64'),
  }))
  const clip = Array.from({ length: 30 }, (_, i) => ({
    seconds: i * 0.02,
    luma: pixels(Math.min(Math.floor(i / 5), 5)),
  }))
  const bind = () => bindWaveTail(clip, samples, { atMs: 1000 }, 800, 0.2, 0.7)
  assert.equal(bind().error, 0)
  const clean = clip[14]
  clip[14] = { ...clean, luma: pixels(0) }
  assert.throws(bind, /encoded-handoff-mismatch/)
  clip[14] = clean
  clip[27].luma = pixels(0)
  assert.throws(bind, /terminal frame/)
})
