import assert from 'node:assert/strict'
import test from 'node:test'
import {
  assertContinuousEndpoint,
  assertContinuousWorldCheckpoint,
  assertRecordedStoryEndpoint,
} from './continuous-checkpoint.mjs'

test('continuous meal checkpoint rejects an unfinished story even in the correct hall', () => {
  const payload = {
    position: { sceneId: 's003', col: 137, row: 72, height: 0, facing: 'left' },
    world: {
      money: 500,
      inventory: [],
      party: [{ id: 'li-xiaoyao' }],
      script: {
        entityState: { s001: { e15: 0, e16: 0, e20: 0 }, s003: { e62: 0 } },
        behaviors: {
          entities: {
            s001: { e19: { trigger: { selection: { kind: 'use', value: 'c8-74bc98f07f8e' } } } },
          },
        },
      },
    },
  }
  const check = (value) =>
    assertContinuousWorldCheckpoint({ fragment: '004', engine: 'reforge', payload: value })
  check(payload)
  const unfinished = structuredClone(payload)
  unfinished.world.script.entityState.s003.e62 = 2
  assert.throws(() => check(unfinished), /e62 remained active/)
  const dispatched = structuredClone(payload)
  dispatched.world.script.behaviors.entities.s001.e19.trigger.cursor = { at: { kind: 'completed' } }
  assert.throws(() => check(dispatched), /005 already activated/)
})

test('continuous endpoint uses the independent final world, including exact position and facing', () => {
  const report = {
    fragment: '003',
    endWorld: { position: { sceneId: 's001', pos: { col: 89, row: 46, height: 0 }, facing: 'up' } },
    route: { steps: [{ position: [122.9375, 49.3125, 0] }] },
  }
  const state = { position: [89, 46, 0], runtime: { facing: 'up' } }
  assertRecordedStoryEndpoint(state, 'reforge', report)
  assert.throws(
    () => assertRecordedStoryEndpoint({ ...state, position: [89.0625, 46, 0] }, 'reforge', report),
    /final position differs/,
  )
  assert.throws(
    () => assertRecordedStoryEndpoint({ ...state, runtime: { facing: 'left' } }, 'reforge', report),
    /final facing differs/,
  )
  assert.throws(
    () => assertRecordedStoryEndpoint(state, 'reforge', { ...report, endWorld: undefined }),
    /missing independent 003 final world/,
  )
  const island = { scene: 15, position: [752, 808], mode: 'explore' }
  const boatReport = {
    fragment: '006',
    endWorld: {
      position: { sceneId: 's014', pos: { x: 752, y: 808 } },
      controlReturned: true,
      arrivalDialogue: [],
    },
  }
  assertRecordedStoryEndpoint(island, 'game', boatReport)
  assert.throws(
    () =>
      assertRecordedStoryEndpoint(
        { ...island, dialog: { phase: 'waiting-end-key' } },
        'game',
        boatReport,
      ),
    /has not returned control/,
  )
  assert.throws(
    () =>
      assertRecordedStoryEndpoint(island, 'game', {
        ...boatReport,
        endWorld: { ...boatReport.endWorld, controlReturned: false },
      }),
    /independent 006 control return/,
  )
})

// Actual chapter cuts, in order. Keep both native units independent of the converter.
test('chapter drivers bind exact stage and control positions including native 018 between grid pairs', () => {
  const cuts = [
    [1344, 288, 60, -24, 'opening'],
    [1280, 1376, 126, 46],
    [688, 1080, 89, 46],
    [1040, 1672, 137, 72, 'triple'],
    [1744, 1368, 140, 31, 'triple'],
    [752, 808, 74, 27, 'triple'],
    [576, 1152, 90, 54],
    [304, 824, 61, 42],
    [1056, 1296, 114, 48],
    [1152, 960, 96, 24],
    [528, 1512, 111, 78],
    [1232, 760, 86, 9],
    [1312, 272, 58, -24],
    [1792, 1904, 175, 63],
    [688, 392, 46, 3],
    [672, 400, 46, 4],
    [1264, 888, 95, 16, 'pair'],
    [1296, 264, 57, -24],
    [1024, 624, 71, 7, 'pair'],
    [1424, 376, 68, -21, 'pair'],
    [1344, 960, 102, 18, 'pair'],
    [720, 328, 43, -2, 'pair'],
    [1392, 728, 89, 2, 'pair'],
    [1104, 1384, 121, 52, 'pair'],
  ]
  for (const [index, [x, y, col, row, shape]] of cuts.entries()) {
    const fragment = String(index + 1).padStart(3, '0')
    const position = [col, row]
    const triple = [col, row, 0]
    const facing = 'right'
    const scene = 's001'
    for (const engine of ['game', 'reforge']) {
      const game = engine === 'game'
      const state = game
        ? { scene: 2, position: [x, y], facing }
        : { scene, position: triple, runtime: { facing } }
      const world = game
        ? { gs: { wNumScene: 2, party: { x, y, facing } } }
        : { position: { sceneId: scene, col, row, height: 0, facing } }
      const endWorld = { scene, position: state.position, facing }
      if (shape === 'triple') endWorld.position = triple
      if (shape === 'pair') endWorld.position = position
      if (!game && shape === 'opening') endWorld.position = { col, row, height: 0 }
      const check = () => assertContinuousEndpoint({ engine, fragment, world, endWorld, state })
      assert.deepEqual(check(), { scene, position, facing })
      if (fragment !== '018') continue
      state.position = game ? [x + 1, y] : [col, row, 1]
      assert.throws(check, /terminal control observation differs/u)
      state.position = game ? [x, y] : triple
      endWorld.position = position
      assert.throws(check, /stage end differs/u)
    }
  }
})

test('001 missing native facing cannot be corroborated by two missing observations', () => {
  const world = { gs: { wNumScene: 2, party: { x: 1344, y: 288 } } }
  const endWorld = { scene: 's001', position: [1344, 288] }
  const state = { scene: 2, position: [1344, 288] }
  assert.throws(
    () => assertContinuousEndpoint({ engine: 'game', fragment: '001', world, endWorld, state }),
    /native facing/,
  )
})

test('002 cannot certify a Reforge stage when the native scene ID was omitted everywhere', () => {
  const world = { position: { col: 126, row: 46, height: 0, facing: 'down' } }
  const state = { position: [126, 46, 0], runtime: { facing: 'down' } }
  const endWorld = { position: [126, 46, 0], facing: 'down' }
  assert.throws(
    () => assertContinuousEndpoint({ engine: 'reforge', fragment: '002', world, endWorld, state }),
    /native scene/,
  )
})
