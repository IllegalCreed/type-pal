import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import test from 'node:test'
import {
  committedRouteReceipt,
  installCommittedRoutePlayback,
  recordFacingInput,
  recordStandingPartyInput,
  replayCommittedRoute,
  replayFacingInput,
} from './committed-route.mjs'
import { continuousPlaybackActions, continuousStoryActions } from './continuous-story.mjs'
import { executeFixedRouteHandoff, fixedRoutePlan } from './fixed-route-plan.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { RETURN_ROUTE, returnLegCompletion } from './return-to-inn-route.mjs'
import { standingInputFinding } from './standing-input-comparison.mjs'
import { storyInputPlan } from './story-input-plans.mjs'

const move = (order, source, from, to) => ({
  order,
  source,
  scene: 's003',
  kind: 'actor',
  id: 'party',
  before: { position: from },
  state: { position: to },
})

test('003 stairs distinguishes the last player step, a fractional script frame, and the settled endpoint', () => {
  // Actual Reforge 003 sequence: player.pos to [122,49], then nudgeParty, then control at [131,52].
  const route = committedRouteReceipt({
    id: 0,
    engine: 'reforge',
    startOrder: 88,
    endOrder: 154,
    scene: 's003',
    ready: true,
    end: { scene: 's003', position: [131, 52, 0], runtime: { dialogue: null } },
    trace: {
      overflow: false,
      errors: [],
      events: [
        move(99, 'commit:player.input', [121, 49, 0], [122, 49, 0]),
        move(102, 'commit:nudgeParty', [122, 49, 0], [122.9375, 49.3125, 0]),
        move(153, 'commit:nudgeParty', [130.75, 51.75, 0], [131, 52, 0]),
        move(160, 'commit:player.input', [131, 52, 0], [131, 53, 0]),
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
  assert.deepEqual(continuousPlaybackActions(actions), [actions[0], actions[2]])
})

test('mount-derived player position writes are not replayed as direction-key steps', () => {
  const route = committedRouteReceipt({
    id: 10,
    engine: 'reforge',
    startOrder: 0,
    endOrder: 3,
    scene: 's005',
    ready: true,
    end: { scene: 's014', position: [74, 27, 0] },
    trace: {
      overflow: false,
      errors: [],
      events: [
        { ...move(1, 'commit:player.input', [126, 55, 0], [126, 54, 0]), scene: 's005' },
        { ...move(2, 'commit:player.pos', [126, 54, 0], [126, 53.75, 0]), scene: 's005' },
      ],
    },
  })
  assert.equal(route.steps.length, 1)
  assert.deepEqual(route.steps[0].to, [126, 54, 0])
  assert.deepEqual(route.completion, { scene: 's014', position: [74, 27, 0], mode: 'ready' })
})

test('a route crossing a scene is consumed once, without checking its old-scene turn inputs again', () => {
  const route = { id: 3, completion: { scene: 's001', position: [100, 59, 0], mode: 'ready' } }
  const inputs = [
    { kind: 'down', key: 'ArrowLeft', scene: 's003', routeId: 3, routeReplay: route },
    { kind: 'up', key: 'ArrowLeft', scene: 's003', routeId: 3, routeReplay: route },
    { kind: 'down', key: 'ArrowUp', scene: 's003', routeId: 3, routeReplay: route },
    { kind: 'up', key: 'ArrowUp', scene: 's003', routeId: 3, routeReplay: route },
    { kind: 'press', key: 'Escape', reason: 'open item menu' },
  ]
  assert.deepEqual(continuousPlaybackActions(inputs), [inputs[0], inputs[4]])
})

const browser = () => {
  const target = new EventTarget()
  const host = {
    performance,
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
  }
  new Function('globalThis', `(${installCommittedRoutePlayback.toString()})()`)(host)
  const point = (
    position,
    { source = 'commit:player.input', ready = true, scene = 's003', sceneVisit, actors = {} } = {},
  ) =>
    host.__routeObserve(source, {
      scene,
      sceneVisit,
      actors: { ...actors, party: { position } },
      routeReady: ready,
      routeDialogue: false,
    })
  const evaluate = (fn, arg) =>
    new Function('window', 'arg', `return (${fn.toString()})(arg)`)(host, arg)
  return { host, point, evaluate, target }
}

function releaseContext(host, verifyIgnored = () => {}) {
  const session = new EventEmitter()
  session.send = async (method, options) => {
    if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'main' } } }
    if (method === 'Runtime.enable') {
      for (const [id, frameId] of [
        [1, 'main'],
        [2, 'child'],
      ]) {
        session.emit('Runtime.executionContextCreated', {
          context: { id, auxData: { isDefault: true, frameId } },
        })
      }
      return
    }
    assert.equal(method, 'Runtime.addBinding')
    const { name } = options
    host[name] = (payload) => {
      session.emit('Runtime.bindingCalled', { name, payload, executionContextId: 2 })
      session.emit('Runtime.bindingCalled', { name, payload: '0', executionContextId: 1 })
      verifyIgnored()
      session.emit('Runtime.bindingCalled', { name, payload, executionContextId: 1 })
    }
  }
  return () => ({ newCDPSession: async () => session })
}

function standingRoute(engine, { misses = 1, loseControl = false } = {}) {
  const { host, target, evaluate, point } = browser()
  const gait = { walking: false, stepFrame: 2 }
  host.__tpgs = { walkingFrame: gait }
  host.__readNativePartyGait = () => gait
  const calls = [],
    consumed = [],
    actions = []
  let pressed
  const route = fixedRoutePlan(engine, {
    id: 'return',
    scene: 's003',
    start: [1, 2],
    holds: [['ArrowRight', 1]],
    completion: { scene: 's003', position: [2, 2], mode: 'ready' },
  })
  const [step] = route.steps
  point(step.from)
  const dispatch = (type, key, repeat = false) => {
    const event = new Event(type, { cancelable: true })
    Object.defineProperties(event, {
      isTrusted: { value: true },
      key: { value: key },
      code: { value: key },
      repeat: { value: repeat },
    })
    if (!target.dispatchEvent(event)) return false
    consumed.push(type)
    if (type === 'keydown') {
      pressed = event
      point(step.to, { source: step.source })
    }
    return true
  }
  const page = {
    context: releaseContext(host),
    evaluate(fn, arg) {
      if (arg?.stepFrame === 2) {
        gait.stepFrame = 2
        const phases = [0, 2]
        host.cancelAnimationFrame = () => {}
        host.requestAnimationFrame = (render) => {
          const next = phases.shift()
          assert.notEqual(next, undefined)
          queueMicrotask(() => {
            calls.push(next)
            gait.stepFrame = next
            render()
          })
        }
      }
      return evaluate(fn, arg)
    },
    keyboard: {
      async down(key) {
        if (loseControl) point(step.from, { ready: false })
        if (misses-- > 0) {
          gait.stepFrame = 0
          assert.equal(dispatch('keydown', key), false)
          gait.stepFrame = 2
          assert.equal(dispatch('keydown', key, true), false)
        } else dispatch('keydown', key)
      },
      async up(key) {
        dispatch('keyup', key)
      },
    },
  }
  const run = () =>
    recordStandingPartyInput(page, engine, 2, step.key, (beforeFirstInput) =>
      replayCommittedRoute({ page, route, beforeFirstInput, onInput: (a) => actions.push(a) }),
    )
  return { run, calls, consumed, actions, standing: () => host.__routeStandingInput(pressed) }
}

test('actor evidence comes only from the current scene and its declared actor IDs', () => {
  const { host, point } = browser()
  point([1, 2, 0])
  assert.equal(host.__routeReadActor('s003', 'constructor'), undefined)
  const actor = { visible: true }
  point([1, 2, 0], { actors: { constructor: actor } })
  assert.equal(host.__routeReadActor('s003', 'constructor'), actor)
  assert.equal(host.__routeReadActor('s004', 'constructor'), undefined)
})

test('a missed phase isolates both physical key edges and only the admitted pair moves the party', async () => {
  for (const engine of ['game', 'reforge']) {
    const { run, calls, consumed, actions, standing } = standingRoute(engine)
    const observed = await run()
    assert.deepEqual(calls, [0, 2, 0, 2])
    assert.deepEqual(consumed, ['keydown', 'keyup'])
    assert.deepEqual(
      actions.map((a) => a.kind),
      ['down', 'up'],
    )
    assertInputLedger(actions, { requireReceipts: true })
    assert.equal(observed.rejected[0].input.stepFrame, 0)
    assertInputLedger(observed.rejected[0].actions, { requireReceipts: true })
    assert.equal(observed.input.stepFrame, 2)
    const leg = {
      phase: 'return',
      startOrder: 7,
      replay: { steps: [{ order: 10, key: 'ArrowRight' }] },
    }
    const native = {
      order: 9,
      key: 'ArrowRight',
      type: 'keydown',
      repeat: false,
      atMs: observed.input.atMs,
      standingGait: standing(),
    }
    assert.equal(standingInputFinding(leg, [native], observed, 2), null)
    const previousConfirm = { ...native, order: 8, key: 'Enter', standingGait: null }
    assert.equal(standingInputFinding(leg, [previousConfirm, native], observed, 2), null)
    const release = { ...previousConfirm, type: 'keyup', key: 'ArrowRight' }
    assert(standingInputFinding(leg, [release, native], observed, 2), 'leaked keyup')
    assert.equal(
      standingInputFinding(
        leg,
        [{ ...release, atMs: observed.rejected[0].ready.atMs - 1 }, native],
        observed,
        2,
      ),
      null,
    )
    assert.equal(
      standingInputFinding(leg, [{ ...previousConfirm, key: 'ArrowLeft' }, native], observed, 2)
        ?.issue,
      'unproved-standing-phase-at-route-keydown',
    )
    for (const input of [
      { ...native, order: 11 },
      { ...native, standingGait: null },
      { ...native, standingGait: { ...native.standingGait, stepFrame: 0 } },
      { ...native, atMs: observed.input.atMs - 1 },
    ])
      assert.equal(
        standingInputFinding(leg, [input], observed, 2)?.issue,
        'unproved-standing-phase-at-route-keydown',
      )
    for (const mutate of [
      (copy) => {
        delete copy.rejected
      },
      (copy) => {
        copy.rejected[0].actions.pop()
      },
      (copy) => {
        copy.rejected[0].actions[1].execution.status = 'failed'
      },
      (copy) => {
        copy.rejected[0].up.atMs = copy.input.atMs + 1
      },
    ]) {
      const forged = structuredClone(observed)
      mutate(forged)
      assert(standingInputFinding(leg, [native], forged, 2))
    }
  }
})

test('losing control fails immediately and repeated misses have a bounded budget', async () => {
  for (const [settings, count, error] of [
    [{ loseControl: true }, 1, /lost the actual route start/],
    [{ misses: 3 }, 3, /missed three native windows/],
  ]) {
    const { run, calls, consumed, actions } = standingRoute('reforge', settings)
    await assert.rejects(run, error)
    assert.equal(calls.length, 2 * count)
    assert.deepEqual(consumed, [])
    assert.deepEqual(actions, [])
  }
})

test('page closure during route failure preserves the original failure and still attempts key release', async (t) => {
  const { host, evaluate, point } = browser(),
    calls = []
  t.after(() => host.__routeCancel())
  const original = new Error('keydown partially delivered'),
    cleanup = new Error('page closed')
  point([1, 2, 0])
  await assert.rejects(
    replayCommittedRoute({
      page: {
        evaluate: (fn, arg) => {
          if (fn.toString().includes('__routeCancel')) throw cleanup
          return evaluate(fn, arg)
        },
        keyboard: {
          down: async () => {
            calls.push('down')
            throw original
          },
          up: async () => {
            calls.push('up')
          },
        },
      },
      route: {
        steps: [
          {
            scene: 's003',
            source: 'commit:player.input',
            key: 'ArrowRight',
            from: [1, 2, 0],
            to: [2, 2, 0],
          },
        ],
        completion: { scene: 's003', position: [2, 2, 0], mode: 'ready' },
      },
    }),
    (error) =>
      error instanceof AggregateError &&
      error.message.includes(original.message) &&
      error.message.includes(cleanup.message) &&
      error.errors[0] === original &&
      error.errors[1] === cleanup,
  )
  assert.deepEqual(calls, ['down', 'up'])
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
    continuousPlaybackActions(
      continuousStoryActions({
        route: { inputs: [], legs: [{ replay: route }] },
        actions: [{ key: 'Enter', reason: 'normal full-dialogue confirmation' }],
      }),
    ),
    [{ kind: 'press', key: 'Enter', reason: 'normal full-dialogue confirmation' }],
  )
  assert.throws(
    () => committedRouteReceipt({ ...observation, inputCount: 2 }),
    /inputs have no player position commits/,
  )
})

