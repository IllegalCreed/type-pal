import assert from 'node:assert/strict'
import test from 'node:test'
import { compareNpcStateTraces } from './npc-transition-contract.mjs'
import { actor } from './npc-transition-fixture.mjs'

function openingTerminalFixture(split) {
  const rows = split ? [-12.875, -12.5, -12.125, -12] : [-12.875, -12.5, -12],
    frames = split ? [2, 0, 1, 0] : [2, 0, 0],
    worldRenders = [],
    events = []
  for (const [index, row] of rows.entries()) {
    const state = {
      ...actor(
        index * 10,
        'e10',
        [60, row, 0],
        index ? { position: [60, rows[index - 1], 0] } : null,
        { sprite: 'sprite-21' },
      ),
      scene: 's001',
      tick: index,
    }
    events.push(state)
    for (const offset of [1, 3]) {
      const clock = {
        kind: 'world-render',
        order: state.order + offset,
        renderId: worldRenders.length + 1,
        scene: 's001',
        sceneVisit: 1,
        tick: index,
        atMs: index * 100 + offset,
        view: { camera: [1100, 300], canvasSize: [320, 200], transform: [1, 0, 0, 1, 0, 0] },
      }
      worldRenders.push(clock)
      events.push({
        ...state,
        ...clock,
        order: clock.order + 1,
        kind: 'actor-render',
        source: 'render:world',
        state: {
          ...structuredClone(state.state),
          frame: frames[index],
          frameSource: 'drawn',
          drawStatus: 'drawn',
          geometry: { worldRect: [16 * (60 - row) - 10, 8 * (60 + row) + 7 - 47, 20, 47] },
        },
      })
    }
  }
  return { events, worldRenders }
}

test('approved opening final half-cell is a local alignment, not an actor exemption', () => {
  const game = openingTerminalFixture(false),
    reforge = openingTerminalFixture(true),
    before = structuredClone([game, reforge]),
    compare = (candidate) => compareNpcStateTraces(game, candidate, '001')
  const result = compare(reforge)
  assert.deepEqual(
    result.acceptedDifferences.map(({ id, type }) => [id, type]),
    [['e10', 'accepted-difference']],
  )
  assert(
    !result.findings.some(
      ({ id, field }) =>
        id === 'e10' &&
        ['movement-leg-alignment', 'rendered-pose', 'movement-frame'].includes(field),
    ),
  )
  assert.deepEqual(
    [game, reforge],
    before,
    'approval must not edit, drop or shift original evidence',
  )

  const laterPose = structuredClone(reforge)
  laterPose.events.at(-1).state.frame = 2
  assert.equal(
    compare(laterPose).acceptedDifferences.length,
    1,
    'later frames are outside the local approval',
  )
  assert(
    compare(laterPose).findings.some(({ id, field }) => id === 'e10' && field === 'rendered-pose'),
  )
})

