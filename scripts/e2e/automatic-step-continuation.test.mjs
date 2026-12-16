import assert from 'node:assert/strict'
import test from 'node:test'
import { verifyExitStepPaint } from './automatic-step-continuation.mjs'

test('a step held at the inn exit needs the selected resource and exact edge paint', () => {
  const identity = { scene: 's004', sceneVisit: 1, renderId: 722, tick: 2072, atMs: 307849.5 }
  const draw = {
    ...identity,
    view: {
      camera: { x: 1120, y: 768 },
      canvasSize: [1280, 800],
      transform: [4, 0, 0, 4, 0, 0],
      pixelRounding: 'round-after-camera',
    },
  }
  const move = {
    scene: 's004',
    id: 'e93',
    state: {
      position: [94.75, 25, 0],
      sprite: 47,
      visible: true,
      frameDebug: { explicit: 13, gait: null },
    },
  }
  const pose = {
    ...identity,
    position: [94.75, 25],
    facing: 'left',
    visible: true,
    frame: 2,
    frameSource: 'drawn',
    drawStatus: 'drawn',
    assetId: 'sprite-47',
    resourceAssetId: 'sprite.pal.047',
    frameResourceId: 4316,
    geometry: { worldRect: [1108, 952, 16, 13] },
    screenRect: [-48, 736, 64, 52],
  }
  const actual = (change) =>
    verifyExitStepPaint(draw, { ...pose, ...change }, move, 'left', { 'sprite.pal.047': 18 })
  actual({})
  for (const [change, observed, expected] of [
    [{ frame: 3 }, 3, 2],
    [{ drawStatus: 'not-drawn' }, 'not-drawn', 'drawn'],
    [{ renderId: 723 }, 723, 722],
    [{ screenRect: [-64, 736, 64, 52] }, [-64, 736, 64, 52], [-48, 736, 64, 52]],
    [{ geometry: { worldRect: [1107, 952, 16, 13] } }, 1107, 1108],
    [{ resourceAssetId: 'sprite.pal.046' }, 'sprite.pal.046', 'sprite.pal.047'],
  ]) {
    assert.throws(() => actual(change), { code: 'ERR_ASSERTION', actual: observed, expected })
  }
})