test('event replay holds a straight line once and awaits exact control restoration after script movement', async () => {
  const { host, point, evaluate } = browser(),
    keys = []
  const route = {
    steps: [
      {
        scene: 's003',
        source: 'commit:player.input',
        key: 'ArrowLeft',
        from: [126, 46, 0],
        to: [125, 46, 0],
      },
      {
        scene: 's003',
        source: 'commit:player.input',
        key: 'ArrowLeft',
        from: [125, 46, 0],
        to: [124, 46, 0],
      },
      {
        scene: 's003',
        source: 'commit:player.input',
        key: 'ArrowDown',
        from: [124, 46, 0],
        to: [124, 47, 0],
      },
    ],
    completion: { scene: 's003', position: [131, 52, 0], mode: 'ready' },
  }
  point([126, 46, 0])
  const page = {
    evaluate,
    keyboard: {
      down: async (key) => {
        keys.push(`down:${key}`)
        point(key === 'ArrowLeft' ? [126, 46, 0] : [124, 46, 0], { source: 'commit:player.facing' })
        for (const step of route.steps.filter((s) => s.key === key)) point(step.to)
        if (key === 'ArrowDown') {
          point([124.9375, 47.3125, 0], { source: 'commit:nudgeParty', ready: false })
          point([131, 52, 0], { source: 'commit:nudgeParty', ready: false })
        }
      },
      up: async (key) => {
        keys.push(`up:${key}`)
      },
    },
  }
  let done = false
  const run = replayCommittedRoute({
    page,
    route,
    beforeFirstInput: async () => keys.push('first input ready'),
  }).then(() => {
    done = true
  })
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(done, false, 'coordinate alone is not script completion')
  point([131, 52, 0], { source: 'render:world', ready: true })
  await run
  assert.deepEqual(keys, [
    'first input ready',
    'down:ArrowLeft',
    'up:ArrowLeft',
    'down:ArrowDown',
    'up:ArrowDown',
  ])
  // Already delivered endpoint is checked at registration too, without waiting for another move.
  host.__routeArm({ kind: 'end', target: route.completion })
  assert((await host.__routeWait()).value.ready)
  host.__routeCancel()
})

