import assert from 'node:assert/strict'
import test from 'node:test'
import { kitchenCausalObserverScript } from './kitchen-observer.mjs'
import { completedWorldDraw } from './world-draw-test-fixture.mjs'

function observer() {
  const host = {}
  new Function('globalThis', 'performance', kitchenCausalObserverScript())(host, { now: () => 1 })
  return host
}
test('003 observer detached copies and captures kitchen-scene pages without altering world', () => {
  const host = observer(),
    state = {
      scene: 's001',
      actors: { party: { position: [0, 0], visible: true } },
      persistent: {},
      money: 500,
      inventory: [],
      control: true,
    }
  const original = structuredClone(state)
  host.__kitchenPoint('render:world', { ...state, renderEvidence: completedWorldDraw() })
  host.__openingCauseDialog('open', null, { phase: 'typing' })
  const page = {
    phase: 'waiting-input',
    dialogueId: 'aunt',
    slot: 'top',
    cueIndex: 0,
    pageIndex: 0,
    pageStartedAtMs: 1,
    pageText: 'hello',
  }
  host.__kitchenRendered(page)
  page.pageText = 'next'
  assert.deepEqual(state, original)
  const trace = host.__readKitchenEvidence()
  trace.final.money = 1
  assert.equal(host.__readKitchenEvidence().final.money, 500)
  assert.deepEqual(trace.errors, [])
  assert.deepEqual(
    trace.pages.map((row) => [row.scene, row.engine, row.page.pageText]),
    [['s001', 'reforge', 'hello']],
  )
})
test('003 NPC renders have a separate baseline from commits and record control handoff', () => {
  const host = observer(),
    state = {
      scene: 's001',
      actors: { e19: { position: [89, 45, 0], visible: true, facing: 'down', frameRendered: 1 } },
      persistent: {},
      money: 500,
      inventory: [],
      control: false,
    }
  const render = () =>
    host.__kitchenPoint('render:world', {
      ...state,
      renderEvidence: completedWorldDraw({ actors: { e19: { ...state.actors.e19, frame: 1 } } }),
    })
  host.__kitchenPoint('commit:entity.pos', state)
  render()
  state.actors.e19.position = [89, 46, 0]
  host.__kitchenPoint('commit:entity.pos', state)
  state.control = true
  render()
  render()
  const trace = host.__readKitchenEvidence()
  assert.deepEqual(trace.errors, [])
  assert.deepEqual(
    trace.events
      .filter((e) => e.kind === 'actor-render')
      .map((e) => [e.state.position, e.state.frame]),
    [
      [[89, 45, 0], 1],
      [[89, 46, 0], 1],
    ],
  )
  assert.deepEqual(
    trace.events.filter((e) => e.kind === 'control').map((e) => e.state),
    [false, true],
  )
})
test('003 observer reports uncommitted movement and seals all streams on frame overflow', () => {
  const host = observer(),
    state = {
      scene: 's003',
      actors: { party: { position: [0, 0], visible: true } },
      persistent: {},
      money: 500,
      inventory: [],
    }
  host.__kitchenPoint('render:world', { ...state, renderEvidence: completedWorldDraw() })
  host.__kitchenPoint('render:world', {
    ...state,
    actors: { party: { position: [1, 0], visible: true } },
    renderEvidence: completedWorldDraw(),
  })
  assert(host.__readKitchenEvidence().errors.some((e) => e.includes('unobserved committed move')))
  for (let i = 0; i < 4001; i++) host.__kitchenPartyFrame('game', { position: [i, 0] })
  assert.equal(host.__readKitchenEvidence().overflow, true)
  for (let i = 0; i < 3; i++) host.__kitchenRestoreCommitted({ money: i })
  assert.equal(host.__readKitchenEvidence().restoreCommits.length, 0, 'overflow seals all streams')
})
test('003 browser init installs causal hooks and retains detached scene poses', () => {
  const host = observer()
  const state = {
    scene: 's003',
    tick: 1,
    actors: { e56: { position: [137, 66], frame: 0 } },
    control: true,
  }
  host.__kitchenPoint('commit:test', state)
  host.__openingCauseFrame({ now: 100, realNow: 100, frozen: false, stepping: false })
  host.__kitchenPoint('render:world', { ...state, renderEvidence: completedWorldDraw() })
  state.actors.e56.position[0] = 999
  const trace = host.__readKitchenEvidence()
  assert.deepEqual(trace.errors, [])
  assert.deepEqual(trace.causes[0].poses.e56.state.position, [137, 66])
  assert.equal(
    trace.causes[0].poses.e56.commitOrder,
    trace.events.find((e) => e.id === 'e56').order,
  )
  assert.deepEqual(trace.worldRenders[0].causalFrame, trace.causes[0].clock)
  const raw = JSON.stringify(trace)
  const progress = host.__readKitchenProgress()
  assert.equal(
    progress.order,
    Math.max(
      ...[...trace.events, ...trace.causes, ...trace.worldRenders].map((event) => event.order),
    ),
  )
  progress.final.actors.e56.position[0] = 888
  host.__readKitchenRouteEvidence().events.length = 0
  assert.equal(
    JSON.stringify(host.__readKitchenEvidence()),
    raw,
    'compact queries mutated the full trace',
  )
})
