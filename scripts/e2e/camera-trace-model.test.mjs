import assert from 'node:assert/strict'
import test from 'node:test'
import { cameraProfile, checkFollowCamera } from './camera-trace-model.mjs'
import { storyRuntime } from './story-runtime-test-fixture.mjs'

test('follow-camera evidence is tied to party commits, not to its own projected rectangles', async (t) => {
  const server = await storyRuntime(t)
  const { WorldCamera } = await server.ssrLoadModule('/src/world-camera.ts')
  let position = { col: 40, row: 10, height: 0 }
  const camera = new WorldCamera(
    () => position,
    () => ({ minX: 0, minY: 0, maxX: 4096, maxY: 4096 }),
  )
  const trace = { events: [], worldRenders: [], renderScope: { afterOrder: -1, throughOrder: 8 } }
  const positions = [
    [40, 10],
    [41, 10],
    [0, 0],
    [373, 123],
  ]
  const profile = () => ({
    limits: [
      [0, 3776],
      [0, 3896],
    ],
    sources: {},
  })
  for (const [i, [col, row]] of positions.entries()) {
    position = { ...position, col, row }
    camera.update()
    trace.events.push({
      kind: 'actor',
      id: 'party',
      scene: 'room',
      sceneVisit: 1,
      order: i * 2 + 1,
      state: { position: [position.col, position.row, 0] },
    })
    trace.worldRenders.push({
      scene: 'room',
      sceneVisit: 1,
      order: i * 2 + 2,
      renderId: i + 1,
      view: {
        camera: { ...camera.position },
        transform: [4, 0, 0, 4, 0, 0],
        canvasSize: [1280, 800],
      },
    })
  }
  assert.equal(checkFollowCamera(trace, 'reforge', profile).status, 'proved')
  function reject(change, rule) {
    const copy = structuredClone(trace)
    change(copy)
    const failure = checkFollowCamera(copy, 'reforge', profile)
    assert.equal(failure.status, 'rejected')
    assert.equal(failure.witness.rule, rule)
  }
  reject((x) => {
    x.worldRenders[1].view.camera.x += 16
  }, 'camera-follows-party')
  reject((x) => {
    x.worldRenders[1].view.canvasSize[0]++
  }, 'native-viewport-projection')
  reject((x) => {
    x.events.pop()
  }, 'camera-follows-party')

  // Missing visit identity on both sides is not evidence of a shared visit.
  const anonymous = structuredClone(trace)
  for (const row of [...anonymous.events, ...anonymous.worldRenders]) delete row.sceneVisit
  const gap = checkFollowCamera(anonymous, 'reforge', profile)
  assert.equal(gap.status, 'unknown')
  assert.equal(gap.witness.rule, 'camera-scene-visit')
  assert.deepEqual(cameraProfile('s005', 'reforge').limits, [
    [-32, 1760],
    [-40, 1864],
  ])
  assert.deepEqual(cameraProfile('s005', 'game').limits, [
    [0, 2016],
    [0, 2032],
  ])
})
