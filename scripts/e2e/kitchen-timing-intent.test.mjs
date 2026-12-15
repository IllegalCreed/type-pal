import assert from 'node:assert/strict'
import test from 'node:test'
import original from '../../data/extracted/events/all.json' with { type: 'json' }
import author from '../../projects/pal/content/scenes/s003.json' with { type: 'json' }
import { verifyKitchenAutomaticWaits, verifyKitchenHolds } from './kitchen-presentation-intent.mjs'
import { verifyKitchenWaitPlan } from './kitchen-timing-intent.mjs'

// Actual source instructions and canonical author waits, projected to the collector's receipt domain.
function fixture() {
  const ips = [
    35684, 35686, 35688, 35690, 35693, 35695, 35697, 35699, 35701, 35703, 35705, 35707, 356, 364,
    366, 368, 608, 618,
  ]
  const game = ips.map((ip, order) => {
    const command = original.segments[0].commands[ip]
    return {
      phase: 'wait-start',
      order,
      occurrence: { ip, command },
      ...(command.opcode === 9
        ? { type: 'frames', frames: Math.max(1, command.operands[0]) }
        : { type: 'redraw', ms: 60 }),
    }
  })
  const expand = (body) =>
    body.flatMap((command) =>
      command.kind === 'repeat'
        ? Array.from({ length: command.count }, () => expand(command.body)).flat()
        : [command],
    )
  const reforge = [
    ['e47', 'default'],
    ['e56', 'greet-after-guests'],
    ['e62', 'beggar-first-talk'],
  ].flatMap(([entity, behavior]) => {
    const flow = author.entities.find((actor) => actor.id === entity).behaviors.trigger[behavior]
      .flow
    return expand(flow.stages.find((stage) => stage.id === flow.initial).body)
      .filter((command) => command.kind === 'wait')
      .map((command) => ({
        phase: 'wait-start',
        ms: command.ms,
        occurrence: {
          self: { scene: 's003', entity },
          timing: 'interactive',
          command: { kind: 'leaf', command },
        },
      }))
  })
  return { game, reforge }
}

test('003 source one-frame zero operand and canonical greeting waits preserve their intended cadence', () => {
  const { game, reforge } = fixture()
  const receipt = verifyKitchenWaitPlan(game, reforge)
  assert.equal(receipt.length, 18)
  assert.deepEqual(
    receipt.slice(-6).map(({ ip, ms }) => [ip, ms]),
    [
      [356, 100],
      [364, 600],
      [366, 400],
      [368, 200],
      [608, 100],
      [618, 100],
    ],
  )
  assert.deepEqual(
    receipt.slice(0, 12).map((row) => row.ms),
    Array(12).fill(100),
  )
  assert.throws(
    () => verifyKitchenWaitPlan(game, reforge.toSpliced(12, 1)),
    /missing\/extra authored fixed wait/u,
  )
  const wrongSource = structuredClone(game)
  wrongSource[0].occurrence.ip++
  assert.throws(() => verifyKitchenWaitPlan(wrongSource, reforge), /source wait order changed/u)
  const wrongUnits = structuredClone(game)
  wrongUnits[0].frames = 0
  assert.throws(() => verifyKitchenWaitPlan(wrongUnits, reforge), { actual: 0, expected: 1 })
  const change = (mutate, reason) => {
    const rows = structuredClone(reforge)
    mutate(rows[13])
    assert.throws(() => verifyKitchenWaitPlan(game, rows), reason)
  }
  change((row) => {
    row.occurrence.self.entity = 'e62'
  }, /wait belongs to wrong actor/u)
  change((row) => {
    row.occurrence.command.command.ms = 240
  }, /L364: wrong authored wait duration/u)
  change((row) => {
    row.ms = 240
  }, /declared wait differs from actual timer/u)
})

test('003 attributes a source paint after timer expiry only through its verified exit gate', () => {
  const occurrence = {
    id: 2,
    self: { scene: 's003', entity: 'e62' },
    timing: 'auto',
    command: { kind: 'leaf', command: { kind: 'wait', ms: 1300 } },
  }
  const cause = (order, phase, detail = {}) => ({
    order,
    phase,
    sceneVisit: 1,
    runId: 3,
    occurrence,
    ...detail,
  })
  const trace = {
    renderScope: { afterOrder: 0, throughOrder: 8 },
    causes: [
      cause(1, 'command'),
      cause(2, 'wait-start', { waitId: 4 }),
      cause(4, 'wait-end', { waitId: 4 }),
      cause(5, 'gate-wait', { gateId: 6 }),
      cause(7, 'gate-rejected', { gateId: 6 }),
    ],
    worldRenders: [3, 6].map((order) => ({ order, scene: 's003', sceneVisit: 1 })),
  }
  const timing = { automaticWaits: [{ start: 2, exitGate: { order: 5, rejected: 7, draws: [6] } }] }
  assert.deepEqual(
    verifyKitchenHolds(trace, timing).map(({ causes }) => causes[0]),
    [
      { run: 3, reason: 'wait', order: 1 },
      { run: 3, reason: 'source-exit-gate', order: 5 },
    ],
  )
  assert.throws(() => verifyKitchenHolds(trace, {}), /outside real wait lifetime/u)
  const outOfGate = structuredClone(trace)
  outOfGate.worldRenders.push({ order: 8, scene: 's003', sceneVisit: 1 })
  assert.throws(() => verifyKitchenHolds(outOfGate, timing), /outside real wait lifetime/u)
})

