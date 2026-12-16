import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  inspectOrdinaryPlayerStride,
  inspectRouteLeaderPaints,
  walkCycleFinding,
} from './ordinary-player-stride.mjs'

const scene = 's003'
const live = { scene, sceneVisit: 2 }
const moving = [
  { id: 'party', asset: 2, position: [0, 160], facing: 'up', frame: 7, rect: [-11, 117, 22, 50] },
  {
    id: 'party-member-1',
    asset: 3,
    position: [-32, 144],
    facing: 'left',
    frame: 4,
    rect: [-45, 105, 26, 46],
  },
]
const moves = [
  { key: 'ArrowUp', order: 4, from: [10, 11, 0], to: [10, 10, 0] },
  { key: 'ArrowRight', order: 15, from: [10, 10, 0], to: [11, 10, 0] },
]
const report = { route: { legs: [{ phase: 'turn', context: 'story', replay: { steps: moves } }] } }
const edges = [
  { key: 'ArrowUp', type: 'keydown', order: 2, atMs: 88 },
  { key: 'ArrowUp', type: 'keyup', order: 8, atMs: 115 },
  { key: 'ArrowRight', type: 'keydown', order: 14, atMs: 185 },
]

function observe({
  tick = 3,
  releaseFrames = [7, 4],
  detachFollower = false,
  loseKeyup = false,
} = {}) {
  const frames = [moving.map(({ frame }) => frame), releaseFrames]
  const worlds = frames.map((body, paint) => ({
    scene,
    cast: moving.map((actor, i) => ({
      ...actor,
      frame: body[i],
      frameResourceId: 100 + paint * 2 + i,
    })),
  }))
  const draw = (native, worldTick, order, atMs) => ({
    ...live,
    tick: worldTick,
    order,
    atMs,
    renderId: native,
    causalFrame: { engine: 'reforge', frameId: native },
  })
  const worldRenders = [draw(1, 3, 6, 105), draw(2, tick, 12, tick === 3 ? 131 : 176)]
  const trace = {
    worldRenders,
    inputs: loseKeyup ? edges.filter(({ type }) => type !== 'keyup') : edges,
    causes: worldRenders.map(({ tick, causalFrame }) => ({
      phase: 'cadence',
      clock: causalFrame,
      after: { tick },
    })),
    resources: worlds
      .flatMap(({ cast }) =>
        cast.map(({ frameResourceId, rect }) => ({
          kind: 'sprite-frame',
          order: frameResourceId,
          width: rect[2],
          height: rect[3],
        })),
      )
      .filter(({ order }) => !detachFollower || order !== 103),
    events: [
      ...moves.map(({ order, from, to }, i) => ({
        ...live,
        order,
        id: 'party',
        kind: 'actor',
        source: 'commit:player.input',
        tick: 3 + i,
        before: { position: from },
        state: { position: to, facing: i ? 'right' : 'up' },
      })),
      ...worlds.map(({ cast: [leader] }, i) => ({
        kind: 'actor-render',
        id: 'party',
        renderId: i + 1,
        throughRenderId: i + 1,
        state: {
          drawStatus: 'drawn',
          frameSource: 'drawn',
          position: [10, 10, 0],
          facing: leader.facing,
          assetId: leader.asset,
          frame: leader.frame,
          frameResourceId: leader.frameResourceId,
          geometry: { worldRect: leader.rect },
        },
      })),
    ],
  }
  const presentation = {
    engine: 'reforge',
    ink: [[]],
    dialogues: [[]],
    worlds,
    frames: worldRenders.map(({ atMs }, id) => ({
      id,
      atMs: atMs + 1,
      world: id,
      ink: 0,
      dialogue: 0,
      painted: true,
      effects: { held: false, blackHold: false, battle: false, paletteFade: 0 },
    })),
  }
  return inspectOrdinaryPlayerStride(report, trace, presentation)
}

test('a physical release keeps both drawn strides until the native world tick changes', () => {
  const retained = observe()
  assert.equal(retained.windows.length, 1)
  assert.deepEqual(retained.findings, [])
  const early = observe({ releaseFrames: [6, 3] })
  assert.equal(early.findings[0]?.issue, 'player-stride-changed-before-world-beat')
  assert.deepEqual(
    early.findings[0].paints.map(({ frame, actor, expected, actual }) => [
      frame,
      actor,
      expected,
      actual,
    ]),
    [
      [1, 'party', 7, 6],
      [1, 'party-member-1', 4, 3],
    ],
  )
  const switched = observe({ releaseFrames: [8, 5] })
  assert.equal(switched.findings[0]?.issue, 'player-stride-changed-before-world-beat')
  assert.deepEqual(
    switched.findings[0].paints.map(({ expected, actual }) => [expected, actual]),
    [
      [7, 8],
      [4, 5],
    ],
  )
  assert.deepEqual(observe({ tick: 4, releaseFrames: [6, 3] }).findings, [])
  const lost = observe({ loseKeyup: true })
  assert.equal(lost.findings[0]?.issue, 'unbound-player-stride-input-edges')
  assert.deepEqual(lost.findings[0].expected, [
    ['keyup', 'ArrowUp'],
    ['keydown', 'ArrowRight'],
  ])
  assert.equal(lost.findings[0].actual[0].key, 'ArrowRight')
  assert.deepEqual(
    observe({ detachFollower: true }).findings[0]?.paints.map(({ actor, reason }) => [
      actor,
      reason,
    ]),
    [['party-member-1', 'sprite']],
  )
})

