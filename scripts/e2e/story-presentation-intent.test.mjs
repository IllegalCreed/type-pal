import assert from 'node:assert/strict'
import test from 'node:test'
import { verifyStoryHolds } from './story-hold-schedule.mjs'
import { verifyStoryWaits } from './story-presentation-intent.mjs'
import { verifyOpeningMotionCadence } from './world-paint-clock.mjs'

test('a loadScene occurrence cannot authorize an extra gameplay wait after its fade', () => {
  const base = {
    events: [{ kind: 'scene-lifecycle', phase: 'ready', scene: 's004', sceneVisit: 4, order: 5 }],
    causes: [
      {
        phase: 'wait-start',
        scene: 's004',
        sceneVisit: 4,
        order: 10,
        runId: 7,
        waitId: 3,
        ms: 340,
        deadline: 350,
        occurrence: {
          id: 9,
          path: ['initial', 0],
          command: { kind: 'leaf', command: { kind: 'loadScene', scene: 's004' } },
        },
      },
      { phase: 'wait-end', waitId: 3, order: 20, reason: 'deadline' },
      {
        phase: 'run-started',
        runId: 8,
        order: 30,
        sceneVisit: 4,
        author: { channel: 'auto', scene: 's004', entity: 'e76' },
      },
    ],
  }
  // Legal timer/run/occurrence fields do not make the old un-authored 340ms wait intentional.
  // The positive producer runs through the actual fade in main.auto-scene-transitions.test.ts.
  assert.throws(() => verifyStoryWaits(base), /un-authored scene-load gameplay wait/)
})

test('story presentation verifies the native landing paint and timer before a touch turn', () => {
  const self = { scene: 's005', entity: 'e124' }
  const occurrence = {
    id: 3,
    self,
    path: ['initial', 0],
    timing: 'interactive',
    command: { kind: 'leaf', command: { kind: 'faceEntityToParty', target: self } },
  }
  const scene = { scene: self.scene, sceneVisit: 1 }
  const previous = { position: [122, 57, 0], facing: 'right' }
  const turned = { ...previous, facing: 'left' }
  const party = { position: [120, 57, 0] }
  const poses = (state) => ({ party: { state: party }, [self.entity]: { state } })
  const clock = (frameId, now) => ({ frameId, now })
  const first = clock(3, 200),
    held = clock(4, 250),
    due = clock(5, 300)
  const event = (order, phase, frame, fields = {}) => ({
    ...scene,
    engine: 'reforge',
    order,
    phase,
    clock: frame,
    now: frame.now,
    tick: frame === due ? 8 : 7,
    ...fields,
  })
  const command = { runId: 4, activityId: 5, runnerId: 3, occurrence }
  const trace = {
    renderScope: { afterOrder: 0, throughOrder: 8 },
    events: [
      {
        ...scene,
        kind: 'actor',
        id: 'party',
        order: 2,
        tick: 7,
        source: 'commit:player.input',
        before: { position: [119, 57, 0] },
        state: party,
      },
    ],
    causes: [
      event(1, 'clock', first),
      event(3, 'run-started', first, { runId: 4 }),
      event(4, 'command', first, { ...command, poses: poses(previous) }),
      event(6, 'wait-start', first, { ...command, waitId: 6, ms: 100, deadline: 300 }),
      event(7, 'clock', held),
      event(9, 'clock', due),
      event(10, 'wait-end', due, { ...command, waitId: 6, reason: 'deadline', tick: 7 }),
      event(11, 'leaf-completed', due, {
        ...command,
        source: 'script-runner-core',
        poses: poses(turned),
      }),
      event(12, 'command', due, {
        ...command,
        occurrence: { ...occurrence, id: 4, command: { command: { kind: 'clearDialog' } } },
      }),
    ],
    worldRenders: [
      { ...scene, order: 5, renderId: 3, causalFrame: first },
      { ...scene, order: 8, renderId: 4, causalFrame: held },
      { ...scene, order: 13, renderId: 5, causalFrame: due },
    ],
  }
  const paint = (draw, state) => ({
    ...draw,
    // The actor's sample can be appended after the completed world draw.
    order: draw.order + 1,
    position: state.position.slice(0, 2),
    facing: state.facing,
    drawStatus: 'drawn',
  })
  const draws = trace.worldRenders.map((draw) =>
    paint(draw, draw.renderId === 5 ? turned : previous),
  )
  const waits = verifyStoryWaits(trace, undefined, () => draws)
  assert.deepEqual(
    waits.map(({ touchLandingPaint, start, end }) => [touchLandingPaint, start, end]),
    [[5, 6, 10]],
  )
  const holds = verifyStoryHolds(trace, [self], {
    waits,
    dialogues: [],
    motion: [],
    partyMotion: [],
  })
  assert.deepEqual(
    holds.map(({ reasons }) => reasons[0].kind),
    ['landing-paint', 'wait'],
  )
  const wrongSource = structuredClone(trace)
  wrongSource.causes.find((row) => row.phase === 'leaf-completed').source = 'draw'
  assert.throws(
    () => verifyStoryWaits(wrongSource, undefined, () => draws),
    /interaction turn completion source/,
  )
  const long = structuredClone(trace)
  Object.assign(
    long.causes.find((row) => row.phase === 'wait-start'),
    { ms: 101, deadline: 301 },
  )
  assert.throws(() => verifyStoryWaits(long, undefined, () => draws), /different source beat/)
  assert.throws(
    () => verifyStoryWaits(trace, undefined, () => draws.slice(1)),
    /paint is not visible/,
  )
  assert.throws(
    () =>
      verifyStoryWaits(trace, undefined, () => [...draws.slice(0, 2), paint(draws[2], previous)]),
    /draw differs from the native pose/,
  )
})

