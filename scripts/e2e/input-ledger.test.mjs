import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
import { installCommittedRoutePlayback, replayCommittedRoute } from './committed-route.mjs'
import { continuousStoryActions } from './continuous-story.mjs'
import { errandCausalObserverScript } from './errand-observer.mjs'
import { innInputPlan } from './inn-input-plan.mjs'
import {
  assertInputLedger,
  bindStoryPresses,
  createRecordedHold,
  pressRecordedKey,
  withRecordedInputSession,
  withRecordedKey,
} from './input-ledger.mjs'

test('native press receipts stay one-to-one after the page clock drifts from wall time', async () => {
  const listeners = {}
  const elapsed = 1_558_135
  const host = vm.createContext({
    structuredClone,
    TextEncoder,
    performance: { timeOrigin: Date.now() - elapsed - 113, now: () => elapsed },
    addEventListener(type, fn) {
      listeners[type] = fn
    },
  })
  vm.runInContext(
    errandCausalObserverScript({ recordSpace: true, recordDispatchClock: true }),
    host,
  )
  const dispatch = (type) => (code) =>
    listeners[type]({
      code,
      key: { Space: ' ', KeyW: 'w' }[code] ?? code,
      isTrusted: true,
      repeat: false,
    })
  const keyboard = { down: dispatch('keydown'), up: dispatch('keyup') }
  const actions = []
  for (const key of ['Space', 'KeyW', 'ArrowRight', 'Space']) {
    await pressRecordedKey({
      keyboard,
      action: { key, phase: 'story-battle' },
      record: (a) => actions.push(a),
    })
  }
  const { inputs } = host.__readErrandEvidence()
  const received = bindStoryPresses(actions, inputs)
  assert.deepEqual(
    actions.map((action) => received.get(action)),
    inputs.filter((e) => e.type === 'keydown'),
  )
  assert.equal(received.get(actions[3]).atMs, elapsed)
  const late = actions[1].execution.dispatches[1].execution.completedAtMs + 2
  for (const change of [
    { wallAtMs: late },
    { trusted: false },
    { repeat: true },
    { key: 'Space' },
    { type: 'keydown' },
    { order: inputs[2].order },
  ]) {
    assert.throws(
      () => bindStoryPresses(actions, inputs.with(3, { ...inputs[3], ...change })),
      /native/,
    )
  }
  assert.throws(() => bindStoryPresses(actions, inputs.slice(1)), /missing or extra/)
  assert.throws(() => bindStoryPresses(actions, inputs.concat(inputs[0])), /missing or extra/)
})

test('real key executor retains down/up outcomes and releases partial down/up failures without admitting success', async () => {
  for (const fault of [null, 'down', 'up', 'record-up']) {
    const actions = [],
      calls = []
    let held = false,
      failed = false
    const keyboard = {
      down: async (key) => {
        held = true
        calls.push(['down', key])
        if (fault === 'down') throw new Error('partial down')
      },
      up: async (key) => {
        calls.push(['up', key])
        if (fault === 'up' && !failed) {
          failed = true
          throw new Error('partial up')
        }
        held = false
      },
    }
    if (fault === 'record-up') {
      await assert.rejects(
        withRecordedKey({
          keyboard,
          key: 'Escape',
          onInput: (a) => {
            if (a.kind === 'up') throw new Error('record limit')
          },
        }),
      )
    } else {
      const run = pressRecordedKey({
        keyboard,
        action: { key: 'Escape', scope: 'story' },
        record: (a) => actions.push(a),
      })
      if (fault) {
        await assert.rejects(run)
        assert.throws(() => assertInputLedger(actions, { requireReceipts: true }), /not completed/)
      } else {
        await run
        assertInputLedger(actions, { requireReceipts: true })
        assert.deepEqual(
          continuousStoryActions({ actions }).map((a) => a.key),
          ['Escape'],
        )
        const wrong = structuredClone(actions)
        for (const edge of wrong[0].execution.dispatches) edge.key = 'Enter'
        assert.throws(() => assertInputLedger(wrong, { requireReceipts: true }), /key mismatch/)
      }
      assert.equal(
        actions[0].execution.dispatches[0].execution.status,
        fault === 'down' ? 'failed' : 'completed',
      )
    }
    assert.equal(held, false)
    assert.equal(calls.filter(([kind]) => kind === 'down').length, 1)
    assert(calls.some(([kind]) => kind === 'up'))
  }
})

test('a failed input recorder blocks down, never blocks release and cannot turn into success', async () => {
  for (const failedEdge of ['down', 'up']) {
    const calls = [],
      actions = []
    const run = withRecordedKey({
      key: 'Enter',
      keyboard: {
        down: () => calls.push('down'),
        up: () => calls.push('up'),
      },
      onInput(action) {
        actions.push(action)
        if (action.kind === failedEdge) throw null
      },
    })
    await assert.rejects(run, (reason) => reason === null)
    assert.deepEqual(calls, failedEdge === 'down' ? ['up'] : ['down', 'up'])
    assert.deepEqual(
      actions.map(({ kind, execution }) => [kind, execution.status]),
      [
        ['down', failedEdge === 'down' ? 'failed' : 'completed'],
        ['up', failedEdge === 'up' ? 'failed' : 'completed'],
      ],
    )
    assert.throws(() => assertInputLedger(actions, { requireReceipts: true }), /not completed/)
  }
})

