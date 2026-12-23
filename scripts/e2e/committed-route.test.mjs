import assert from 'node:assert/strict'
import test from 'node:test'
import { recordFacingInput, replayCommittedRoute } from './committed-route.mjs'
import { continuousStoryActions } from './continuous-story.mjs'
import { innInputPlan } from './inn-input-plan.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { releaseContext, routeBrowser } from './route-browser-fixture.mjs'

test('only a checked landing renews a held direction across consecutive battles', async () => {
  let now = 0
  const deadlines = new Map()
  const { host, point } = routeBrowser({
    setTimeout(fn, delay) {
      deadlines.set(fn, now + delay)
      return fn
    },
    clearTimeout: (fn) => deadlines.delete(fn),
  })
  const advance = (ms) => {
    now += ms
    for (const [fn, due] of deadlines) if (now >= due) fn()
  }
  const steps = [77, 76, 75, 74].map((row) => ({
    scene: 's040',
    key: 'ArrowUp',
    source: 'commit:player.input',
    from: [87, row, 0],
    to: [87, row - 1, 0],
  }))
  point(steps[0].from, { scene: 's040' })
  host.__routeArm({ kind: 'moves', steps })
  const waiting = host.__routeWait()
  for (const step of steps.slice(0, 3)) {
    advance(6_000)
    point(step.to, { scene: 's040' })
    assert.deepEqual([...deadlines.values()], [now + 15_000])
  }
  advance(14_999)
  point(steps[3].from, { scene: 's040', source: 'before:render', ready: false })
  assert.deepEqual([...deadlines.values()], [now + 1])
  advance(1)
  assert.match((await waiting).error, /route event timeout: .*"index":3/)
  assert.equal(deadlines.size, 0)
})

test('actor evidence comes only from the current scene and its declared actor IDs', () => {
  const { host, point } = routeBrowser()
  point([1, 2, 0])
  assert.equal(host.__routeReadActor('s003', 'constructor'), undefined)
  const actor = { visible: true }
  point([1, 2, 0], { actors: { constructor: actor } })
  assert.equal(host.__routeReadActor('s003', 'constructor'), actor)
  assert.equal(host.__routeReadActor('s004', 'constructor'), undefined)
})

test('page closure during route failure preserves the original failure and still attempts key release', async (t) => {
  const { host, evaluate, point } = routeBrowser(),
    calls = []
  const cancel = host.__routeCancel
  t.after(cancel)
  const original = new Error('keydown partially delivered'),
    cleanup = new Error('page closed')
  host.__routeCancel = () => {
    throw cleanup
  }
  point([1, 2, 0])
  await assert.rejects(
    replayCommittedRoute({
      page: {
        evaluate,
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

test('event replay holds a straight line once and awaits exact control restoration after script movement', async () => {
  const { host, point, evaluate } = routeBrowser(),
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

test('a fixed route dispatches one consecutive turn directly from the main-world commit while the route read is in flight', async () => {
  const { host, point, evaluate, target } = routeBrowser()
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
  route.steps.push({
    scene: 's003',
    source: 'commit:player.input',
    key: 'ArrowLeft',
    from: [126, 36, 0],
    to: [125, 36, 0],
  })
  route.completion.position = [125, 36, 0]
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
        if (key === 'ArrowLeft') {
          point([125, 36, 0])
          return
        }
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
    consecutiveSteps: true,
    onInput: (a) => actions.push(a),
  })
  try {
    await new Promise((resolve) => setImmediate(resolve))
    assert.deepEqual(calls, ['down:ArrowUp', 'up:ArrowUp', 'down:ArrowLeft'])
  } finally {
    deliver()
    await run
  }
  assert.deepEqual(calls, ['down:ArrowUp', 'up:ArrowUp', 'down:ArrowLeft', 'up:ArrowLeft'])
  assertInputLedger(actions, { requireReceipts: true })
})

test('rejecting the first input phase clears the armed route without sending a key', async () => {
  const { host, point, evaluate } = routeBrowser()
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
  const { point, evaluate } = routeBrowser(),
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
  const { host, point, evaluate } = routeBrowser()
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
    const { host, point } = routeBrowser()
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
    const { host, point, evaluate } = routeBrowser(),
      keys = []
    const extra = () => {
      point([123, 49, 0])
      point([122, 49, 0])
    }
    if (during === 'finalize') {
      const finish = host.__routeFinalize
      host.__routeFinalize = () => {
        extra()
        return finish()
      }
    }
    point([121, 49, 0])
    await assert.rejects(
      replayCommittedRoute({
        page: {
          evaluate,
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
    { host, evaluate } = routeBrowser()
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
    page,
    key: 'ArrowUp',
    facing: 'up',
    onInput: (input) => inputs.push(input),
  })
  assert.deepEqual(
    inputs.map(({ kind, key }) => ({ kind, key })),
    [
      { kind: 'down', key: 'ArrowUp' },
      { kind: 'up', key: 'ArrowUp' },
    ],
  )
  assertInputLedger(inputs, { requireReceipts: true })
  const actions = continuousStoryActions({ actions: inputs })
  assert.deepEqual(
    actions.map(({ kind, holdId, holdTarget }) => [kind, holdId, holdTarget]),
    [
      ['down', 'face:1', { scene: 's005', position: [124, 61, 0], facing: 'up' }],
      ['up', 'face:1', { scene: 's005', position: [124, 61, 0], facing: 'up' }],
    ],
  )
  assert.deepEqual(keys, ['down:ArrowUp', 'up:ArrowUp'])
})

test('facing is anchored before input and rejects movement, scene revisits and a reverted pose', async () => {
  for (const mutation of ['position', 'visit', 'facing']) {
    const { host, evaluate } = routeBrowser(),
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
        key: 'ArrowUp',
        facing: 'up',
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

test('fixed 002 executor consumes the entire exact position sequence in one hold per straight leg; facing is not movement', async () => {
  for (const engine of ['game', 'reforge']) {
    const { host, evaluate } = routeBrowser()
    const actions = []
    const observe = (source, scene, position, ready, dialogue = false) =>
      host.__routeObserve(source, {
        scene,
        sceneVisit: 1,
        actors: { party: { position } },
        routeReady: ready,
        routeDialogue: dialogue,
      })
    const page = { evaluate }
    for (const id of [0, 1]) {
      const route = innInputPlan(engine, id)
      observe('commit:scene-ready', route.steps[0].scene, route.steps[0].from, true)
      page.keyboard = {
        down: async (key) => {
          assert.equal(key, id === 0 ? 'ArrowDown' : 'ArrowLeft')
          observe('commit:player.facing', route.steps[0].scene, route.steps[0].from, true)
          // Deliver all commits before Node can poll, including a transient final cell.
          for (const step of route.steps) observe(step.source, step.scene, step.to, true)
          observe(
            'commit:scene-ready',
            route.completion.scene,
            route.completion.position,
            id === 0,
            id === 1,
          )
        },
        up: async () => {},
      }
      await replayCommittedRoute({ page, route, onInput: (a) => actions.push(a) })
    }
    assertInputLedger(actions, { requireReceipts: true })
    assert.deepEqual(
      actions.map((a) => [a.kind, a.key]),
      [
        ['down', 'ArrowDown'],
        ['up', 'ArrowDown'],
        ['down', 'ArrowLeft'],
        ['up', 'ArrowLeft'],
      ],
    )
  }
})
