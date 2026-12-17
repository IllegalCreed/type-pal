import assert from 'node:assert/strict'
import test from 'node:test'
import { bindPalaceDoorFish } from './palace-farewell-compare.mjs'

function palaceDoorFish(mutate = () => {}) {
  const row = { atMs: 2381, world: { scene: 's019', camera: [896, 496] }, cast: [] }
  const render = {
    scene: 's019',
    sceneVisit: 4,
    renderId: 21,
    atMs: 2374,
    order: 2257,
    view: { camera: { x: 896, y: 496 } },
  }
  const renders = [render]
  const fish = [
    {
      kind: 'actor-render',
      id: 'e331',
      scene: 's019',
      sceneVisit: 4,
      renderId: 21,
      throughRenderId: 24,
      order: 2296,
      state: {
        visible: true,
        position: [65, 9.75, 0],
        geometry: { worldRect: [878, 596, 12, 9] },
        resourceAssetId: 'sprite.pal.160',
        drawStatus: 'drawn',
        drawOrder: 42,
        facing: 'down',
        frame: 0,
        frameResourceId: 964,
      },
    },
  ]
  const resources = new Map([[964, { width: 12, height: 9 }]])
  mutate(row, renders, fish, resources)
  return bindPalaceDoorFish(row, renders, fish, resources, 160, 'reforge')
}

test('a native fish submission wholly outside that draw may leave no canvas actor', () => {
  // The right edge of this fish is x=890. One more pixel to the left
  // makes a canvas actor mandatory even if the rest of the sprite is clipped.
  const clipped = palaceDoorFish((row, [render]) => {
    row.world.camera[0] = render.view.camera.x = 890
  })
  assert.equal(clipped.valid, true)
  assert.deepEqual(
    [clipped.pass, clipped.body, clipped.submitted.rect],
    [2257, 2296, [878, 596, 12, 9]],
  )
  assert.equal(
    palaceDoorFish((row, [render]) => {
      row.world.camera[0] = render.view.camera.x = 889
    }).valid,
    false,
  )
  assert.equal(
    palaceDoorFish((row, [render], [fish]) => {
      row.world.camera[0] = render.view.camera.x = 889
      fish.state.drawStatus = 'not-drawn'
    }).valid,
    false,
  )
})

test('a partly visible palace fish must match the native submission order', () => {
  const visible = (drawOrder) =>
    palaceDoorFish((row, [render]) => {
      row.world.camera[0] = render.view.camera.x = 889
      row.cast.push({
        id: 'e331',
        asset: 160,
        frame: 0,
        facing: 'down',
        position: [884, 598],
        rect: [878, 596, 12, 9],
        frameResourceId: 964,
        drawOrder,
      })
    })
  assert.equal(visible(42).valid, true)
  assert.equal(visible(43).valid, false)
})

test('a clipped fish still needs the current native draw, pose and frame resource', () => {
  assert.equal(
    palaceDoorFish((_row, renders) => {
      renders.push({
        ...renders[0],
        renderId: 22,
        atMs: 2379,
        view: { camera: { x: 880, y: 496 } },
      })
    }).valid,
    undefined,
  )
  assert.equal(
    palaceDoorFish((_row, _renders, [fish]) => {
      fish.sceneVisit--
    }).valid,
    undefined,
  )
  assert.equal(
    palaceDoorFish((_row, _renders, _fish, resources) => {
      resources.clear()
    }).valid,
    undefined,
  )
  assert.equal(
    palaceDoorFish((_row, _renders, [fish]) => {
      fish.state.geometry.worldRect[0]--
    }).valid,
    undefined,
  )
})
