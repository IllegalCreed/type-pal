import assert from 'node:assert/strict'
import test from 'node:test'
import {
  canonicalPosition,
  compareNpcStateTraces,
  movementCadence,
  movementFrameEvidence,
  movementFrameParity,
  movementTransitions,
} from './npc-transition-contract.mjs'
import { actor } from './npc-transition-fixture.mjs'

test('canonical positions compare pixel and tile coordinates in one space', () => {
  assert.deepEqual(canonicalPosition([1264, 1096]), canonicalPosition([108, 29, 0]))
})

test('equal movement and frames do not conceal a translated NPC route', () => {
  const make = (offset, pixels = false) => ({
    events: [0, 0.25, 0.5].flatMap((delta, index) => {
      const position = (x) => (pixels ? [16 * (x - 45), 8 * (x + 45)] : [x, 45, 0]),
        move = actor(
          index * 2,
          'e56',
          position(124 + delta + offset),
          index ? { position: position(124 + delta - 0.25 + offset) } : null,
          { frame: index, sprite: 55 },
        )
      return [
        move,
        { ...move, order: move.order + 1, kind: 'actor-render', source: 'render:world' },
      ]
    }),
  })
  const findings = (candidate) =>
    compareNpcStateTraces(make(0, true), candidate, '002').findings.filter(
      ({ id, type }) => id === 'e56' && type === 'actor-position-boundary',
    )
  assert.deepEqual(findings(make(0)), [])
  assert.deepEqual(
    findings(make(1)).map(({ boundary, game, reforge }) => ({ boundary, game, reforge })),
    [
      { boundary: 'initial', game: [124, 45], reforge: [125, 45] },
      { boundary: 'final', game: [124.5, 45], reforge: [125.5, 45] },
    ],
  )
})

test('a move before scene exit cannot borrow a render from the next visit', () => {
  const move = actor(1, 'e56', [124.25, 45, 0], { position: [124, 45, 0] }, { frame: 10 }),
    render = { ...move, kind: 'actor-render', source: 'render:world' },
    events = [
      move,
      { kind: 'scene', order: 2, scene: 's001' },
      { kind: 'scene', order: 3, scene: 's003' },
      { ...render, order: 4 },
    ]
  assert.equal(movementFrameEvidence({ events }, 'e56', 's003')[0].frame, null)
  // The same position really presented before leaving remains valid evidence.
  events.splice(1, 0, { ...render, order: 1.5 })
  assert.equal(movementFrameEvidence({ events }, 'e56', 's003')[0].renderOrder, 1.5)
})

test('a new scene visit baseline is not a movement commit from an earlier visit', () => {
  const events = [
    { ...actor(1, 'e56', [124, 45, 0], null), sceneVisit: 1 },
    { kind: 'scene', order: 2, scene: 's001', sceneVisit: 2 },
    { kind: 'scene', order: 3, scene: 's003', sceneVisit: 3 },
    { ...actor(4, 'e56', [125, 45, 0], null), sceneVisit: 3 },
    {
      ...actor(5, 'e56', [125.25, 45, 0], { position: [125, 45, 0] }),
      sceneVisit: 3,
    },
  ]
  assert.deepEqual(
    movementTransitions({ events }, 'e56').map(({ order }) => order),
    [5],
  )
})

test('different intermediate move samples require semantic leg alignment instead of global nth-frame matching', () => {
  const make = (positions) => ({
    events: positions.flatMap((col, index) => {
      const move = actor(
        index * 2,
        'e56',
        [col, 45, 0],
        index ? { position: [positions[index - 1], 45, 0] } : null,
        { frame: index % 3, sprite: 55 },
      )
      return [
        move,
        { ...move, kind: 'actor-render', source: 'render:world', order: move.order + 1 },
      ]
    }),
  })
  const findings = compareNpcStateTraces(
    make([124, 124.5, 125]),
    make([124, 124.375, 124.75, 125]),
    '002',
  ).findings.filter(({ id }) => id === 'e56')
  assert(
    findings.some(
      ({ type, field }) => type === 'evidence-gap' && field === 'movement-leg-alignment',
    ),
  )
  assert(
    !findings.some(({ type }) =>
      ['movement-count', 'actor-frame-sequence', 'actor-render-sequence'].includes(type),
    ),
  )
})

