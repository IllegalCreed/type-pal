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
  {
    id: 'party',
    asset: 'sprite.pal.002',
    position: [0, 160],
    facing: 'up',
    frame: 7,
    rect: [-11, 117, 22, 50],
  },
  {
    id: 'party-member-1',
    asset: 'sprite.pal.003',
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
  releaseTick = tick,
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
      after: { tick: causalFrame.frameId === 2 ? releaseTick : tick },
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
          assetId: 'li-xiaoyao',
          resourceAssetId: leader.asset,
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
})

test('a turn needs both input edges and independently timed draws for the leader and follower', () => {
  const lost = observe({ loseKeyup: true })
  assert.equal(lost.findings[0]?.issue, 'unbound-player-stride-input-edges')
  assert.deepEqual(lost.findings[0].expected, [
    ['keyup', 'ArrowUp'],
    ['keydown', 'ArrowRight'],
  ])
  assert.equal(lost.findings[0].actual[0].key, 'ArrowRight')
  const [unbound] = observe({ releaseTick: 4 }).findings
  assert.equal(unbound.issue, 'unbound-player-stride-release-frame')
  assert.deepEqual(unbound.paints, [{ frame: 1, draw: 12, reason: 'clock' }])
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

test('a directional contact settles exactly once before the next walking tick', () => {
  const sequence = [10, 11, 9, 10].map((frame, tick) => ({
    sceneVisit: 1,
    facing: 'right',
    tick,
    frame,
  }))
  assert.equal(walkCycleFinding(sequence)?.step, 2)
  sequence[1].followsSettlement = true
  assert.equal(walkCycleFinding(sequence), null)
  sequence[1].frame = 10
  assert.deepEqual(walkCycleFinding(sequence)?.expectedFrames, [11])
  sequence[1].frame = 11
  sequence[3].frame = 11
  assert.equal(walkCycleFinding(sequence)?.step, 4)
})

// Reduced from the 019 conversation with e56. Order 3413 is the last
// movement, 3414 starts the script, and paint 487 shows the party at rest.
const landing = { ...live, tick: 12118 }
const step = {
  scene,
  source: 'commit:player.input',
  order: 3413,
  key: 'ArrowRight',
  from: [134, 67, 0],
  to: [135, 67, 0],
}
const move = {
  ...landing,
  order: step.order,
  atMs: 100,
  id: 'party',
  kind: 'actor',
  source: step.source,
  before: { position: step.from },
  state: { position: step.to, facing: 'right' },
}
const ready = { scene, mode: 'ready', position: step.to }

function lastLanding({ completion = ready, event = move, causes = [], paints = [] }) {
  const leg = { phase: 'aunt-after-rescue', replay: { steps: [step] }, inputPlan: { completion } }
  const worldPaints = paints.filter((p) => p.cast)
  const worldRenders = worldPaints.map((paint, index) => ({
    ...landing,
    order: 3416 + index,
    renderId: 1 + index,
    atMs: paint.atMs - 1,
  }))
  return inspectRouteLeaderPaints(
    [leg],
    { events: [event], causes, worldRenders },
    {
      engine: 'reforge',
      worlds: worldPaints.map(({ cast }) => ({ scene, cast })),
      ink: [[]],
      dialogues: [[]],
      frames: paints.map((paint, index) => ({
        id: 487 + index,
        atMs: paint.atMs,
        painted: paint.painted,
        effects: paint.effects,
        world: worldPaints.indexOf(paint),
        ink: 0,
        dialogue: 0,
      })),
    },
    { threeFrameWalk: true },
  )
}

function draw(atMs, frame) {
  return {
    atMs,
    painted: true,
    effects: { battle: false },
    cast: [
      { id: 'party', asset: 'sprite.pal.002', position: [1088, 1616], facing: 'right', frame },
    ],
  }
}

test('a route ending in the same free scene must have a final painted move', () => {
  const completion = { scene: 's004', mode: 'ready', position: [141, 45, 0] }
  assert.deepEqual(
    lastLanding({}).findings.map((f) => f.issue),
    ['committed-step-without-matching-leader-paint'],
  )
  assert.deepEqual(lastLanding({ completion }).findings, [])
  assert.deepEqual(
    lastLanding({ completion, event: { ...move, tick: undefined } }).findings.map((f) => f.issue),
    ['unbound-committed-step-clock'],
  )
})

test('a battle return cannot supply the missing first paint of the contact step', () => {
  const battle = { atMs: 120, painted: true, effects: { battle: true } }
  assert.equal(lastLanding({ paints: [draw(110, 10), battle] }).route[0][0].frame, 10)
  assert.deepEqual(
    lastLanding({ paints: [battle, draw(180, 10)] }).findings.map((f) => f.issue),
    ['committed-step-without-matching-leader-paint'],
  )
})

test('a dialogue trigger can claim only the standing frame for the direction just committed', () => {
  const claim = {
    ...landing,
    order: 3414,
    phase: 'run-started',
    timing: 'interactive',
    author: { channel: 'trigger', entity: 'e56', scene },
  }
  const check = (frame, cause = claim) =>
    lastLanding({
      completion: { ...ready, mode: 'dialogue' },
      causes: [cause],
      paints: [draw(112, frame)],
    })
  const right = check(9)
  assert.deepEqual(right.findings, [])
  assert.equal(right.route[0][0].triggerClaim, 3414)
  assert.equal(check(9, { ...claim, order: 3417 }).route[0][0].triggerClaim, undefined)
  const wrong = check(3)
  assert.deepEqual(
    wrong.findings.map(({ issue, paint }) => [issue, paint]),
    [['walk-pose-outside-native-cycle', 487]],
  )
})
