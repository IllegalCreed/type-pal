import assert from 'node:assert/strict'
import test from 'node:test'
import { committedRouteReceipt } from './committed-route.mjs'
import { continuousStoryActions } from './continuous-story.mjs'
import { partyCommit } from './route-browser-fixture.mjs'

test('003 stairs distinguishes the last player step, a fractional script frame, and the settled endpoint', () => {
  // 003 uses player.input for the step, then nudgeParty until control returns at [131,52].
  const route = committedRouteReceipt({
    id: 0,
    engine: 'reforge',
    startOrder: 88,
    endOrder: 154,
    scene: 's003',
    ready: true,
    inputCount: 2,
    end: { scene: 's003', position: [131, 52, 0], runtime: { dialogue: null } },
    trace: {
      overflow: false,
      errors: [],
      events: [
        partyCommit(99, 'commit:player.input', [121, 49, 0], [122, 49, 0]),
        partyCommit(102, 'commit:nudgeParty', [122, 49, 0], [122.9375, 49.3125, 0]),
        partyCommit(153, 'commit:nudgeParty', [130.75, 51.75, 0], [131, 52, 0]),
        partyCommit(160, 'commit:player.input', [131, 52, 0], [131, 53, 0]),
      ],
    },
  })
  assert.equal(route.steps.length, 1)
  assert.deepEqual(route.steps[0].to, [122, 49, 0])
  assert.equal(route.steps[0].key, 'ArrowRight')
  assert.deepEqual(route.completion, { scene: 's003', position: [131, 52, 0], mode: 'ready' })
  const actions = continuousStoryActions({
    case: 'story',
    route: { legs: [{ replay: route }] },
    actions: [
      { kind: 'down', key: 'ArrowRight', atMs: 1, routeId: 0, phase: 'stairs' },
      { kind: 'up', key: 'ArrowRight', atMs: 2, routeId: 0, phase: 'stairs' },
      { key: 'Enter', atMs: 3, phase: 'stairs', reason: 'normal interaction' },
    ],
  })
  assert.equal(actions[0].routeReplay.id, 0)
  assert.equal(actions[1].routeReplay.id, 0)
  assert.equal(actions[2].routeReplay, undefined, 'same phase must not swallow dialogue/menu input')
  assert.deepEqual(
    actions.map(({ key, kind }) => [key, kind]),
    [
      ['ArrowRight', 'down'],
      ['ArrowRight', 'up'],
      ['Enter', 'press'],
    ],
  )
})

test('mount-derived player position writes are not replayed as direction-key steps', () => {
  const route = committedRouteReceipt({
    id: 10,
    engine: 'reforge',
    startOrder: 0,
    endOrder: 3,
    scene: 's005',
    ready: true,
    inputCount: 2,
    end: { scene: 's014', position: [74, 27, 0] },
    trace: {
      overflow: false,
      errors: [],
      events: [
        { ...partyCommit(1, 'commit:player.input', [126, 55, 0], [126, 54, 0]), scene: 's005' },
        { ...partyCommit(2, 'commit:player.pos', [126, 54, 0], [126, 53.75, 0]), scene: 's005' },
      ],
    },
  })
  assert.equal(route.steps.length, 1)
  assert.deepEqual(route.steps[0].to, [126, 54, 0])
  assert.deepEqual(route.completion, { scene: 's014', position: [74, 27, 0], mode: 'ready' })
})

test('an already-triggered serving dialogue needs no invented movement; missing input evidence still fails', () => {
  const observation = {
    id: 5,
    engine: 'game',
    startOrder: 445,
    endOrder: 454,
    scene: 's001',
    ready: false,
    inputCount: 0,
    end: { scene: 2, position: [1248, 1104], dialog: { phase: 'printing' } },
    trace: { overflow: false, errors: [], events: [] },
  }
  const route = committedRouteReceipt(observation)
  assert.deepEqual(route.steps, [])
  assert.deepEqual(route.completion, { scene: 's001', position: [1248, 1104], mode: 'dialogue' })
  assert.deepEqual(
    continuousStoryActions({
      route: { inputs: [], legs: [{ replay: route }] },
      actions: [{ key: 'Enter', reason: 'normal full-dialogue confirmation' }],
    }),
    [{ kind: 'press', key: 'Enter', reason: 'normal full-dialogue confirmation' }],
  )
  assert.throws(
    () => committedRouteReceipt({ ...observation, inputCount: 2 }),
    /inputs have no player position commits/,
  )
})

test('recordings without authoritative route receipts fail closed instead of replaying sampled positions', () => {
  assert.throws(
    () =>
      continuousStoryActions({
        route: {
          inputs: [{ kind: 'down', key: 'ArrowRight', atMs: 10 }],
          steps: [{ from: [121, 49, 0], to: [122.9375, 49.3125, 0] }],
        },
      }),
    /requires committed receipt/,
  )
})

test('a second receipt cannot replace a route already bound to the recorded inputs', () => {
  const leg = {
    phase: 'stairs',
    replay: {
      id: 0,
      steps: [
        {
          scene: 's003',
          key: 'ArrowRight',
          from: [121, 49, 0],
          to: [122, 49, 0],
          order: 99,
          source: 'commit:player.input',
        },
      ],
      completion: { scene: 's003', position: [131, 52, 0], mode: 'ready' },
    },
  }
  const inputs = ['down', 'up'].map((kind) => ({
    kind,
    key: 'ArrowRight',
    routeId: 0,
    phase: leg.phase,
  }))
  const project = (legs) => continuousStoryActions({ actions: inputs, route: { inputs, legs } })
  assert.deepEqual(
    project([leg]).map((action) => action.routeReplay.id),
    [0, 0],
  )
  const reused = structuredClone(leg)
  assert.throws(() => project([leg, reused]), /duplicate committed route receipt/)
})

test('a scripted landing requires a fresh loss of control at the last player cell in that visit', () => {
  const scene = 's185'
  const position = [26, 7, 0]
  const move = {
    ...partyCommit(80, 'commit:player.input', [27, 7, 0], position),
    scene,
    sceneVisit: 4,
  }
  const takeover = { order: 81, kind: 'control', scene, sceneVisit: 4, state: false }
  const finish = (event, options = {}) =>
    committedRouteReceipt({
      id: 'approach-nest',
      engine: 'reforge',
      startOrder: 78,
      endOrder: 83,
      scene,
      ready: false,
      inputCount: 2,
      blockedWorld: true,
      end: { scene, position, runtime: { dialogue: null } },
      trace: { overflow: false, errors: [], events: [move, event] },
      ...options,
    })
  assert.deepEqual(finish(takeover).completion, { scene, position, mode: 'blocked-world' })
  for (const change of [{ sceneVisit: 3 }, { state: true }, { order: 79 }, { order: 84 }])
    assert.throws(() => finish({ ...takeover, ...change }), /control transfer/)
  assert.throws(() => finish(takeover, { blockedWorld: false }), /without caller completion/)
  assert.throws(() => finish(takeover, { end: { scene, position: [27, 7, 0] } }))
  assert.throws(() => finish(takeover, { ready: true }))
})