test('a fixed route dispatches keyup directly from the main-world commit while the route read is in flight', async () => {
  const { host, point, evaluate, target } = browser()
  const calls = []
  const actions = []
  const { promise: transport, resolve: deliver } = Promise.withResolvers()
  point([126, 38, 0])
  const route = {
    steps: [37, 36].map((row) => ({
      scene: 's003',
      source: 'commit:player.input',
      key: 'ArrowUp',
      from: [126, row + 1, 0],
      to: [126, row, 0],
    })),
    completion: { scene: 's003', position: [126, 36, 0], mode: 'ready' },
  }
  const page = {
    context: releaseContext(host, () => {
      assert.deepEqual(calls, ['down:ArrowUp'], 'an unrelated context or hold released the key')
    }),
    async evaluate(fn, arg) {
      const result = await evaluate(fn, arg)
      if (arg?.releaseId !== undefined) await transport
      return result
    },
    keyboard: {
      async down(key) {
        calls.push(`down:${key}`)
        point([126, 37, 0])
        assert.equal(calls.length, 1)
        point([126, 36, 0])
      },
      async up(key) {
        calls.push(`up:${key}`)
        const event = new Event('keyup')
        Object.defineProperties(event, {
          isTrusted: { value: true },
          key: { value: key },
        })
        target.dispatchEvent(event)
      },
    },
  }
  const run = replayCommittedRoute({
    page,
    route,
    releaseOnCommit: true,
    onInput: (a) => actions.push(a),
  })
  try {
    await new Promise((resolve) => setImmediate(resolve))
    assert.deepEqual(calls, ['down:ArrowUp', 'up:ArrowUp'])
  } finally {
    deliver()
    await run
  }
  assert.deepEqual(calls, ['down:ArrowUp', 'up:ArrowUp'])
  assertInputLedger(actions, { requireReceipts: true })
})