test('a later split endpoint cannot hide an earlier wrong pose at a common movement commit', () => {
  const make = (split) => {
    const positions = split ? [124, 124.5, 124.875, 125] : [124, 124.5, 125]
    return {
      events: positions.flatMap((col, index) => {
        const move = actor(
          index * 10,
          'e56',
          [col, 45, 0],
          index ? { position: [positions[index - 1], 45, 0] } : null,
          { sprite: 55 },
        )
        const render = {
          ...move,
          kind: 'actor-render',
          source: 'render:world',
          order: move.order + 1,
          state: { ...move.state, frame: index ? 6 : 1, frameSource: 'drawn', drawStatus: 'drawn' },
        }
        return [move, render]
      }),
    }
  }
  const game = make(false),
    reforge = make(true)
  const findings = () =>
    compareNpcStateTraces(game, reforge, '002').findings.filter(({ id }) => id === 'e56')
  assert(!findings().some(({ field }) => field === 'movement-frame'))
  const arrival = reforge.events.find(
    (event) => event.kind === 'actor-render' && event.order === 11,
  )
  reforge.events.push({ ...structuredClone(arrival), order: 12 })
  arrival.state.frame = 0
  assert(findings().some(({ field }) => field === 'movement-leg-alignment'))
  assert(
    findings().some(({ field }) => field === 'movement-frame'),
    'the extra arrival pose must fail independently of the later unmatched endpoint',
  )
  const shorter = make(false)
  shorter.events = shorter.events.slice(0, 4)
  const tail = structuredClone(shorter.events.at(-1))
  tail.order = 40
  tail.state.frame = 0
  shorter.events.push(tail)
  for (const [a, b] of [
    [shorter, game],
    [game, shorter],
  ]) {
    const fields = compareNpcStateTraces(a, b, '002')
      .findings.filter(({ id }) => id === 'e56')
      .map(({ field }) => field)
    assert(fields.includes('movement-leg-alignment'))
    assert(
      !fields.includes('movement-frame') && !fields.includes('rendered-pose'),
      'the unmatched stationary tail is not a shared-commit frame',
    )
  }
})

test('a later route difference cannot mask initial appearance or an inter-draw pose at a shared stop', () => {
  const make = (positions) => ({
    events: positions.flatMap((col, index) => {
      const state = actor(
        index * 10,
        'e56',
        [col, 45, 0],
        index ? { position: [positions[index - 1], 45, 0] } : null,
        { sprite: 55 },
      )
      return [
        state,
        ...[1, 2, 3].map((offset) => ({
          ...state,
          order: state.order + offset,
          kind: 'actor-render',
          source: 'render:world',
          state: {
            ...state.state,
            frame: index ? 6 : 3,
            frameSource: 'drawn',
            drawStatus: 'drawn',
          },
        })),
      ]
    }),
  })
  const game = make([124, 124.5, 125]),
    reforge = make([124, 124.5, 124.875, 125])
  const poses = (candidate) =>
    compareNpcStateTraces(game, candidate, '002').findings.filter(
      ({ id, field }) => id === 'e56' && field === 'rendered-pose',
    )
  assert.deepEqual(poses(reforge), [])
  const missingAppearance = structuredClone(reforge)
  missingAppearance.events = missingAppearance.events.filter(
    (event) => event.kind !== 'actor-render' || event.order >= 10,
  )
  assert.equal(poses(missingAppearance).length, 1)
  const flash = structuredClone(reforge)
  flash.events.find((event) => event.order === 12).state.frame = 0
  assert.equal(poses(flash).length, 1, 'first draw is correct, but the following flash must fail')
  assert(
    !compareNpcStateTraces(game, flash, '002').findings.some(
      ({ id, field }) => id === 'e56' && field === 'movement-frame',
    ),
  )
})