test('either free starting foot is valid and successive moving feet still alternate', () => {
  const move = (frames) =>
    frames.map((frame, tick) => ({ frame, tick, facing: 'right', sceneVisit: 1 }))
  assert.equal(walkCycleFinding(move([10, 9, 11, 9])), null)
  assert.equal(walkCycleFinding(move([11, 9, 10, 9])), null)
  assert.equal(walkCycleFinding(move([10, 9, 11, 9]), 0), null)
  assert.equal(walkCycleFinding(move([11, 9, 10, 9]), 0)?.step, 1)
  assert.deepEqual(walkCycleFinding(move([10, 9, 10, 9])), {
    issue: 'walk-pose-outside-native-cycle',
    step: 3,
    tick: 2,
    facing: 'right',
    frame: 10,
    expectedFrames: [11],
  })
})

test('a route ending in the same free scene must have a final painted move', () => {
  const source = 'commit:player.input'
  const step = { ...moves[0], scene, source }
  const move = { ...live, order: step.order, id: 'party', kind: 'actor', source, tick: 3 }
  const check = (resultScene, nativeMove) =>
    inspectRouteLeaderPaints(
      [
        {
          phase: 'route',
          replay: { steps: [step] },
          inputPlan: { completion: { scene: resultScene, mode: 'ready' } },
        },
      ],
      { events: [nativeMove], worldRenders: [] },
      { engine: 'reforge', frames: [] },
    ).findings.map(({ issue }) => issue)

  assert.deepEqual(check(scene, move), ['committed-step-without-matching-leader-paint'])
  assert.deepEqual(check('s004', move), [])
  assert.deepEqual(check('s004', { ...move, tick: undefined }), ['unbound-committed-step-clock'])
})

test('a battle return cannot supply the missing first paint of the contact step', () => {
  const source = 'commit:player.input'
  const step = { ...moves[0], scene, source }
  const check = (paintAt) =>
    inspectRouteLeaderPaints(
      [
        {
          phase: 'contact',
          replay: { steps: [step] },
          inputPlan: { completion: { scene, mode: 'ready' } },
        },
      ],
      {
        events: [
          { ...live, order: step.order, atMs: 100, id: 'party', kind: 'actor', source, tick: 3 },
        ],
        worldRenders: [{ ...live, order: 6, renderId: 1, tick: 3, atMs: paintAt - 1 }],
      },
      {
        engine: 'reforge',
        worlds: [{ scene, cast: moving }],
        ink: [[]],
        dialogues: [[]],
        frames: [
          { id: 0, atMs: 120, effects: { battle: true } },
          {
            id: 1,
            atMs: paintAt,
            world: 0,
            ink: 0,
            dialogue: 0,
            painted: true,
            effects: { battle: false },
          },
        ].sort((a, b) => a.atMs - b.atMs),
      },
    )

  assert.equal(check(110).route[0][0].frame, 7)
  assert.deepEqual(
    check(180).findings.map(({ issue }) => issue),
    ['committed-step-without-matching-leader-paint'],
  )
})

test('a dialogue trigger can claim only the standing frame for the direction just committed', () => {
  const source = 'commit:player.input'
  const step = {
    scene,
    source,
    order: 3413,
    key: 'ArrowRight',
    from: [134, 67, 0],
    to: [135, 67, 0],
  }
  const turn = { ...live, tick: 12118 }
  const leg = {
    phase: 'aunt-after-rescue',
    replay: { steps: [step] },
    inputPlan: { completion: { scene, mode: 'dialogue' } },
  }
  const trace = {
    events: [
      {
        ...turn,
        order: step.order,
        atMs: 100,
        id: 'party',
        kind: 'actor',
        source,
        before: { position: step.from },
        state: { position: step.to, facing: 'right' },
      },
    ],
    causes: [
      {
        ...turn,
        order: 3414,
        phase: 'run-started',
        timing: 'interactive',
        author: { channel: 'trigger', entity: 'e56', scene },
      },
    ],
    worldRenders: [{ ...turn, order: 3416, renderId: 1, atMs: 110 }],
  }
  const check = (frame) =>
    inspectRouteLeaderPaints(
      [leg],
      trace,
      {
        engine: 'reforge',
        worlds: [
          {
            scene,
            cast: [
              {
                id: 'party',
                asset: 'sprite.pal.002',
                position: [1088, 1616],
                facing: 'right',
                frame,
              },
            ],
          },
        ],
        ink: [[]],
        dialogues: [[]],
        frames: [
          {
            id: 487,
            atMs: 112,
            world: 0,
            ink: 0,
            dialogue: 0,
            painted: true,
            effects: { battle: false },
          },
        ],
      },
      { threeFrameWalk: true },
    )
  const right = check(9)
  assert.deepEqual(right.findings, [])
  assert.equal(right.route[0][0].triggerClaim, 3414)
  const wrong = check(3)
  assert.deepEqual(
    wrong.findings.map(({ issue, paint }) => [issue, paint]),
    [['walk-pose-outside-native-cycle', 487]],
  )
})