test('rejecting the first input phase clears the armed route without sending a key', async () => {
  const { host, point, evaluate } = browser()
  point([126, 46, 0])
  const route = {
    steps: [
      {
        scene: 's003',
        source: 'commit:player.input',
        key: 'ArrowLeft',
        from: [126, 46, 0],
        to: [125, 46, 0],
      },
    ],
    completion: { scene: 's003', position: [125, 46, 0], mode: 'ready' },
  }
  let keys = 0
  for (const original of [new Error('departing actor passed its patrol pose'), null]) {
    await assert.rejects(
      replayCommittedRoute({
        page: { evaluate, keyboard: { down: () => keys++, up: () => keys++ } },
        route,
        beforeFirstInput: () => Promise.reject(original),
      }),
      (reason) => reason === original,
    )
    assert.equal(keys, 0)
    assert.doesNotThrow(() => host.__routeArm({ kind: 'moves', steps: route.steps }))
    host.__routeCancel()
  }
})

test('wrong position fails on the first commit, releases the held key, and does not reroute', async () => {
  const { point, evaluate } = browser(),
    keys = []
  point([121, 49, 0])
  await assert.rejects(
    replayCommittedRoute({
      page: {
        evaluate,
        keyboard: {
          down: async (key) => {
            keys.push(`down:${key}`)
            point([123, 49, 0])
          },
          up: async (key) => {
            keys.push(`up:${key}`)
          },
        },
      },
      route: {
        steps: [
          {
            scene: 's003',
            source: 'commit:player.input',
            key: 'ArrowRight',
            from: [121, 49, 0],
            to: [122, 49, 0],
          },
        ],
      },
    }),
    /first divergence/,
  )
  assert.deepEqual(keys, ['down:ArrowRight', 'up:ArrowRight'])
})

