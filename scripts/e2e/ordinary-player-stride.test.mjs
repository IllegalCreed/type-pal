import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  inspectOrdinaryPlayerStride,
  inspectRouteLeaderPaints,
  inspectStoryWalkCycle,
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

test('a swimming leader carries the four-frame phase through a turn', () => {
  // First six real steps of the 150 approach. The two clocks start on
  // different feet. The turn changes groups without resetting the phase.
  const approach = (frames) =>
    frames.map((frame, tick) => ({
      sceneVisit: 1,
      framesPerDir: 4,
      facing: tick < 2 ? 'left' : 'down',
      frame,
      tick,
    }))
  assert.equal(walkCycleFinding(approach([5, 6, 3, 0, 1, 2]), 0), null)
  assert.equal(walkCycleFinding(approach([7, 4, 1, 2, 3, 0]), 2), null)
  assert.deepEqual(walkCycleFinding(approach([5, 6, 1, 2, 3, 0]), 0), {
    issue: 'walk-pose-outside-native-cycle',
    step: 3,
    tick: 2,
    facing: 'down',
    frame: 1,
    expectedFrames: [3],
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

// Reduced from 039 Reforge. The final three adjacent steps fix the
// expected foot, so dropping a claim must change the actual verdict.
// Samples list commit order, world draw order, first composite, grid,
// direction and submitted frame. The capture approached on the other foot.
const follow = {
  phase: 'follow-deer',
  tick: 795,
  runId: 377,
  occurrence: 20447,
  command: 146420,
  stopOrder: 146421,
  completed: 146423,
  samples: [
    [146366, 146367, 4974, 77, 38, 'left', 4],
    [146392, 146393, 4980, 76, 38, 'left', 3],
    [146418, 146426, 4986, 75, 38, 'left', 3],
  ],
}
const capturedFollow = {
  phase: 'follow-deer',
  tick: 962,
  runId: 377,
  occurrence: 20803,
  command: 152482,
  stopOrder: 152480,
  completed: 152485,
  samples: [
    [152425, 152426, 5869, 77, 38, 'left', 5],
    [152451, 152452, 5875, 76, 38, 'left', 3],
    [152478, 152496, 5881, 75, 38, 'left', 3],
  ],
}
const drive = {
  phase: 'drive-deer',
  tick: 914,
  runId: 389,
  occurrence: 20548,
  command: 150592,
  stopOrder: 150590,
  completed: 150644,
  completionTick: 915,
  samples: [
    [150517, 150523, 5692, 66, -2, 'down', 1],
    [150554, 150560, 5698, 67, -2, 'right', 9],
    [150588, 150597, 5704, 68, -2, 'right', 11],
  ],
}
function deerLanding(sample) {
  const { phase, tick, runId, samples } = sample
  const scene = 's048'
  const source = 'commit:player.input'
  const target = { scene, entity: 'e796' }
  const clock = { scene, sceneVisit: 10, tick }
  const run = { ...clock, runId }
  const contact = {
    ...run,
    order: samples.at(-1)[0] + 1,
    phase: 'run-started',
    timing: 'interactive',
    scope: 'flow',
    author: { channel: 'trigger', ...target },
  }
  const turn = {
    ...run,
    order: sample.command,
    phase: 'command',
    occurrence: {
      id: sample.occurrence,
      command: { kind: 'leaf', command: { kind: 'faceEntityToParty', target } },
    },
  }
  const done = {
    ...turn,
    tick: sample.completionTick ?? tick,
    order: sample.completed,
    phase: 'leaf-completed',
  }
  const steps = [],
    moves = [],
    worldRenders = [],
    worlds = [],
    frames = []
  for (const [i, [order, drawOrder, id, x, y, facing, frame]] of samples.entries()) {
    const beat = { ...clock, tick: clock.tick - 2 + i, atMs: 100 * i }
    const to = [x, y, 0]
    const state = { position: to, facing, walking: phase !== 'drive-deer' || i > 0 }
    steps.push({ scene, source, order, to })
    moves.push({ ...beat, order, kind: 'actor', id: 'party', source, state })
    worldRenders.push({ ...beat, order: drawOrder, renderId: i + 1 })
    const position = [16 * (x - y), 8 * (x + y)]
    worlds.push({ scene, cast: [{ id: 'party', position, facing, frame }] })
    frames.push({ id, atMs: beat.atMs + 1, world: i, painted: true, effects: {} })
  }
  const last = moves[2]
  const stop = {
    ...last,
    order: sample.stopOrder,
    source: 'commit:refreshRuntimeProjection',
    before: last.state,
    state: { ...last.state, walking: false },
  }
  const lost = { ...clock, order: stop.order + 1, kind: 'control', before: true, state: false }
  const completion = { scene, mode: 'ready', position: steps.at(-1).to }
  const leg = { context: 'story', phase, replay: { steps }, inputPlan: { completion } }
  const landingFrame = worlds.at(-1).cast[0].frame
  const check = ({
    events = [stop, lost],
    claim = contact,
    end = done,
    frame = landingFrame,
  } = {}) => {
    worlds[2].cast[0].frame = frame
    return inspectStoryWalkCycle(
      { route: { legs: [leg] } },
      { events: [...moves, ...events], causes: [claim, turn, end], worldRenders },
      { engine: 'reforge', worlds, frames, ink: [[]], dialogues: [[]] },
    )
  }
  return { check, contact, stop, lost, done }
}

test('a silent turn completed before the first paint can settle only its own step', () => {
  const { check, stop, lost, contact, done } = deerLanding(follow)
  const accepted = check()
  assert.deepEqual(accepted.findings, [])
  assert.equal(accepted.route[0][2].triggerClaim, 146419)
  for (const frame of [4, 5]) {
    assert.deepEqual(
      check({ frame }).findings.map((f) => [f.issue, f.paint, f.expectedFrames]),
      [['walk-pose-outside-native-cycle', 4986, [3]]],
    )
  }
  const wrongFoot = [['walk-pose-outside-native-cycle', 4986, [5]]]
  const faults = {
    noControlLoss: { events: [stop] },
    noStop: { events: [lost] },
    wrongPosition: { events: [{ ...stop, state: { ...stop.state, position: [76, 38, 0] } }, lost] },
    wrongEntity: { claim: { ...contact, author: { ...contact.author, entity: 'e797' } } },
    nestedScript: { claim: { ...contact, scope: 'script' } },
    wrongRun: { end: { ...done, runId: 389 } },
    wrongCommand: { end: { ...done, occurrence: { ...done.occurrence, id: 20548 } } },
    nextTick: { end: { ...done, tick: 796 } },
    afterPaint: { end: { ...done, order: 146428 } },
  }
  for (const [name, overrides] of Object.entries(faults)) {
    const { findings } = check(overrides)
    assert.deepEqual(
      findings.map((f) => [f.issue, f.paint, f.expectedFrames]),
      wrongFoot,
      name,
    )
  }
})

test('repeated stationary observations may straddle the turn but cannot hide a resumed step', () => {
  const { check, stop, lost } = deerLanding(capturedFollow)
  const first = { ...stop, order: 152484, before: stop.state }
  const second = { ...first, order: 152489 }
  const replay = (a, b) => check({ events: [stop, lost, a, b] })
  const accepted = replay(first, second)
  assert.deepEqual(accepted.findings, [])
  assert.equal(accepted.route[0][2].triggerClaim, 152479)
  const walking = stop.before
  for (const [a, b] of [
    [
      { ...first, state: walking },
      { ...second, before: walking },
    ],
    [first, { ...second, state: walking }],
    [first, { ...second, state: { ...stop.state, facing: 'up' } }],
    [first, { ...second, state: { ...stop.state, position: [76, 38, 0] } }],
  ]) {
    assert.deepEqual(
      replay(a, b).findings.map((f) => [f.issue, f.paint, f.expectedFrames]),
      [['walk-pose-outside-native-cycle', 5881, [4]]],
    )
  }
})

test('the player keeps the rightward stride while the deer is still turning at first paint', () => {
  const { check } = deerLanding(drive)
  assert.deepEqual(check().findings, [])
  assert.deepEqual(
    check({ frame: 9 }).findings.map((f) => [f.issue, f.paint, f.expectedFrames]),
    [['walk-pose-outside-native-cycle', 5704, [11]]],
  )
})
