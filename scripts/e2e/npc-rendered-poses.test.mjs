import assert from 'node:assert/strict'
import test from 'node:test'
import { compareNpcStateTraces, renderedPoseEvidence } from './npc-transition-contract.mjs'
import { actor, drawnSample } from './npc-transition-fixture.mjs'

test('equal frame numbers cannot pass when either side lacks actual draw evidence', () => {
  const baseline = {
    events: [
      actor(1, 'e56', [124, 45, 0], null, { frame: 9, sprite: 55 }),
      {
        ...actor(2, 'e56', [124, 45, 0], null, {
          frame: 9,
          frameSource: 'drawn',
          drawStatus: 'drawn',
        }),
        kind: 'actor-render',
        source: 'render:world',
      },
    ],
  }
  const gaps = (a, b) =>
    compareNpcStateTraces(a, b, '002').findings.filter(
      ({ id, field }) => id === 'e56' && field === 'render-evidence-source',
    )
  assert.deepEqual(gaps(baseline, baseline), [])
  const selected = structuredClone(baseline)
  Object.assign(selected.events[1].state, {
    frameSource: 'selected',
    drawStatus: 'world-pass-only',
  })
  for (const [a, b] of [
    [baseline, selected],
    [selected, baseline],
    [selected, selected],
  ])
    assert.equal(gaps(a, b).length, 1)
  assert.equal(gaps(baseline, { events: [baseline.events[0]] }).length, 1)
  const absent = structuredClone(baseline)
  Object.assign(absent.events[1].state, {
    frame: null,
    frameSource: 'none',
    drawStatus: 'not-drawn',
  })
  assert.deepEqual(
    gaps(absent, absent),
    [],
    'an explicitly absent draw differs from missing instrumentation',
  )
})

test('animation comparison uses drawn frames, not direction-local state indices', () => {
  const make = (localStateFrames) => ({
    events: [
      ['up', 6],
      ['down', 0],
      ['up', 6],
    ].flatMap(([facing, frame], index) => {
      const state = actor(index * 2 + 1, 'e56', [124, 45, 0], null, {
        facing,
        frame: localStateFrames ? 0 : frame,
        sprite: 55,
      })
      return [
        state,
        {
          ...state,
          order: state.order + 1,
          kind: 'actor-render',
          source: 'render:world',
          state: { ...state.state, frame, frameSource: 'drawn', drawStatus: 'drawn' },
        },
      ]
    }),
  })
  const game = make(true),
    reforge = make(false),
    findings = (candidate) =>
      compareNpcStateTraces(game, candidate, '002').findings.filter(
        ({ id, field }) => id === 'e56' && field !== 'render-hold-attribution',
      )
  assert.deepEqual(findings(reforge), [])
  // The state indices remain unchanged; an actual wrong drawn frame must still fail.
  reforge.events[3].state.frame = 1
  assert.deepEqual(
    findings(reforge).map(({ type, field }) => [type, field]),
    [['actor-render-sequence', 'rendered-pose']],
  )
})

test('screen culling is separate from draw-call evidence', () => {
  const make = (drawStatus) => ({
    worldRenders: [
      {
        kind: 'world-render',
        scene: 's003',
        sceneVisit: 1,
        renderId: 1,
        order: 1,
        atMs: 1,
        tick: 1,
        view: {
          camera: { x: 200, y: 0 },
          canvasSize: [320, 200],
          transform: [1, 0, 0, 1, 0, 0],
          pixelRounding: 'unrounded',
        },
      },
    ],
    events: [
      {
        ...actor(1, 'e56', [4.875, -2.25, 0], null, {
          frame: drawStatus === 'drawn' ? 6 : null,
          frameSource: drawStatus === 'drawn' ? 'drawn' : 'none',
          drawStatus,
          geometry: { worldRect: [110, 20, 8, 8] },
        }),
        kind: 'actor-render',
        source: 'render:world',
        renderId: 1,
        throughRenderId: 1,
        throughOrder: 1,
        throughAtMs: 1,
        atMs: 1,
        tick: 1,
      },
    ],
  })
  for (const status of ['not-drawn', 'drawn']) {
    const trace = make(status)
    const [pose] = renderedPoseEvidence(trace, 'e56', 's003')
    assert.equal(pose.screenVisible, false)
    assert.equal(pose.drawStatus, status)
    assert.deepEqual(pose.screenRect, [-90, 20, 8, 8])
    // Feet at (114, 21) anchor the eight-pixel sprite at x=110. Move the viewport until one pixel overlaps.
    trace.worldRenders[0].view.camera.x = 117
    const [edge] = renderedPoseEvidence(trace, 'e56', 's003')
    assert.equal(edge.screenVisible, true)
    assert.deepEqual(edge.screenRect, [-7, 20, 8, 8])
  }
})

test('render evidence retains stationary holds and their original clocks', () => {
  const events = [
    { atMs: 100, tick: 1, renderId: 1 },
    { atMs: 800, tick: 8, renderId: 2 },
  ].map((clocks, index) => ({
    ...actor(index + 1, 'e56', [124, 45, 0], null, { frame: 9 }),
    kind: 'actor-render',
    source: 'render:world',
    sceneVisit: 1,
    ...clocks,
  }))
  assert.deepEqual(
    renderedPoseEvidence({ events }, 'e56', 's003').map((event) => ({
      order: event.order,
      atMs: event.atMs,
      tick: event.tick,
      renderId: event.renderId,
      sceneVisit: event.sceneVisit,
      position: event.position,
      frame: event.frame,
    })),
    [
      { order: 1, atMs: 100, tick: 1, renderId: 1, sceneVisit: 1, position: [124, 45], frame: 9 },
      { order: 2, atMs: 800, tick: 8, renderId: 2, sceneVisit: 1, position: [124, 45], frame: 9 },
    ],
  )
})

