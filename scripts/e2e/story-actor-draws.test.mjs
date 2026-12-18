import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inspectStoryActorDraws } from './story-actor-draws.mjs'

test('an unchanged sprite must survive every submitted frame until its last pixel exits', () => {
  const pose = {
    id: 'e395',
    position: [912, 1032],
    rect: [865, 983, 95, 56],
    frame: 1,
    facing: 'down',
    frameResourceId: 1007,
  }
  const trace = {
    worldRenders: [194, 195, 196].map((renderId, i) => ({
      scene: 's021',
      renderId,
      atMs: 5523 + i * 16,
    })),
    events: [
      {
        kind: 'actor-render',
        id: pose.id,
        renderId: 194,
        throughRenderId: 196,
        state: {
          position: [93, 36, 0],
          geometry: { worldRect: pose.rect },
          drawStatus: 'drawn',
          frame: 1,
          facing: 'down',
          frameResourceId: 1007,
        },
      },
    ],
  }
  const check = (middle) => {
    const rows = [[pose], middle, []].map((cast, i) => ({
      id: i,
      atMs: 5525 + i * 16,
      lit: true,
      cast,
      world: { scene: 's021', camera: [958 + i, 912] },
    }))
    const failures = []
    inspectStoryActorDraws(rows, trace, 'reforge', (key, row, { id }) =>
      failures.push([key, row.id, id]),
    )
    return failures
  }
  assert.deepEqual(check([pose]), [])
  for (const cast of [[], [{ ...pose, facing: 'left' }], [{ ...pose, frameResourceId: 1008 }]])
    assert.deepEqual(check(cast), [['native-actor-draw-mismatch', 1, 'e395']])
  assert.deepEqual(check([pose, pose]), [['duplicate-actor-in-composite', 1, 'e395']])
})

test('a compressed pose cannot cover a missing native render even between submissions', () => {
  const worldRenders = [1, 3].map((renderId) => ({ scene: 's003', renderId, atMs: renderId * 16 }))
  const event = {
    kind: 'actor-render',
    id: 'e59',
    renderId: 1,
    throughRenderId: 3,
    state: {
      position: [144, 96],
      geometry: { worldRect: [136, 80, 16, 16] },
      drawStatus: 'drawn',
      frame: 0,
      facing: 'down',
      frameResourceId: 12,
    },
  }
  const row = {
    lit: true,
    atMs: 48,
    cast: [
      {
        id: 'e59',
        position: [144, 96],
        rect: [136, 80, 16, 16],
        frame: 0,
        facing: 'down',
        frameResourceId: 12,
      },
    ],
    world: { scene: 's003', camera: [0, 0] },
  }
  const inspect = () =>
    inspectStoryActorDraws([row], { worldRenders, events: [event] }, 'game', assert.fail)
  assert.throws(inspect, /incomplete render span: e59/)
  worldRenders.splice(1, 0, { scene: 's003', renderId: 2, atMs: 32 })
  inspect()
})