test('a committed position releases the real key before its keydown acknowledgement', async (t) => {
  const { host, point, evaluate } = browser()
  t.after(() => host.__routeCancel())
  const pressed = Promise.withResolvers()
  const acknowledgement = Promise.withResolvers()
  const inputs = []
  const source = 'commit:tickSceneInput'
  const scene = 's017'
  const start = [1040, 1256]
  const target = [1024, 1264]
  let position = start
  let held = false
  point(position, { source, scene })
  const run = replayCommittedRoute({
    page: {
      evaluate,
      keyboard: {
        down: async () => {
          held = true
          position = target
          point(position, { source, scene })
          pressed.resolve()
          await acknowledgement.promise
        },
        up: async () => {
          held = false
        },
      },
    },
    route: {
      steps: [{ scene, source, key: 'ArrowDown', from: start, to: target }],
      completion: { scene, position: target, mode: 'ready' },
    },
    onInput: (input) => inputs.push(input),
  }).then(
    () => null,
    (error) => error.message,
  )
  await pressed.promise
  await new Promise((resolve) => setImmediate(resolve))
  const downReceiptWhileReleased = held ? null : inputs[0].execution.status
  // Game 008 observed this extra commit in the tick following the planned step.
  if (held) {
    position = [1008, 1272]
    point(position, { source, scene })
  }
  acknowledgement.resolve()
  assert.deepEqual(
    { downReceiptWhileReleased, position, failure: await run },
    { downReceiptWhileReleased: 'pending', position: target, failure: null },
  )
  assertInputLedger(inputs, { requireReceipts: true })
})

test('a transient endpoint is not a final receipt after its position or readiness changes', async () => {
  for (const drift of ['position', 'ready']) {
    const { host, point } = browser()
    point([3, 0, 0], { ready: false })
    host.__routeArm({
      kind: 'end',
      target: { scene: 's003', position: [3, 0, 0], mode: 'ready' },
    })
    point([3, 0, 0])
    assert((await host.__routeWait()).value.ready)
    point(drift === 'position' ? [4, 0, 0] : [3, 0, 0], {
      ready: drift !== 'ready',
      source: 'commit:script',
    })
    assert.match(host.__routeFinalize().error, /end target no longer holds/)
  }
})

test('arrival guard rejects extra player commits before release, even if they return to the target', async () => {
  for (const during of ['down', 'up', 'finalize']) {
    const { point, evaluate } = browser(),
      keys = []
    const extra = () => {
      point([123, 49, 0])
      point([122, 49, 0])
    }
    point([121, 49, 0])
    await assert.rejects(
      replayCommittedRoute({
        page: {
          evaluate: (fn, arg) => {
            if (during === 'finalize' && fn.toString().includes('__routeFinalize')) extra()
            return evaluate(fn, arg)
          },
          keyboard: {
            down: async (key) => {
              keys.push(`down:${key}`)
              point([122, 49, 0])
              if (during === 'down') extra()
            },
            up: async (key) => {
              keys.push(`up:${key}`)
              if (during === 'up') extra()
            },
          },
        },
        route: {
          steps: [
            {
              scene: 's003',
              source: 'commit:player.input',
              key: 'ArrowRight',
              from: [121, 49, 0],
              to: [122, 49, 0],
            },
            {
              scene: 's003',
              source: 'commit:player.input',
              key: 'ArrowUp',
              from: [122, 49, 0],
              to: [122, 48, 0],
            },
          ],
          completion: { scene: 's003', position: [122, 48, 0], mode: 'ready' },
        },
      }),
      /extra player commit before release/,
    )
    assert.deepEqual(keys, ['down:ArrowRight', 'up:ArrowRight'])
  }
})

