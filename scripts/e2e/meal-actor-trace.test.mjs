import assert from 'node:assert/strict'
import test from 'node:test'
import { assertActorRecording } from './actor-recording-contract.mjs'
import { assertMealCollector } from './meal-contract.mjs'
import { mealGameServingEntry, mealGameServingStarted } from './meal-journey.mjs'
import { mealObserverFixture } from './meal-observer-fixture.mjs'
import { completedWorldDraw } from './world-draw-test-fixture.mjs'

test('004 observer copies observations and rejects unobserved party moves', () => {
  const { host, now } = mealObserverFixture()
  const state = {
      scene: 's001',
      actors: { party: { position: [0, 0], visible: true } },
      money: 500,
      inventory: [],
      persistent: {},
      control: true,
    },
    original = structuredClone(state)
  host.__mealPoint('render:world', {
    ...state,
    renderEvidence: completedWorldDraw({ atMs: now() }),
  })
  host.__mealMenu('reforge', { active: true, levels: [{ ids: ['item'], cursor: 0 }] })
  host.__mealDispatch('reforge', { itemId: '272' })
  assert.deepEqual(state, original)
  assertMealCollector(host.__readMealEvidence())
  const t = host.__readMealEvidence()
  t.latestMenu.active = false
  t.final.money = 0
  assert.equal(host.__readMealEvidence().latestMenu.active, true)
  assert.equal(host.__readMealEvidence().final.money, 500)
  host.__mealPoint('render:world', {
    ...state,
    renderEvidence: completedWorldDraw({ atMs: now() }),
    actors: { party: { position: [1, 0], visible: true } },
  })
  assert.throws(() => assertMealCollector(host.__readMealEvidence()), /observer error/)
})

test('004 a second restore overflows the single-commit observation budget', () => {
  const { host } = mealObserverFixture()
  host.__mealRestoreCommitted({})
  assert.equal(host.__readMealEvidence().overflow, false)
  host.__mealRestoreCommitted({})
  assert.equal(host.__readMealEvidence().overflow, true)
})

test('004 native Game actor projection retains automatic cursor changes at the same pose', () => {
  const { host } = mealObserverFixture()
  const actors = [15, 16, 19, 20, 24, 25, 26, 56, 59, 60, 61, 62].map((id) => ({
    id,
    x: 100,
    y: 200,
    facing: 'down',
    sState: 1,
    spriteNum: 2,
    nSpriteFrames: 3,
    scriptedFrame: 0,
    triggerMode: 0,
  }))
  const npc = actors.find((e) => e.id === 26)
  npc.autoLabel = 'L_540'
  npc.autoCursor = { ip: 540 }
  const gs = {
    wNumScene: 2,
    frameNum: 1,
    npcs: actors.slice(0, 7),
    allEventObjects: actors,
    party: { x: 400, y: 400, facing: 'down' },
    walkingFrame: { walking: false, stepFrame: 0 },
    PlayerRolesRuntime: { rgwSpriteNum: [2] },
    partyMembers: [0],
    wLayer: 0,
    dwCash: 500,
    inventory: [],
    mode: 'explore',
  }
  for (const ip of [540, 541, null]) {
    npc.autoCursor = ip === null ? undefined : { ip }
    host.__mealGame(gs, 'observe:causal')
  }
  const trace = host.__readMealEvidence()
  assertActorRecording(trace, 'game')
  assert.deepEqual(
    trace.events.filter((e) => e.kind === 'actor' && e.id === 'e26').map((e) => e.state.autoIp),
    [540, 541, null],
  )
  const missing = structuredClone(trace)
  delete missing.events.find((e) => e.kind === 'actor' && e.id === 'e26').state.autoIp
  assert.throws(() => assertActorRecording(missing, 'game'), /missing actor autoIp/)
})

test('004 observer follows the party across placements and rejects an uncommitted re-entry move', () => {
  const { host, now } = mealObserverFixture()
  const point = (source, scene, position) =>
    host.__mealPoint(source, {
      scene,
      renderEvidence: source === 'render:world' ? completedWorldDraw({ atMs: now() }) : null,
      actors: { party: { position, visible: true } },
      persistent: {},
      money: 500,
      inventory: [],
    })
  point('render:world', 's001', [1, 1])
  point('commit:applyRawOpcode', 's001', [2, 2])
  point('tick:tickEventSystem', 's003', [2, 2])
  point('commit:applyRawOpcode', 's003', [3, 3])
  point('tick:tickEventSystem', 's001', [3, 3])
  assertMealCollector(host.__readMealEvidence())
  point('render:world', 's003', [4, 4])
  assert.throws(() => assertMealCollector(host.__readMealEvidence()), /observer error/)
})