test('003 attributes post-deadline staircase paints only to the verified automatic wake', () => {
  const occurrence = {
    id: 2,
    self: { scene: 's003', entity: 'e62' },
    timing: 'auto',
    command: { kind: 'leaf', command: { kind: 'wait', ms: 200 } },
  }
  const trace = {
    renderScope: { afterOrder: 0, throughOrder: 12 },
    causes: ['command', 'wait-start', 'wait-end', 'leaf-completed', 'gate-wait', 'gate-ready'].map(
      (phase, i) => ({
        phase,
        order: [1, 2, 4, 5, 6, 10][i],
        sceneVisit: 1,
        runId: 3,
        occurrence,
        ...(phase.startsWith('wait-') ? { waitId: 4 } : {}),
        ...(phase.startsWith('gate-') ? { gateId: 8 } : {}),
      }),
    ),
    worldRenders: [3, 7, 9].map((order) => ({ order, scene: 's003', sceneVisit: 1 })),
  }
  const wake = { order: 6, ready: 10, draws: [7, 9] }
  const inspect = (patch) =>
    verifyKitchenHolds(trace, {
      automaticWaits: [{ start: 2, end: 4, touchWake: { ...wake, ...patch } }],
    })
  assert.deepEqual(
    inspect().map(({ causes }) => causes[0].reason),
    ['wait', 'staircase-touch-gate', 'staircase-touch-gate'],
  )
  for (const patch of [{ draws: [7] }, { order: 7 }, { ready: 9 }])
    assert.throws(() => inspect(patch), /outside real wait lifetime/u)
})

test('003 a timer from the inn survives a recorder change only in its original scene session', () => {
  const scene = 's003'
  const command = author.entities.find((entry) => entry.id === 'e62').behaviors.auto.default.flow
    .stages[0].body[1].body[5]
  assert.deepEqual(command, { kind: 'wait', ms: 1300 })
  const activation = {
    entity: 'e62',
    activityId: 19,
    sceneSession: 's003:3',
    epoch: 3,
    aborted: false,
  }
  const lifecycle = { scene, sceneSession: activation.sceneSession, activations: [activation] }
  const owner = {
    runId: 20,
    activityId: 19,
    occurrence: {
      id: 88,
      timing: 'auto',
      self: { scene, entity: 'e62' },
      command: { kind: 'leaf', command },
    },
  }
  const event = (order, phase, now, detail = {}) => ({
    engine: 'reforge',
    scene,
    sceneVisit: order < 0 ? 3 : 1,
    lifecycle,
    order,
    chapterCauseOrder: 100 + order - (order > 0 ? 1 : 0),
    phase,
    now,
    clock: { frameId: now === 0 ? 1 : now === 1200 ? 2 : 3, now },
    ...detail,
  })
  const start = event(-1, 'wait-start', 0, { ...owner, waitId: 5, ms: 1300, deadline: 1300 })
  const end = event(3, 'wait-end', 1300, { ...owner, waitId: 5, reason: 'deadline' })
  const history = {
    causes: [event(-2, 'command', 0, owner), start],
    previous: { raw: { worldRenders: [{ scene, sceneVisit: 3 }] } },
  }
  const next = event(4, 'command', 1300, { runId: 20, activityId: 19 })
  const inspect = (patch) =>
    verifyKitchenAutomaticWaits(
      {
        initialCauses: [],
        renderScope: { afterOrder: 0, throughOrder: 5 },
        causes: [
          event(0, 'clock', 1200, { frozen: false }),
          event(2, 'clock', 1300, { frozen: false }),
          { ...end, ...patch },
          next,
        ],
        worldRenders: [1, 5].map((order) => ({ scene, sceneVisit: 1, order })),
      },
      history,
    )
  assert.deepEqual(inspect({}), [{ actor: 'e62', start: -1, end: 3, next: 4, ms: 1300 }])
  assert.throws(() => inspect({ lifecycle: { ...lifecycle, sceneSession: 's003:4' } }), /session/)
  assert.throws(
    () => inspect({ lifecycle: { ...lifecycle, activations: [{ ...activation, epoch: 4 }] } }),
    /activation/,
  )
  assert.throws(() => inspect({ sceneVisit: 2 }), /visit/)
  assert.throws(
    () => inspect({ chapterCauseOrder: end.chapterCauseOrder + 1 }),
    /discontinuous timer history/,
  )
  assert.equal(start.sceneVisit, 3)
})