test('005 includes Xianglan movement frames, not only Zhang Si', () => {
  const make = (lastFrame) => ({
    events: [
      { ...actor(1, 'e83', [100, 50, 0], null, { frame: 0 }), scene: 's004' },
      ...[1, 0, lastFrame].flatMap((frame, index) => {
        const move = {
          ...actor(
            index * 2 + 2,
            'e83',
            [100 + (index + 1) / 4, 50, 0],
            { position: [100 + index / 4, 50, 0] },
            { frame },
          ),
          scene: 's004',
        }
        return [
          move,
          { ...move, kind: 'actor-render', order: move.order + 1, source: 'render:world' },
        ]
      }),
    ],
  })
  assert(
    compareNpcStateTraces(make(2), make(1), '005').findings.some(
      (e) => e.id === 'e83' && e.type === 'actor-frame-sequence',
    ),
  )
})

test('cadence exposes a compressed same-batch movement', () => {
  const trace = {
    events: [
      actor(1, 'e26', [100, 20, 0], null),
      actor(2, 'e26', [100.5, 20, 0], { position: [100, 20, 0] }),
      actor(3, 'e26', [101, 20, 0], { position: [100.5, 20, 0] }),
      actor(4, 'e26', [101.5, 20, 0], { position: [101, 20, 0] }),
    ],
  }
  trace.events.forEach((event, index) => {
    event.atMs = index
  })
  const cadence = movementCadence(trace, 'e26')
  assert.equal(cadence.count, 3)
  assert.equal(cadence.burstFraction, 1)
})

test('frame sequence mismatch is a finding even when both sides animate', () => {
  const scenes = {
    e19: 's001',
    e62: 's003',
    e83: 's004',
    e84: 's004',
    e123: 's005',
    e124: 's005',
    e127: 's005',
    party: 's005',
  }
  const make = (frames) => ({
    events: [
      ...['e19', 'e62', 'e83', 'e84', 'e124', 'e127', 'party'].map((id) =>
        actor(1, id, [10, 10, 0], null, { frame: 0, sprite: 'npc' }),
      ),
      ...frames.flatMap((frame, index) => {
        const move = actor(
          index * 2 + 2,
          'e123',
          [10 + index * 0.5, 10, 0],
          index ? { position: [10 + (index - 1) * 0.5, 10, 0] } : null,
          { frame, sprite: 'npc' },
        )
        return [
          move,
          { ...move, kind: 'actor-render', order: move.order + 1, source: 'render:world' },
        ]
      }),
      { kind: 'control', order: 20, state: true },
    ],
    pages: [{ page: { lines: ['测试'] } }],
  })
  const game = make([0, 1, 0, 2, 0, 1, 0, 2, 0])
  const reforge = make([0, 1, 0, 1, 0, 1, 0, 1, 0])
  const wrongOrder = make([0, 1, 2, 0, 1, 2, 0, 1, 0])
  for (const trace of [game, reforge, wrongOrder])
    for (const event of trace.events) if (event.id) event.scene = scenes[event.id]
  const comparison = compareNpcStateTraces(game, reforge, '005')
  assert.equal(
    comparison.violations.some(
      (finding) => finding.type === 'actor-frame-sequence' && finding.id === 'e123',
    ),
    true,
  )
  assert(
    compareNpcStateTraces(game, wrongOrder, '005').violations.some(
      (finding) => finding.type === 'actor-frame-sequence' && finding.id === 'e123',
    ),
    'equal frame vocabulary must not hide a different playback order',
  )
})