function openingViewportFixture(split) {
  const trace = openingTerminalFixture(split)
  const end = trace.events.filter((event) => event.kind === 'actor').at(-1)
  for (const step of [1, 2]) {
    const state = structuredClone(end)
    state.order += step * 10
    state.tick += step
    state.before = structuredClone(end.state)
    state.state.visible = step === 1
    trace.events.push(state)
    for (const offset of [1, 3]) {
      const clock = {
        kind: 'world-render',
        order: state.order + offset,
        renderId: trace.worldRenders.length + 1,
        scene: 's001',
        sceneVisit: 1,
        tick: state.tick,
        atMs: state.tick * 100 + offset,
      }
      trace.worldRenders.push(clock)
      trace.events.push({
        ...state,
        ...clock,
        order: clock.order + 1,
        kind: 'actor-render',
        source: 'render:world',
        state: { ...state.state, frame: 0, frameSource: 'drawn', drawStatus: 'drawn' },
      })
    }
  }
  for (const clock of trace.worldRenders) {
    const scale = split ? 4 : 1
    clock.view = {
      camera: { x: 1152 + clock.tick * 4, y: 176 + Math.min(clock.tick, 3) * 2 },
      canvasSize: [320 * scale, 200 * scale],
      transform: [scale, 0, 0, scale, 0, 0],
      pixelRounding: 'unrounded',
    }
  }
  for (const event of trace.events.filter((e) => e.kind === 'actor-render')) {
    const clock = trace.worldRenders.find((row) => row.renderId === event.renderId)
    event.throughRenderId = event.renderId
    event.throughOrder = clock.order
    event.throughAtMs = clock.atMs
    const [col, row] = event.state.position
    event.state.geometry = { worldRect: [(col - row) * 16 - 10, (col + row) * 8 - 40, 20, 47] }
    if (!event.state.visible || (!split && event.tick > end.tick)) {
      event.state.frame = null
      event.state.frameSource = 'none'
      event.state.drawStatus = 'not-drawn'
      if (!event.state.visible) event.state.geometry = null
    }
  }
  return trace
}

test('opening terminal retains a culled endpoint only from its own selected frame and world pass', () => {
  const game = openingViewportFixture(false),
    reforge = openingViewportFixture(true)
  for (const clock of reforge.worldRenders) clock.view.pixelRounding = 'round-after-camera'
  const endpoints = reforge.events.filter(
    (event) => event.kind === 'actor-render' && event.tick >= 3 && event.state.visible,
  )
  assert(endpoints.length > 0)
  for (const { state } of endpoints) {
    state.viewportCull = {
      reason: 'event-viewport',
      position: [...state.position],
      facing: state.facing,
      frame: 0,
      assetId: 'sprite-021',
      resourceAssetId: 'sprite.pal.021',
      spriteSource: 'sprite-021',
      geometry: state.geometry,
      eventViewport: [320, 200],
      selectedFrameResourceId: 1,
    }
    state.frame = null
    state.frameSource = 'none'
    state.drawStatus = 'not-drawn'
  }
  const compare = (trace) => compareNpcStateTraces(game, trace, '001')
  const ownCase = (trace) =>
    compare(trace).findings.filter(
      ({ id, field }) =>
        id === 'e10' &&
        [
          'movement-leg-alignment',
          'movement-frame',
          'rendered-pose',
          'render-evidence-source',
        ].includes(field),
    )
  assert.deepEqual(ownCase(reforge), [])
  for (const breakEvidence of [
    (render) => {
      delete render.state.viewportCull
    },
    (render) => {
      render.state.viewportCull.frame = 1
    },
    (render) => {
      render.state.viewportCull.eventViewport = [321, 200]
    },
  ]) {
    const bad = structuredClone(reforge)
    breakEvidence(bad.events.find((event) => event.order === endpoints[0].order))
    assert(ownCase(bad).some(({ field }) => field === 'movement-leg-alignment'))
  }
  const broughtIntoView = structuredClone(reforge)
  broughtIntoView.worldRenders.find(
    (clock) => clock.renderId === endpoints[0].renderId,
  ).view.camera.x -= 15
  assert(ownCase(broughtIntoView).some(({ field }) => field === 'movement-leg-alignment'))
})

