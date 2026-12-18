import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assertClearDetour, assertNoUnplannedYield, planYieldDetour } from './route-yield.mjs'

test('an outbound push and a return to the same anchor still interrupt fixed input', () => {
  // The first edge is the push observed between the old city stop and its late save.
  for (const [engine, source, from, to] of [
    ['game', 'commit:pushPartyAwayFromBlockingNpcs', [448, 1296], [432, 1288]],
    ['reforge', 'commit:player.passive-yield', [95, 67, 0], [94, 67, 0]],
  ]) {
    const push = {
      scene: 's022',
      sceneVisit: 4,
      tick: 22195,
      order: 62308,
      kind: 'actor',
      id: 'party',
      source,
      before: { position: from },
      state: { position: to },
    }
    const back = { ...push, tick: 22196, order: 62312, before: push.state, state: push.before }
    const control = {
      ...push,
      source: engine === 'game' ? 'commit:tickSceneInput' : 'commit:player.input',
    }
    assertNoUnplannedYield({ events: [control, { ...back, source: control.source }] }, engine)
    assert.throws(
      () => assertNoUnplannedYield({ events: [push, back] }, engine),
      /s022 visit 4 tick 22195 order 62308: \[95,67\] → \[94,67\]/,
    )
  }
})

// Minimal projection of the Reforge s022 gate contact, including the
// intervening pose refresh that separates the two position commits.
function gateTrial() {
  const scene = 's022'
  const at = { scene, sceneVisit: 4, tick: 380, kind: 'actor' }
  const mark = { scene, sceneVisit: 4, position: [95, 67, 0], order: 349 }
  const npc = {
    ...at,
    id: 'e411',
    order: 61688,
    source: 'commit:meta.entity.pos',
    before: { position: [95, 66.5, 0] },
    state: {
      visible: true,
      state: 2,
      position: [95, 66.75, 0],
      frameDebug: { gaitOwner: { source: 'auto' } },
    },
  }
  const push = {
    ...at,
    id: 'party',
    order: 61690,
    source: 'commit:player.pos',
    before: { position: mark.position },
    state: { position: [94, 67, 0] },
  }
  const trace = {
    overflow: false,
    errors: [],
    pages: [],
    inputs: [],
    events: [
      { kind: 'control', scene, sceneVisit: 4, order: 89, state: true },
      npc,
      { ...npc, order: 61689, source: 'before:player.pos', before: npc.state },
      push,
    ],
    final: {
      scene,
      actors: { party: push.state },
      control: true,
      routeReady: true,
      routeDialogue: false,
    },
  }
  const leg = {
    id: 'walk',
    scene,
    start: [94, 67],
    holds: [
      ['ArrowUp', 1],
      ['ArrowRight', 1],
    ],
    completion: { scene, position: [95, 66], mode: 'ready' },
  }
  return { engine: 'reforge', mark, leg, trace }
}

test('the authored patrol writes a generic position, unlike a restore or a scripted relocation', () => {
  const trial = gateTrial()
  const { trace, engine } = trial
  const [free, npc, , push] = trace.events
  assert.throws(
    () => assertNoUnplannedYield(trace, engine),
    /commit:player.pos at s022 visit 4 tick 380 order 61690: \[95,67\] → \[94,67\] \/ e411/,
  )
  assertNoUnplannedYield(
    { events: [free, { ...push, tick: 0, before: { position: [96, 32, 0] } }] },
    engine,
  )
  assertNoUnplannedYield(
    {
      events: [
        { ...free, state: false },
        { ...push, before: { position: [90, 30, 0] }, state: { position: [90, 36, 0] } },
      ],
    },
    engine,
  )
  for (const wrong of [
    { tick: 379 },
    { sceneVisit: 3 },
    { state: { ...npc.state, visible: false } },
    { state: { ...npc.state, position: [95, 66.5, 0] } },
  ]) {
    trace.events[1] = { ...npc, ...wrong }
    assert.throws(() => assertNoUnplannedYield(trace, engine), /unexplained free movement/)
    assert.throws(() => planYieldDetour(trial), /missing or ambiguous NPC contact/)
  }
})

test('one idle contact permits a fixed detour only while control and a clear path persist', () => {
  const trial = gateTrial()
  const { plan } = planYieldDetour(trial)
  const snapshot = {
    scene: 's022',
    position: [94, 67, 0],
    runtime: { fadeBlack: 0, dialogueSlots: [] },
    routeActors: [{ col: 95, row: 69.5 }],
  }
  assertClearDetour(snapshot, 'reforge', plan)
  assert.throws(
    () =>
      assertClearDetour({ ...snapshot, routeActors: [{ col: 95, row: 66.25 }] }, 'reforge', plan),
    /occupied/,
  )
  for (const busy of [{ battleActive: true }, { scriptRunning: true }, { dialogueSlots: [{}] }]) {
    assert.throws(
      () =>
        assertClearDetour(
          { ...snapshot, runtime: { ...snapshot.runtime, ...busy } },
          'reforge',
          plan,
        ),
      /not in free control/,
    )
  }
  const { trace } = trial
  const push = trace.events.at(-1)
  trace.events.push({ ...push, order: 61700, before: push.state, state: push.before })
  assert.throws(() => planYieldDetour(trial), /exactly one displacement/)
  trace.events.pop()
  trace.events.push(
    { kind: 'control', order: 61700, state: false },
    { kind: 'control', order: 61710, state: true },
  )
  assert.throws(() => planYieldDetour(trial), /scene or control changed/)
})

test('a precise return must use the right approach and cannot resume a held key', () => {
  const trial = gateTrial()
  trial.leg = {
    ...trial.leg,
    holds: [
      ['ArrowDown', 1],
      ['ArrowRight', 1],
      ['ArrowUp', 1],
    ],
    completion: { ...trial.leg.completion, position: [95, 67] },
    facing: 'up',
  }
  const { plan } = planYieldDetour(trial)
  assert.deepEqual(plan.steps.at(-1).to, trial.mark.position)
  trial.leg.holds = [['ArrowRight', 1]]
  assert.throws(() => planYieldDetour(trial), /wrong final approach/)
  trial.leg.facing = 'right'
  trial.trace.inputs.push({ key: 'ArrowUp', order: 340, type: 'keydown' })
  assert.throws(() => planYieldDetour(trial), /input still held/)
})