test('normal motion must commit on every actual eligible frame, without a time tolerance', () => {
  const clock = (frameId, now) => ({
    engine: 'reforge',
    frameId,
    now,
    realNow: now,
    frozen: false,
    stepping: false,
  })
  const c0 = clock(0, 1000),
    c1 = clock(1, 1050),
    c2 = clock(2, 1100)
  const events = [
    { phase: 'clock', order: 0, clock: c0 },
    { phase: 'clock', order: 2, clock: c1 },
    {
      phase: 'cadence',
      order: 3,
      clock: c1,
      dt: 50,
      frozen: false,
      stepMs: 100,
      before: { tick: 0, accumulator: 0 },
      after: { tick: 0, accumulator: 50 },
    },
    { phase: 'clock', order: 5, clock: c2 },
    {
      phase: 'cadence',
      order: 6,
      clock: c2,
      dt: 50,
      frozen: false,
      stepMs: 100,
      before: { tick: 0, accumulator: 50 },
      after: { tick: 1, accumulator: 0 },
    },
  ]
  const draws = [
    { order: 4, causalFrame: c1 },
    { order: 8, causalFrame: c2 },
  ]
  const moves = [{ order: 7, tick: 1 }]
  assert.equal(verifyOpeningMotionCadence(events, draws, moves, 1, 9).steps, 1)
  assert.throws(() => verifyOpeningMotionCadence(events, draws, [], 1, 9), /eligible step/)
  // The cadence receipt and frame share one clock. Change elapsed time exactly once.
  const slow = structuredClone(events)
  for (const clock of new Set(slow.map((event) => event.clock))) {
    clock.now = 1000 + (clock.now - 1000) * 2
    clock.realNow = clock.now
  }
  assert.deepEqual(
    slow.filter((e) => e.phase === 'cadence').map((e) => e.clock.now),
    [1100, 1200],
  )
  assert.throws(() => verifyOpeningMotionCadence(slow, draws, moves, 1, 9), /elapsed time/)
  const delayed = structuredClone(events)
  delayed.at(-1).after = { tick: 0, accumulator: 100 }
  assert.throws(() => verifyOpeningMotionCadence(delayed, draws, moves, 1, 9), /world step skipped/)
})