test('approved extra terminal tick explains clipping only with matching geometry and an intact stable tail', () => {
  const game = openingViewportFixture(false),
    reforge = openingViewportFixture(true)
  const compare = (r) => compareNpcStateTraces(game, r, '001')
  const poseIssues = (r) =>
    compare(r).findings.filter(
      (x) =>
        x.id === 'e10' &&
        [
          'rendered-pose',
          'movement-frame',
          'movement-leg-alignment',
          'render-evidence-source',
          'visible',
          'facing',
        ].includes(x.field),
    )
  assert.equal(poseIssues(reforge).length, 0)
  for (const [label, mutate] of [
    [
      'wrong camera',
      (t) => {
        t.worldRenders.find((x) => x.tick === 3).view.camera.x += 10
      },
    ],
    [
      'missing view',
      (t) => {
        delete t.worldRenders.find((x) => x.tick === 3).view
      },
    ],
    [
      'wrong intermediate camera',
      (t) => {
        t.worldRenders.find((x) => x.tick === 2).view.camera.x += 4
      },
    ],
    [
      'wrong endpoint geometry',
      (t) => {
        t.events.find(
          (x) => x.kind === 'actor-render' && x.tick === 3,
        ).state.geometry.worldRect[0] -= 4
      },
    ],
    [
      'offscreen flash',
      (t) => {
        t.events.find((x) => x.kind === 'actor-render' && x.tick === 4).state.frame = 2
      },
    ],
    [
      'early hide',
      (t) => {
        for (const e of t.events.filter((x) => x.tick === 4)) e.state.visible = false
      },
    ],
    [
      'missing hide',
      (t) => {
        for (const e of t.events.filter((x) => x.tick === 5)) e.state.visible = true
      },
    ],
    [
      'missing final visible draw',
      (t) => {
        t.events = t.events.filter((e) => !(e.kind === 'actor-render' && e.renderId === 10))
      },
    ],
    [
      'missing first hidden draw',
      (t) => {
        t.events = t.events.filter((e) => !(e.kind === 'actor-render' && e.renderId === 11))
      },
    ],
    [
      'hidden in another scene visit',
      (t) => {
        for (const e of [...t.events, ...t.worldRenders].filter((e) => e.tick === 5)) {
          e.sceneVisit = 2
          if (e.kind === 'actor') e.before = null
        }
      },
    ],
  ]) {
    const candidate = structuredClone(reforge)
    mutate(candidate)
    assert(poseIssues(candidate).length > 0, label)
  }
})

for (const [label, change] of [
  [
    'intermediate flash',
    (trace) => {
      trace.events.find(
        (event) => event.kind === 'actor-render' && event.order === 24,
      ).state.frame = 2
    },
  ],
  [
    'missing intermediate draw',
    (trace) => {
      trace.events = trace.events.filter(
        (event) => !(event.kind === 'actor-render' && event.order === 22),
      )
    },
  ],
  [
    'missing world clock',
    (trace) => {
      trace.worldRenders = trace.worldRenders.filter((clock) => clock.order !== 23)
    },
  ],
  [
    'matching draw and clock holes',
    (trace) => {
      trace.events = trace.events.filter((event) => event.order !== 24)
      trace.worldRenders = trace.worldRenders.filter((clock) => clock.order !== 23)
    },
  ],
  [
    'wrong endpoint',
    (trace) => {
      for (const event of trace.events.filter((event) => event.order >= 30))
        event.state.position[1] += 0.125
    },
  ],
  [
    'extra tick',
    (trace) => {
      for (const event of [...trace.events, ...trace.worldRenders])
        if (event.order >= 30) event.tick++
    },
  ],
  [
    'different scene visit',
    (trace) => {
      for (const event of [...trace.events, ...trace.worldRenders])
        if (event.order >= 20) event.sceneVisit++
    },
  ],
  [
    'changed height',
    (trace) => {
      for (const event of trace.events.filter((event) => event.order >= 20))
        event.state.position[2] = 1
    },
  ],
  [
    'changed sprite',
    (trace) => {
      trace.events.find((event) => event.kind === 'actor' && event.order === 20).state.sprite =
        'sprite-22'
    },
  ],
])
  test(`opening terminal approval rejects ${label}`, () => {
    const game = openingTerminalFixture(false),
      trace = openingTerminalFixture(true)
    change(trace)
    const result = compareNpcStateTraces(game, trace, '001')
    assert.deepEqual(result.acceptedDifferences, [], label)
    assert(
      result.violations.some(({ id, field }) => id === 'e10' && field === 'movement-leg-alignment'),
      label,
    )
  })