test('lossless render spans expand through each actual world draw and reject missing clocks', () => {
  const worldRenders = [
    { order: 10, renderId: 1, atMs: 100, tick: 1 },
    { order: 12, renderId: 2, atMs: 116, tick: 1 },
    { order: 13, renderId: 3, atMs: 200, tick: 2 },
  ].map((clock) => ({ ...clock, kind: 'world-render', sceneVisit: 1, scene: 's003' }))
  const events = [
    {
      ...actor(11, 'e56', [124, 45, 0], null, { frame: 9 }),
      kind: 'actor-render',
      source: 'render:world',
      renderId: 1,
      tick: 1,
      atMs: 100,
      throughRenderId: 3,
      throughAtMs: 200,
      throughOrder: 13,
    },
  ]
  assert.deepEqual(
    renderedPoseEvidence({ events, worldRenders }, 'e56').map(
      ({ order, renderId, atMs, tick }) => ({ order, renderId, atMs, tick }),
    ),
    [
      { order: 11, renderId: 1, atMs: 100, tick: 1 },
      { order: 12, renderId: 2, atMs: 116, tick: 1 },
      { order: 13, renderId: 3, atMs: 200, tick: 2 },
    ],
  )
  assert.throws(
    () => renderedPoseEvidence({ events, worldRenders: [worldRenders[0], worldRenders[2]] }, 'e56'),
    /incomplete render span/,
  )
})

test('hold duration keeps elapsed draws separate from engine-local tick counters', () => {
  const make = () => ({
    events: [9, 10, 9, 11, 9].flatMap((frame, index) => {
      const move = {
        ...actor(
          index * 2,
          'e56',
          [124 + index / 4, 45, 0],
          index ? { position: [124 + (index - 1) / 4, 45, 0] } : null,
          { frame, facing: 'right', sprite: 55 },
        ),
        sceneVisit: 1,
        tick: index,
        atMs: index * 100,
      }
      return [move, { ...drawnSample(move), renderId: index + 1 }]
    }),
  })
  const baseline = make(),
    delayed = make(),
    rephased = make(),
    sameTicksDelayed = make()
  for (const event of delayed.events)
    if (event.tick >= 2) {
      event.tick += 7
      event.atMs += 700
    }
  for (const event of rephased.events) if (event.tick >= 2) event.tick += 1
  for (const event of sameTicksDelayed.events) if (event.tick >= 2) event.atMs += 17
  const holds = (trace) =>
    compareNpcStateTraces(baseline, trace, '002').findings.filter(
      ({ id, field }) => id === 'e56' && field.startsWith('render-hold'),
    )
  for (const candidate of [baseline, rephased]) {
    const gaps = holds(candidate)
    assert.equal(gaps.length, 1, 'equal observed duration does not prove authored/input timing')
    assert.equal(gaps[0].field, 'render-hold-attribution')
    assert.deepEqual(
      gaps[0].reforge.map(({ elapsedMs }) => elapsedMs),
      [100, 100, 100],
    )
  }
  const findings = holds(delayed)
  assert.equal(findings.length, 1)
  assert.equal(findings[0].type, 'evidence-gap')
  assert.equal(findings[0].field, 'render-hold-attribution')
  assert.deepEqual(
    findings[0].game.map(({ elapsedMs }) => elapsedMs),
    [100, 100, 100],
  )
  assert.deepEqual(
    findings[0].reforge.map(({ elapsedMs }) => elapsedMs),
    [800, 100, 100],
  )
  const hiddenByTicks = holds(sameTicksDelayed)
  assert.equal(hiddenByTicks.length, 1, 'equal ticks cannot conceal a different draw duration')
  assert.equal(hiddenByTicks[0].reforge[0].elapsedMs, 117)
  assert.equal(hiddenByTicks[0].reforge[0].ticks, 1)
  const wrongFrame = structuredClone(sameTicksDelayed)
  wrongFrame.events.find(
    (event) => event.kind === 'actor-render' && event.order === 3,
  ).state.frame = 7
  const wrong = compareNpcStateTraces(baseline, wrongFrame, '002').findings.filter(
    ({ id }) => id === 'e56',
  )
  assert(wrong.some(({ field }) => field === 'render-hold-attribution'))
  assert(wrong.some(({ field }) => field === 'rendered-pose'))
  assert(!wrong.some(({ field }) => field === 'render-evidence-source'))
})

test('every stationary rendered pose is compared, even when both tracks already animated', () => {
  const trace = {
    events: [
      actor(1, 'e56', [124, 45, 0], null, { frame: 9, facing: 'right' }),
      ...[9, 6, 3, 9].map((frame, index) => ({
        ...actor(index + 2, 'e56', [124, 45, 0], null, {
          frame,
          frameSource: 'drawn',
          drawStatus: 'drawn',
          facing: ['right', 'up', 'left', 'right'][index],
        }),
        kind: 'actor-render',
        source: 'render:world',
      })),
    ],
  }
  assert.deepEqual(
    compareNpcStateTraces(trace, structuredClone(trace), '002').findings.filter(
      ({ id, field }) => id === 'e56' && field !== 'render-hold-attribution',
    ),
    [],
  )
  for (const [index, frame] of [10, 8, 5, 11].entries()) {
    const changed = structuredClone(trace)
    changed.events[index + 1].state.frame = frame
    assert(
      compareNpcStateTraces(trace, changed, '002').findings.some(
        ({ id, type }) => id === 'e56' && type === 'actor-render-sequence',
      ),
    )
  }
})
