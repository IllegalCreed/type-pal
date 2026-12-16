import assert from 'node:assert/strict'
import test from 'node:test'
import { verifyExitStepPaint } from './automatic-step-continuation.mjs'
import { renderedPoseEvidence } from './npc-transition-contract.mjs'

function exitStep() {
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
  return { draw, move, pose }
}

test('a step held at the inn exit needs the selected resource and exact edge paint', () => {
  const { draw, move, pose } = exitStep()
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

// At x = -17 the 16-pixel sprite is just outside the native event viewport.
// The pose adapter keeps two ground axes. Its selection retains the elevation.
function checkCulledStep(changes) {
  const { draw, move, pose } = exitStep()
  draw.view.camera.x = 1125
  const viewportCull = {
    reason: 'event-viewport',
    position: move.state.position,
    frame: pose.frame,
    facing: pose.facing,
    assetId: pose.assetId,
    spriteSource: pose.assetId,
    resourceAssetId: pose.resourceAssetId,
    geometry: pose.geometry,
    selectedFrameResourceId: pose.frameResourceId,
    eventViewport: [320, 200],
    ...changes,
  }
  const event = {
    kind: 'actor-render',
    source: 'render:world',
    order: 4317,
    id: move.id,
    scene: draw.scene,
    sceneVisit: draw.sceneVisit,
    renderId: draw.renderId,
    atMs: draw.atMs,
    tick: draw.tick,
    state: {
      visible: true,
      position: viewportCull.position,
      facing: pose.facing,
      frame: null,
      frameSource: 'none',
      drawStatus: 'not-drawn',
      geometry: viewportCull.geometry,
      viewportCull,
    },
  }
  const trace = { events: [event], worldRenders: [draw] }
  const [projected] = renderedPoseEvidence(trace, move.id, move.scene)
  assert.equal(projected.provedViewportCull, true)
  verifyExitStepPaint(draw, projected, move, 'left', { 'sprite.pal.047': 18 })
}

test('a consistent offscreen rectangle cannot move the actor one level up', () => {
  checkCulledStep({})
  assert.throws(
    () =>
      checkCulledStep({ position: [94.75, 25, 1], geometry: { worldRect: [1108, 936, 16, 13] } }),
    /culled step changed position/,
  )
})

test('a culled step still needs the selected sprite definition as well as its resource', () => {
  assert.throws(
    () => checkCulledStep({ assetId: 'sprite-46', spriteSource: 'sprite-46' }),
    /culled step changed sprite definition/,
  )
})