test('a failed release recorder and partial physical release keep both errors across retry', async () => {
  const physical = new Error('physical up')
  const log = new Error('recording up')
  const actions = []
  let releases = 0
  await assert.rejects(
    withRecordedKey({
      key: 'Escape',
      keyboard: {
        down() {},
        up() {
          if (++releases === 1) throw physical
        },
      },
      onInput(action) {
        actions.push(action)
        if (action.kind === 'up' && !action.execution.retry) throw log
      },
    }),
    (error) =>
      error instanceof AggregateError &&
      error.errors.length === 2 &&
      error.errors[0] === log &&
      error.errors[1] === physical,
  )
  assert.deepEqual(
    actions.map(({ kind, execution }) => [kind, execution.retry, execution.status]),
    [
      ['down', false, 'completed'],
      ['up', false, 'failed'],
      ['up', true, 'completed'],
    ],
  )
})

test('scope trimming rejects malformed, failed and cross-boundary holds; ordinary menu press is retained', () => {
  const pair = [
    { kind: 'down', key: 'ArrowLeft', scope: 'story' },
    { kind: 'up', key: 'ArrowLeft', scope: 'story' },
  ]
  for (const actions of [
    [pair[0]],
    [pair[1]],
    [pair[0], { ...pair[1], scope: 'boundary' }],
    [
      { ...pair[0], fragment: '003' },
      { ...pair[1], fragment: '004' },
    ],
    [
      { ...pair[0], context: 'story' },
      { ...pair[1], context: 'restore' },
    ],
    [{ key: 'Escape', scope: 'boundry' }],
    [{ key: 'Escape', kind: 'typo' }],
    [{ key: 'Escape', execution: { status: 'failed' } }],
  ])
    assert.throws(() => continuousStoryActions({ actions }))
  assert.deepEqual(
    continuousStoryActions({
      actions: [
        { kind: 'press', key: 'Escape', scope: 'story' },
        { key: 'Escape', scope: 'boundary' },
        ...pair,
      ],
    }).map((a) => a.key),
    ['Escape', 'ArrowLeft', 'ArrowLeft'],
  )
})

test('a held key keeps partial failure identity and a single bounded release result', async () => {
  for (const permanent of [false, true]) {
    const actions = []
    let downCalls = 0,
      upCalls = 0
    const hold = createRecordedHold({
      key: 'ArrowRight',
      onInput: (a) => actions.push(a),
      keyboard: {
        down: async () => {
          downCalls++
          throw new Error('partial down')
        },
        up: async () => {
          if (++upCalls === 1 || permanent) throw new Error('partial up')
        },
      },
    })
    await assert.rejects(hold.down(), /partial down/)
    await assert.rejects(hold.down(), /duplicate/)
    const release = hold.up()
    assert.equal(hold.up(), release)
    await assert.rejects(release)
    await assert.rejects(hold.up())
    assert.equal(downCalls, 1)
    assert.equal(upCalls, 2)
    assert.equal(hold.held, permanent)
    assert.deepEqual(
      actions.map((a) => a.execution.status),
      ['failed', 'failed', permanent ? 'failed' : 'completed'],
    )
    assert.throws(() => assertInputLedger(actions, { requireReceipts: true }), /not completed/)
  }
})

test('continuous input session records actual edges and cleans up when its caller fails', async () => {
  for (const fault of [null, 'down', 'caller']) {
    const actions = [],
      calls = []
    const run = withRecordedInputSession({
      keyboard: {
        down: async (key) => {
          calls.push(['down', key])
          if (fault === 'down') throw new Error('down failure')
        },
        up: async (key) => {
          calls.push(['up', key])
        },
      },
      record: (action) => actions.push(action),
      body: async (execute) => {
        const owner = { key: 'ArrowLeft', fragment: '005', scope: 'story' }
        await execute({ ...owner, kind: 'down', execution: { status: 'old' } })
        if (fault === 'caller') throw new Error('snapshot failure')
        await execute({ ...owner, kind: 'up' })
        await execute({ key: 'Escape', fragment: '005', scope: 'story' })
      },
    })
    if (fault) await assert.rejects(run, /failure/)
    else await run
    assert.deepEqual(calls.slice(0, 2), [
      ['down', 'ArrowLeft'],
      ['up', 'ArrowLeft'],
    ])
    assert.equal(actions.length, fault ? 2 : 3)
    if (fault === 'down') assert.throws(() => assertInputLedger(actions, { requireReceipts: true }))
    else assertInputLedger(actions, { requireReceipts: true })
    if (!fault) assert.equal(actions[2].execution.dispatches[0].kind, 'down')
  }
})

test('fixed 002 executor consumes the entire exact position sequence in one hold per straight leg; facing is not movement', async () => {
  for (const engine of ['game', 'reforge']) {
    const host = {},
      actions = []
    new Function('globalThis', `(${installCommittedRoutePlayback.toString()})()`)(host)
    const observe = (source, scene, position, ready, dialogue = false) =>
      host.__routeObserve(source, {
        scene,
        actors: { party: { position } },
        routeReady: ready,
        routeDialogue: dialogue,
      })
    const page = {
      evaluate: (fn, arg) =>
        new Function('window', 'arg', `return (${fn.toString()})(arg)`)(host, arg),
    }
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