test('facing input is recorded and consumed as one event-driven hold, without inventing an interaction move', async () => {
  const inputs = [],
    keys = [],
    { host, evaluate } = browser()
  const state = { scene: 's005', position: [124, 61, 0], facing: 'down' }
  const observe = () =>
    host.__routeObserve('commit:player.facing', {
      scene: state.scene,
      actors: { party: { position: state.position, facing: state.facing } },
      routeReady: true,
      routeDialogue: false,
    })
  const page = {
    evaluate,
    keyboard: {
      down: async (key) => {
        keys.push(`down:${key}`)
        state.facing = 'up'
        observe()
      },
      up: async (key) => {
        keys.push(`up:${key}`)
      },
    },
  }
  observe()
  await recordFacingInput({
    id: 'face:1',
    engine: 'reforge',
    page,
    key: 'ArrowUp',
    facing: 'up',
    read: async () => state,
    onInput: (input) => inputs.push(input),
  })
  assert.deepEqual(
    inputs.map(({ kind, key }) => ({ kind, key })),
    [
      { kind: 'down', key: 'ArrowUp' },
      { kind: 'up', key: 'ArrowUp' },
    ],
  )
  const actions = continuousPlaybackActions(continuousStoryActions({ actions: inputs }))
  assert.equal(actions.length, 1)
  assert.deepEqual(actions[0].holdTarget, { scene: 's005', position: [124, 61, 0], facing: 'up' })
  state.facing = 'down'
  observe()
  await replayFacingInput(page, actions[0])
  assert.deepEqual(keys, ['down:ArrowUp', 'up:ArrowUp', 'down:ArrowUp', 'up:ArrowUp'])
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

test('facing is anchored before input and rejects movement, scene revisits and a reverted pose', async () => {
  for (const mutation of ['position', 'visit', 'facing']) {
    const { host, evaluate } = browser(),
      actions = []
    let position = [124, 61, 0],
      sceneVisit = 1,
      facing = 'down'
    const observe = () =>
      host.__routeObserve('commit:player.facing', {
        scene: 's005',
        sceneVisit,
        actors: { party: { position, facing } },
      })
    observe()
    await assert.rejects(
      recordFacingInput({
        id: 'face',
        engine: 'reforge',
        key: 'ArrowUp',
        facing: 'up',
        read: async () => ({ scene: 's005', position, facing }),
        onInput: (action) => actions.push(action),
        page: {
          evaluate,
          keyboard: {
            down: async () => {
              facing = 'up'
              if (mutation === 'position') position = [125, 61, 0]
              else if (mutation === 'visit') sceneVisit++
              else {
                observe()
                facing = 'down'
              }
              observe()
            },
            up: async () => {},
          },
        },
      }),
      /moved or changed scene visit|target no longer holds/,
    )
    assert.deepEqual(
      actions.map((a) => a.kind),
      ['down', 'up'],
    )
    assert.deepEqual(actions[0].holdTarget.position, [124, 61, 0])
  }
})

test('a native door paint queues the ordinary key and preserves both fixed-route receipts', async (t) => {
  const engine = 'reforge'
  const boat = ['s003/e44', 's004/e95'].map((id) => storyInputPlan('006', engine, id))
  const returnStart = RETURN_ROUTE.findIndex(({ actor }) => actor === 'e115')
  const returnRoute = RETURN_ROUTE.slice(returnStart, returnStart + 2).map((leg, offset) =>
    fixedRoutePlan(engine, {
      id: leg.actor,
      ...leg,
      completion: returnLegCompletion(returnStart + offset),
    }),
  )
  const returnIdentities = [
    { id: 'e115', phase: 'walk-s005-e115' },
    { id: 'e94', phase: 'walk-s004-e94' },
  ]
  const failures = {
    'premature commit': /route first divergence/u,
    'already unblocked': /no longer the observed blocked world/u,
    'missing exit': /missing handoff touch target/u,
  }
  for (const scenario of ['valid handoff', 'return route identity', ...Object.keys(failures)]) {
    await t.test(scenario, async (t) => {
      const isReturn = scenario === 'return route identity'
      const [entrance, dock] = isReturn ? returnRoute : boat
      const { host, point, evaluate } = browser()
      t.after(() => host.__routeCancel())
      const trace = []
      const actions = []
      const report = { actions, route: { inputs: [], legs: [] } }
      let plan = entrance
      let stepIndex = 0
      let view = {
        scene: entrance.steps[0].scene,
        position: entrance.steps[0].from,
        ready: true,
        sceneVisit: 1,
      }
      const publish = (next, source) => {
        view = next
        point(next.position, {
          ...next,
          source,
          actors: { e95: { visible: scenario !== 'missing exit' } },
        })
      }
      publish(view, 'render:world')
      const page = {
        evaluate: (fn, arg) => {
          if (scenario === 'already unblocked' && arg?.fromBlockedWorld)
            publish({ ...view, ready: true }, 'render:world')
          return evaluate(fn, arg)
        },
        keyboard: {
          async down(key) {
            if (plan === dock && stepIndex === 0 && scenario !== 'premature commit') {
              assert.equal(view.ready, false, 'the normal down key arrives in the blocked world')
              publish({ ...view, ready: true }, 'render:world')
            }
            assert.equal(plan.steps[stepIndex].key, key)
            while (plan.steps[stepIndex]?.key === key) {
              const step = plan.steps[stepIndex++]
              trace.push({
                ...move(trace.length + 1, step.source, view.position, step.to),
                scene: step.scene,
              })
              publish({ ...view, position: step.to }, step.source)
            }
          },
          async up() {
            if (stepIndex < plan.steps.length) return
            publish(
              {
                scene: plan.completion.scene,
                position: plan.completion.position,
                sceneVisit: view.sceneVisit + 1,
                ready: plan === dock,
              },
              'render:world',
            )
            plan = dock
            stepIndex = 0
          },
        },
      }
      const run = () =>
        executeFixedRouteHandoff({
          page,
          engine,
          entering: entrance,
          departing: dock,
          report,
          arrivalActor: isReturn ? undefined : 'e95',
          phase: 'miao-leader',
          routeIdentities: isReturn ? returnIdentities : undefined,
          snapshot: async () => view,
          evidence: async (after = Infinity) => ({
            throughOrder: trace.at(-1)?.order ?? -1,
            events: trace.filter(({ order }) => order > after),
            errors: [],
            overflow: false,
          }),
          ready: (state) => state.ready,
          finished: (state) => state.scene === dock.completion.scene && state.ready,
        })
      if (scenario in failures) {
        await assert.rejects(run, failures[scenario])
        assert.deepEqual(report.route.legs, [])
        return
      }
      await run()
      assertInputLedger(actions, { requireReceipts: true })
      const receipt = report.route.legs
      assert.deepEqual(
        receipt.map(({ inputPlan }) => inputPlan),
        [entrance, dock],
      )
      assert.deepEqual(
        receipt.map(({ replay }) => replay.completion),
        [entrance.completion, dock.completion],
      )
      assert.equal(receipt[0].endOrder, receipt[1].startOrder)
      if (isReturn) {
        assert.deepEqual(
          receipt.map(({ replay, phase }) => ({ id: replay.id, phase })),
          returnIdentities,
        )
        assert.deepEqual(
          receipt.map(({ replay }) => replay.steps.length),
          [52, 81],
        )
        for (const identity of returnIdentities) {
          const held = actions.filter(({ phase }) => phase === identity.phase)
          assert(held.length > 0 && held.every(({ routeId }) => routeId === identity.id))
        }
      }
    })
  }
})

test('native release arms the next hold without an RPC and preserves the old hold guard', async (t) => {
  for (const scenario of ['read before up', 'up before read', 'extra commit', 'lost receipt']) {
    await t.test(scenario, async (t) => {
      const { host, point, evaluate, target } = browser()
      t.after(() => host.__routeCancel())
      const start = [95, 17, 0]
      const first = [96, 17, 0]
      const last = [96, 18, 0]
      const route = {
        steps: [
          {
            scene: 's003',
            source: 'commit:player.input',
            key: 'ArrowRight',
            from: start,
            to: first,
          },
          { scene: 's003', source: 'commit:player.input', key: 'ArrowDown', from: first, to: last },
        ],
        completion: { scene: 's003', position: last, mode: 'ready' },
      }
      const keys = []
      const actions = []
      const finalizeCalls = []
      const nativeFinalizations = []
      const original = host.__routeFinalize
      host.__routeFinalize = () => {
        nativeFinalizations.push(true)
        return original()
      }
      const readStarted = Promise.withResolvers()
      const upArrived = Promise.withResolvers()
      point(start)
      const keyup = (key, isTrusted) => {
        const event = new Event('keyup')
        Object.defineProperties(event, { key: { value: key }, isTrusted: { value: isTrusted } })
        target.dispatchEvent(event)
      }
      const page = {
        async evaluate(fn, arg) {
          const source = fn.toString()
          if (source.includes('__routeFinalize')) finalizeCalls.push(arg)
          if (source.includes('__routeWaitNativeKeyup')) {
            if (scenario === 'lost receipt') return Promise.reject(null)
            if (scenario === 'up before read') await upArrived.promise
            readStarted.resolve()
          }
          return evaluate(fn, arg)
        },
        keyboard: {
          async down(key) {
            keys.push(['down', key])
            point(key === 'ArrowRight' ? first : last)
          },
          async up(key) {
            keys.push(['up', key])
            if (key !== 'ArrowRight') return
            if (scenario === 'read before up') await readStarted.promise
            keyup('ArrowRight', false)
            keyup('ArrowLeft', true)
            assert.deepEqual(
              nativeFinalizations,
              [],
              'a synthetic or unrelated event cannot release the guard',
            )
            if (scenario === 'extra commit') point([97, 17, 0])
            keyup('ArrowRight', true)
            upArrived.resolve()
          },
        },
      }
      const run = () =>
        replayCommittedRoute({
          page,
          route,
          observeNativeKeyups: true,
          onInput: (record) => actions.push(record),
        })
      if (scenario === 'extra commit' || scenario === 'lost receipt') {
        if (scenario === 'lost receipt') await assert.rejects(run, (reason) => reason === null)
        else await assert.rejects(run, /extra player commit before release/u)
        assert.deepEqual(keys, [
          ['down', 'ArrowRight'],
          ['up', 'ArrowRight'],
        ])
      } else {
        assert.deepEqual((await run()).position, last)
        assert.deepEqual(keys, [
          ['down', 'ArrowRight'],
          ['up', 'ArrowRight'],
          ['down', 'ArrowDown'],
          ['up', 'ArrowDown'],
        ])
        assert.equal(
          finalizeCalls.length,
          2,
          'only final key and completion need a distinct finalize RPC',
        )
      }
      assertInputLedger(actions, { requireReceipts: true })
      assert.equal(
        nativeFinalizations.length,
        scenario === 'extra commit' || scenario === 'lost receipt' ? 1 : 3,
      )
    })
  }
})

test('continuous route dispatches the next physical key before the release acknowledgement', async (t) => {
  for (const scenario of [
    'normal turn',
    'queued key released on failure',
    'queued keydown also fails',
  ]) {
    await t.test(scenario, { timeout: 2000 }, async (t) => {
      const { host, point, evaluate, target } = browser()
      t.after(() => host.__routeCancel())
      const start = [95, 17, 0]
      const corner = [96, 17, 0]
      const end = [96, 18, 0]
      const route = fixedRoutePlan('reforge', {
        id: 's003/example',
        scene: 's003',
        start: start.slice(0, 2),
        holds: [
          ['ArrowRight', 1],
          ['ArrowDown', 1],
        ],
        completion: { scene: 's003', position: end.slice(0, 2), mode: 'ready' },
      })
      const failAfterTurn = scenario !== 'normal turn'
      const dispatchFailure = new Error('queued keydown disconnected')
      const healthFailure = new Error('route health failed')
      const nextDown = Promise.withResolvers()
      const actions = []
      let releaseAcknowledged = false
      let healthChecks = 0
      point(start)
      const page = {
        evaluate,
        keyboard: {
          async down(key) {
            if (key === 'ArrowRight') point(corner)
            else {
              assert.equal(releaseAcknowledged, false)
              point(end)
              nextDown.resolve()
              if (scenario === 'queued keydown also fails') throw dispatchFailure
            }
          },
          async up(key) {
            const event = new Event('keyup')
            Object.defineProperties(event, { key: { value: key }, isTrusted: { value: true } })
            target.dispatchEvent(event)
            if (key === 'ArrowRight') {
              await nextDown.promise
              releaseAcknowledged = true
            }
          },
        },
      }
      const actual = replayCommittedRoute({
        page,
        route,
        consecutiveSteps: true,
        onInput: (event) => actions.push(event),
        health() {
          if (++healthChecks === 2 && failAfterTurn) throw healthFailure
        },
      })
      if (scenario === 'queued keydown also fails') {
        await assert.rejects(
          actual,
          (error) =>
            error instanceof AggregateError &&
            error.errors.length === 2 &&
            error.errors[0] === healthFailure &&
            error.errors[1] === dispatchFailure,
        )
      } else if (failAfterTurn) await assert.rejects(actual, (reason) => reason === healthFailure)
      else assert.deepEqual((await actual).position, end)
      assert.deepEqual(
        actions.map(({ kind, key }) => [kind, key]),
        [
          ['down', 'ArrowRight'],
          ['up', 'ArrowRight'],
          ['down', 'ArrowDown'],
          ['up', 'ArrowDown'],
        ],
      )
      if (scenario === 'queued keydown also fails') {
        assert.equal(actions[2].execution.status, 'failed')
        assert.equal(actions[3].execution.status, 'completed')
        assert.throws(() => assertInputLedger(actions, { requireReceipts: true }), /not completed/)
      } else assertInputLedger(actions, { requireReceipts: true })
    })
  }
})
