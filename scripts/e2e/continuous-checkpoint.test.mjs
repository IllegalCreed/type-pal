import assert from 'node:assert/strict'
import test from 'node:test'
import { assertBoatStoryEnd } from './boat-contract.mjs'
import {
  assertContinuousEndpoint,
  assertContinuousWorldCheckpoint,
  assertInnLiveHandoff,
} from './continuous-checkpoint.mjs'
import { assertMealEndWorld } from './meal-contract.mjs'

test('001 binds the native opening position, funds and initial party before the inn', () => {
  const check = (engine, payload) =>
    assertContinuousWorldCheckpoint({ engine, fragment: '001', payload })
  const game = {
    gs: { wNumScene: 2, party: { x: 1344, y: 288, facing: 'down' }, dwCash: 0, partyMembers: [0] },
  }
  const reforge = {
    position: { sceneId: 's001', col: 60, row: -24, height: 0, facing: 'down' },
    world: { money: 0, party: [{ id: 'li-xiaoyao' }] },
  }
  check('game', game)
  check('reforge', reforge)
  game.gs.dwCash = 500
  assert.throws(() => check('game', game), { actual: 500, expected: 0 })
  reforge.world.party.push({ id: 'zhao-linger' })
  assert.throws(() => check('reforge', reforge), {
    actual: ['li-xiaoyao', 'zhao-linger'],
    expected: ['li-xiaoyao'],
  })
})
test('002 requires the actual three departed guests and the resolved hallway handoff in both engines', () => {
  const trio = ['e59', 'e60', 'e61'].map((id) => ({ id, visible: false }))
  const game = { scene: 4, position: [1280, 1376], trio }
  const reforge = {
    scene: 's003',
    runtime: { position: { col: 126, row: 46 } },
    script: {
      entityPos: { s003: { e56: { col: 137, row: 66 } } },
      behaviors: {
        entities: { s003: { e56: { auto: { cursor: { at: { kind: 'completed' } } } } } },
      },
    },
    trio,
  }
  for (const [engine, state] of Object.entries({ game, reforge })) {
    const verify = (candidate) => assertInnLiveHandoff(engine, candidate)
    verify(state)
    const early = structuredClone(state)
    early.trio[1].visible = true
    assert.throws(() => verify(early), /before all three Miao guests left/)
    const moved = structuredClone(state)
    if (engine === 'game') moved.position = [1264, 1368]
    else moved.runtime.position.row++
    assert.throws(() => verify(moved), /unexpected party position/)
  }
  const verifyAunt = () => assertInnLiveHandoff('reforge', reforge)
  assert.throws(
    () => assertInnLiveHandoff('reforge', { ...reforge, scene: 's001' }),
    /stopped at scene s001; expected s003/,
  )
  reforge.script.entityPos.s003.e56.col--
  assert.throws(verifyAunt, /stale Li Daniang/)
  reforge.script.entityPos.s003.e56.col++
  reforge.script.behaviors.entities.s003.e56.auto.cursor.at = { kind: 'stage', stage: 'initial' }
  assert.throws(verifyAunt, /finished the hallway auto/)
  assert.throws(
    () => assertInnLiveHandoff('game', { ...game, trio: [trio[0], trio[0], trio[2]] }),
    /guest identities/,
  )
})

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
  const check = (value) => assertMealEndWorld(value, 'reforge')
  check(payload)
  const unfinished = structuredClone(payload)
  unfinished.world.script.entityState.s003.e62 = 2
  assert.throws(() => check(unfinished), /e62 remained active/)
  const dispatched = structuredClone(payload)
  dispatched.world.script.behaviors.entities.s001.e19.trigger.cursor = { at: { kind: 'completed' } }
  assert.throws(() => check(dispatched), /005 already activated/)
})

test('006 requires the arrival dialogue to release control, even on the island', () => {
  const island = { scene: 15, position: [752, 808], mode: 'explore' }
  assertBoatStoryEnd(island, 'game')
  assert.throws(
    () => assertBoatStoryEnd({ ...island, dialog: { phase: 'waiting-end-key' } }, 'game'),
    /has not returned control/,
  )
})
// Recorded cut coordinates in chapter order. The shared scene and direction are synthetic.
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
      const endWorld = { scene, position: structuredClone(state.position), facing }
      if (shape === 'triple') endWorld.position = triple
      if (shape === 'pair') endWorld.position = position
      if (!game && shape === 'opening') endWorld.position = { col, row, height: 0 }
      const check = () => assertContinuousEndpoint({ engine, fragment, world, endWorld, state })
      assert.deepEqual(check(), { scene, position, facing })
      if (fragment === '003') {
        const drift = structuredClone(endWorld)
        drift.position[0] += game ? 1 : 0.0625
        assert.throws(
          () => assertContinuousEndpoint({ engine, fragment, world, endWorld: drift, state }),
          /stage end differs/,
        )
        const turned = structuredClone(state)
        if (game) turned.facing = 'left'
        else turned.runtime.facing = 'left'
        assert.throws(
          () => assertContinuousEndpoint({ engine, fragment, world, endWorld, state: turned }),
          /terminal control observation differs/,
        )
      }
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