test('movement frames bind to exact commits, not pauses, idle samples or stale pre-render caches', () => {
  const trace = {
    events: [
      actor(0, 'e59', [0, 0, 0], null, { frame: 0 }),
      actor(1, 'e59', [0.25, 0, 0], { position: [0, 0, 0] }, { frame: 0 }),
      {
        ...actor(2, 'e59', [0.25, 0, 0], { position: [0.25, 0, 0] }, { frame: 1 }),
        kind: 'actor-render',
        source: 'render:world',
      },
      {
        ...actor(3, 'e59', [0.25, 0, 0], { position: [0.25, 0, 0] }, { frame: 0 }),
        kind: 'actor-render',
        source: 'render:world',
      },
      actor(30, 'e59', [0.5, 0, 0], { position: [0.25, 0, 0] }, { frame: 1 }),
      {
        ...actor(31, 'e59', [0.5, 0, 0], { position: [0.5, 0, 0] }, { frame: 2 }),
        kind: 'actor-render',
        source: 'render:world',
      },
    ],
  }
  const evidence = movementFrameEvidence(trace, 'e59', 's003')
  assert.deepEqual(
    evidence.map(({ order, renderOrder, frame }) => ({ order, renderOrder, frame })),
    [
      { order: 1, renderOrder: 2, frame: 1 },
      { order: 30, renderOrder: 31, frame: 2 },
    ],
  )
  const missing = movementFrameEvidence(
    { events: trace.events.filter((e) => e.order !== 31) },
    'e59',
    's003',
  )
  assert.equal(
    missing[1].frame,
    null,
    'missing rendered evidence must not reuse the stale frame cache',
  )
})

test('offscreen movement needs actual same-visit draw geometry, never a missing visible frame', () => {
  const make = (drawn) => {
    const clock = {
      kind: 'world-render',
      order: 3,
      atMs: 3,
      tick: 1,
      renderId: 1,
      scene: 's003',
      sceneVisit: 1,
      view: { camera: [1120, 1264], canvasSize: [320, 200], transform: [1, 0, 0, 1, 0, 0] },
    }
    return {
      worldRenders: [clock],
      events: [
        actor(1, 'e60', [134, 43.5, 0], null),
        actor(2, 'e60', [134, 43.25, 0], { position: [134, 43.5, 0] }),
        {
          ...actor(4, 'e60', [134, 43.25, 0], null, {
            frame: drawn ? 8 : null,
            frameSource: drawn ? 'drawn' : 'none',
            drawStatus: drawn ? 'drawn' : 'not-drawn',
            geometry: { worldRect: [1442, 1377, 21, 48] },
          }),
          kind: 'actor-render',
          source: 'render:world',
          atMs: 3,
          tick: 1,
          renderId: 1,
          throughRenderId: 1,
          throughOrder: 3,
          throughAtMs: 3,
        },
      ],
    }
  }
  const game = make(false),
    reforge = make(true)
  assert.equal(movementFrameParity(game, reforge, 'e60', 's003').missing, false)
  assert.equal(movementFrameParity(game, reforge, 'e60', 's003').equal, true)
  for (const mutate of [
    (trace) => trace.events.pop(),
    (trace) => {
      trace.events[2].sceneVisit = 2
      trace.worldRenders[0].sceneVisit = 2
    },
    (trace) => {
      trace.events[2].state.visible = false
    },
    (trace) => {
      trace.events[2].state.position = [134, 43, 0]
    },
    (trace) => {
      trace.events[2].state.facing = 'up'
    },
    (trace) => {
      trace.events[2].state.geometry.worldRect[0] = 1439
    },
    (trace) => {
      trace.events[2].state.geometry.worldRect[2] = 0
    },
    (trace) => {
      trace.events[2].state.geometry.worldRect[3] = -48
    },
    (trace) => {
      trace.worldRenders[0].view.canvasSize = []
    },
    (trace) => {
      trace.worldRenders[0].view.canvasSize[0] = 0
    },
    (trace) => {
      trace.worldRenders[0].view.transform = [0, 0, 0, 0, 0, 0]
    },
    (trace) => {
      trace.worldRenders[0].view.transform = [Number.MAX_VALUE, 0, 0, Number.MAX_VALUE, 0, 0]
    },
    (trace) => {
      trace.worldRenders[0].view.transform = [Number.MAX_VALUE, 0, 0, 1, 0, 0]
    },
    (trace) => {
      trace.worldRenders.unshift({ ...trace.worldRenders[0], renderId: 0, order: 2.5 })
    },
  ]) {
    const changed = structuredClone(game)
    mutate(changed)
    assert.equal(movementFrameParity(changed, reforge, 'e60', 's003').missing, true)
  }
  const missingClock = structuredClone(game)
  missingClock.worldRenders = []
  assert.throws(
    () => movementFrameParity(missingClock, reforge, 'e60', 's003'),
    /incomplete render span/u,
  )
})