test('004 natural game serving startup requires this-leg hide commit, actual serving IP and owner, not merely inactive state', () => {
  const { host: observer, now } = mealObserverFixture()
  const initial = {
    scene: 's001',
    actors: {
      party: { position: [1248, 1104], ip: 469 },
      e15: { position: [1264, 1096], visible: true, state: 1, trigger: 'L_469', triggerMode: 5 },
    },
    inventory: [],
    persistent: {},
    money: 500,
  }
  observer.__mealPoint('render:world', {
    ...initial,
    renderEvidence: completedWorldDraw({ engine: 'game', atMs: now() }),
  })
  const startOrder = observer.__readMealEvidence().events.at(-1).order
  // Native command envelopes are recorded by the real collector. World deltas are separate
  // adapter inputs, so their sampling hook must not stand in for the invocation identity.
  const owner = {}
  const npc = {
    id: 15,
    x: 1264,
    y: 1096,
    sState: 1,
    spriteNum: 0,
    triggerLabel: 'L_469',
    triggerMode: 5,
  }
  const gs = {
    wNumScene: 2,
    frameNum: 1,
    npcs: [npc],
    allEventObjects: [
      npc,
      ...[16, 19, 20, 24, 25, 26, 56, 59, 60, 61, 62].map((id) => ({ ...npc, id, sState: 0 })),
    ],
    party: { x: 1248, y: 1104, facing: 'down' },
    walkingFrame: { walking: false, stepFrame: 0 },
    PlayerRolesRuntime: { rgwSpriteNum: [208] },
    partyMembers: [0],
    wLayer: 0,
    dwCash: 500,
    inventory: [],
    mode: 'event',
    eventCursor: { ip: 469 },
  }
  observer.__openingCauseGame(gs, 'command', owner, {
    ip: 469,
    command: { op: 'raw', opcode: 73, operands: [65535, 0, 0] },
    channel: 'trigger',
    actor: 15,
  })
  observer.__mealPoint('commit:applyRawOpcode', {
    ...initial,
    actors: { ...initial.actors, e15: { ...initial.actors.e15, visible: false, state: 0 } },
  })
  npc.sState = 0
  gs.eventCursor.ip = 470
  observer.__openingCauseGame(gs, 'command', owner, {
    ip: 470,
    command: { op: 'setDialogStyleBottom' },
    channel: 'trigger',
    actor: 15,
  })
  observer.__mealPoint('observe:causal', {
    ...initial,
    actors: {
      party: { ...initial.actors.party, ip: 472 },
      e15: { ...initial.actors.e15, visible: false, state: 0 },
    },
  })
  const trace = observer.__readMealEvidence(),
    cursor = { scene: 2, owner: 15, ip: 472 }
  assert.equal(trace.pages.length, 0, 'first dialogue need not already have a fully rendered page')
  assert.equal(mealGameServingStarted(trace, startOrder, cursor), true)
  for (const patch of [{ scene: 4 }, { owner: 19 }, { ip: 565 }, { ip: undefined }])
    assert.equal(mealGameServingStarted(trace, startOrder, { ...cursor, ...patch }), false)
  assert.equal(
    mealGameServingStarted(trace, trace.events.at(-1).order, cursor),
    false,
    'an old leg cannot authorize the handoff',
  )
  // A complete trace also needs the actual hide writer; an inactive pose alone is insufficient.
  const wrongWriter = structuredClone(trace)
  wrongWriter.events.find((e) => e.id === 'e15' && e.source === 'commit:applyRawOpcode').source =
    'observe:causal'
  assertMealCollector(wrongWriter)
  assert.equal(mealGameServingStarted(wrongWriter, startOrder, cursor), false)

  // Truncating just one stream invalidates the global event sequence.
  const prefix = { ...trace, causes: trace.causes.slice(0, -1) }
  assert.throws(() => mealGameServingStarted(prefix, startOrder, cursor), /order|gap/)
  const beforeHide = { ...trace, events: trace.events.slice(0, 2) }
  assert.throws(() => mealGameServingStarted(beforeHide, startOrder, cursor), /order|gap/)
  for (const field of ['runId', 'sceneVisit', 'actor', 'ip']) {
    const wrong = structuredClone(trace)
    wrong.causes.at(-1)[field] = -1
    assert.equal(mealGameServingStarted(wrong, startOrder, cursor), false)
  }
})

test('004 game serving reads cursor and active footprint atomically without a trace RPC between them', async () => {
  const live = {
    target: { id: 15, scene: 2, state: 1, triggerMode: 5, anchor: [1264, 1096] },
    cursor: { scene: 2, owner: undefined, ip: undefined },
  }
  const calls = []
  const entry = await mealGameServingEntry(
    async () => {
      calls.push('snapshot')
      return structuredClone(live)
    },
    async () => {
      calls.push('trace')
      live.target.state = 0
      throw new Error('trace must not precede active footprint use')
    },
    10,
  )
  assert.equal(entry.kind, 'navigate')
  assert.deepEqual(calls, ['snapshot'])
  live.target.state = 0
  live.cursor = { scene: 2, owner: 15, ip: 472 }
  assert.deepEqual(entry.target, {
    id: 15,
    scene: 2,
    state: 1,
    triggerMode: 5,
    anchor: [1264, 1096],
  })
  const { host } = mealObserverFixture()
  const noProof = {
    scene: 's001',
    actors: {
      party: { position: [1248, 1104], ip: 472 },
      e15: { position: [1264, 1096], visible: false, state: 0, trigger: 'L_469', triggerMode: 5 },
    },
    inventory: [],
    persistent: {},
    money: 500,
  }
  host.__mealPoint('render:world', {
    ...noProof,
    renderEvidence: completedWorldDraw({ engine: 'game' }),
  })
  await assert.rejects(
    mealGameServingEntry(
      async () => structuredClone(live),
      async () => host.__readMealEvidence(),
      -1,
    ),
    /no actual current-leg/,
  )
})
