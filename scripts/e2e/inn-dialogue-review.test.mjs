import assert from 'node:assert/strict'
import test from 'node:test'
import { inspectInnActorFrames } from './inn-dialogue-review.mjs'

const span = { scene: 's002', id: 's002-night', startAtMs: 120, endAtMs: 210 }
const pose = { asset: 215, frame: 2, facing: 'down', position: [1424, 728] }
const draw = (atMs, endAtMs, standing = pose) => ({
  scene: 's002',
  atMs,
  endAtMs,
  standing,
  sick: null,
  frames: atMs === endAtMs ? 1 : 2,
})

const check = (draws) => inspectInnActorFrames('game', draws, span)

test('the visible aunt pose is held until the next actual world draw', () => {
  const scene = draw(100, 130)
  const nextDraw = { ...draw(240, 240), scene: 's001', standing: null }
  assert.equal(check([scene, nextDraw]).status, 'passed')
  assert.equal(check([scene]).status, 'missing-actor-frames')
})

test('a wrong aunt pose cannot disappear behind a regressing draw clock', () => {
  const wrong = draw(160, 160, { ...pose, frame: 0 })
  assert.equal(check([draw(100, 100), wrong, draw(200, 220)]).status, 'wrong-actor-frame')
  // Without chronological validation the draw at 160 would be held only until 110,
  // disappearing from the entire spoken interval.
  assert.throws(() => check([draw(100, 100), wrong, draw(110, 220)]), /actor draw clock/)
  assert.throws(() => check([draw(100, 165), draw(160, 220)]), /actor draw clock/)
})
