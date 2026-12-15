import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
import { createEvidenceRecorder } from './evidence-recorder.mjs'
import { innCausalObserverScript, installInnObserver, readInnGame } from './inn-observer.mjs'
import { completedWorldDraw } from './world-draw-test-fixture.mjs'

test('live inn progress never clones causal or resource archives; the final export still includes them', () => {
  let causalReads = 0
  let resourceReads = 0
  const cloned = []
  const context = vm.createContext({
    performance,
    TextEncoder,
    readResource: () => resourceReads++,
    structuredClone(value) {
      cloned.push(Object.keys(value))
      return structuredClone(value)
    },
    installCausal: () => ({
      clock: () => null,
      read: () => {
        causalReads++
        return [{ phase: 'retained' }]
      },
    }),
  })
  vm.runInContext(
    `(${installInnObserver.toString()})(installCausal, (options) => {
      const recorder = (${createEvidenceRecorder.toString()})(options)
      const resources = recorder.resources
      recorder.resources = () => { readResource(); return resources() }
      return recorder
    })`,
    context,
  )
  context.__e2eRecordSpriteFrame({ width: 1, height: 1, pixels: [7], opaque: [1] })
  context.__innPoint('render:world', {
    renderEvidence: completedWorldDraw(),
    scene: 's003',
    actors: {},
    roomActors: [],
    money: 500,
    control: true,
  })
  cloned.length = 0
  const progress = context.__readInnProgress()
  assert.equal(causalReads, 0)
  assert.equal(resourceReads, 0)
  assert.equal(cloned.length, 1)
  assert.deepEqual(progress.errors, [])
  for (const field of ['causes', 'resources', 'events', 'worldRenders'])
    assert(!cloned[0].includes(field))
  assert.equal(progress.final.money, 500)
  progress.final.money = 0
  const full = context.__readInnEvidence()
  assert.equal(causalReads, 1)
  assert.equal(full.final.money, 500)
  assert.deepEqual(full.causes, [{ phase: 'retained' }])
  assert.equal(resourceReads, 1)
  assert.equal(full.resources.length, 1)
  assert.deepEqual(full.resources[0].pixels, [7])
  assert.equal(
    progress.order,
    Math.max(...[...full.events, ...full.worldRenders, ...full.resources].map((e) => e.order)),
  )
})

test('002 observes actual causal clocks and wait ownership without changing actor state', () => {
  const context = vm.createContext({ structuredClone, performance, TextEncoder })
  vm.runInContext(innCausalObserverScript(), context)
  assert.equal(typeof context.__openingCauseFrame, 'function')
  const state = {
    scene: 's003',
    tick: 1,
    actors: {
      e56: { position: [124, 45, 0], facing: 'left', visible: true, frame: 0 },
    },
    roomActors: [],
    control: false,
    money: 0,
  }
  context.__innPoint('commit:scene-ready', state)
  const before = structuredClone(state)
  context.__openingCauseFrame({ now: 100, realNow: 100, frozen: false })
  const signal = {},
    timer = {},
    runner = {}
  context.__openingCauseRun(runner, signal, { self: { scene: 's003', entity: 'e56' } })
  context.__openingCauseStep(runner, {
    self: { scene: 's003', entity: 'e56' },
    command: { kind: 'leaf', command: { kind: 'wait', ms: 100 } },
  })
  context.__openingCauseTimer('wait-start', timer, signal, { now: 100, deadline: 200, ms: 100 })
  context.__innPoint('render:world', { ...state, renderEvidence: completedWorldDraw() })
  context.__openingCauseFrame({ now: 200, realNow: 200, frozen: false })
  context.__openingCauseTimer('wait-end', timer, signal, { reason: 'deadline' })
  const trace = context.__readInnEvidence()
  assert.deepEqual(state, before)
  assert.deepEqual(trace.errors, [])
  assert.equal(trace.overflow, false)
  assert.deepEqual(
    trace.causes.map((e) => e.phase),
    ['clock', 'run-started', 'command', 'wait-start', 'clock', 'wait-end'],
  )
  const start = trace.causes[3],
    end = trace.causes[5]
  assert.equal(start.runId, end.runId)
  assert.equal(start.waitId, end.waitId)
  assert.deepEqual(start.poses.e56.state, state.actors.e56)
  assert.deepEqual(trace.worldRenders[0].causalFrame, trace.causes[0].clock)
  assert(start.order < trace.worldRenders[0].order && trace.worldRenders[0].order < end.order)
})

test('the Game route read excludes hidden IDs, stale trio tiles and vanishing actors', () => {
  const npcs = [
    { id: 59, x: 2192, y: 584, sState: 2, sVanishTime: 800 },
    { id: 60, x: 2208, y: 592, sState: 2, sVanishTime: 0 },
    { id: 61, x: 2224, y: 600, sState: 2, sVanishTime: 0 },
    { id: 62, x: 2240, y: 608, sState: 1, sVanishTime: 0 },
    { id: 63, x: 2240, y: 624, sState: 2, sVanishTime: 0 },
  ]
  const allEventObjects = [{ id: 60, x: 2240, y: 624, sState: 0, sVanishTime: 0 }]
  const gs = { wNumScene: 3, party: { x: 2192, y: 600 }, npcs, allEventObjects }
  const state = vm.runInNewContext(`(${readInnGame})()`, { window: { __tpgs: gs } })
  assert.deepEqual(structuredClone(state.routeActors), [{ col: 107, row: -32, collide: true }])
})

function observer() {
  const host = {}
  new Function('globalThis', 'performance', innCausalObserverScript())(host, { now: () => 1 })
  return host
}
const state = (position = [0, 0, 0]) => ({
  scene: 's003',
  actors: { e59: { position, visible: true, facing: 'up' } },
  money: 0,
  control: false,
  roomActors: [],
})
test('collector copies a restore before recording the next scene event and rejects a third restore', () => {
  const h = observer(),
    payload = { world: { money: 500 } }
  h.__innRestoreCommitted(payload)
  payload.world.money = 9
  h.__innPoint('commit:move', state())
  const dto = h.__readInnEvidence()
  assert.equal(dto.restoreCommits[0].payload.world.money, 500)
  assert.equal(dto.restoreCommits[0].source, 'commit:restorePayload')
  assert.equal(dto.restoreCommits[0].order, 0)
  assert.equal(dto.events[0].order, 1)
  dto.restoreCommits[0].payload.world.money = 11
  assert.equal(h.__readInnEvidence().restoreCommits[0].payload.world.money, 500)
  h.__innRestoreCommitted(payload)
  h.__innRestoreCommitted(payload)
  assert.equal(h.__readInnEvidence().restoreCommits.length, 2)
  assert.equal(h.__readInnEvidence().overflow, true)
})

test('game page identities follow actual body arrays: append is one page, actual reset is another', () => {
  const h = observer()
  h.__innPoint('render:world', {
    ...state(),
    renderEvidence: completedWorldDraw({ engine: 'game' }),
  })
  const d = {
    shownLines: [],
    currentLineText: 'row 25',
    charsRevealed: 6,
    titleText: '苗人头领',
    style: 'bottom',
  }
  h.__innGameRendered({ wNumScene: 4, dialogBox: d })
  d.shownLines.push('row 25')
  d.currentLineText = 'row 27'
  h.__innGameRendered({ wNumScene: 4, dialogBox: d })
  d.shownLines = []
  h.__innGameRendered({ wNumScene: 4, dialogBox: d })
  const pages = h.__readInnEvidence().pages
  assert.equal(pages[0].page.instance, pages[1].page.instance)
  assert.notEqual(pages[1].page.instance, pages[2].page.instance)
})
test('sampling cannot pass as actual committed movement, and mid-sample round trips remain two writes', () => {
  const h = observer()
  h.__innPoint('before:move', state())
  h.__innPoint('commit:move', state([1, 0, 0]))
  h.__innPoint('commit:move', state())
  assert.deepEqual(
    h
      .__readInnEvidence()
      .events.filter((e) => e.kind === 'actor')
      .map((e) => [e.source, e.state.position]),
    [
      ['before:move', [0, 0, 0]],
      ['commit:move', [1, 0, 0]],
      ['commit:move', [0, 0, 0]],
    ],
  )
  h.__innPoint('render:world', { ...state([7, 0, 0]), renderEvidence: completedWorldDraw() })
  assert.match(h.__readInnEvidence().errors[0], /unobserved committed move/)
})
test('inn DTOs detach source state and collector output; overflow rejects rather than truncates silently', () => {
  const h = observer(),
    s = state()
  h.__innPoint('commit:move', s)
  s.actors.e59.position[0] = 9
  const dto = h.__readInnEvidence()
  const actorEvent = dto.events.find((event) => event.kind === 'actor' && event.id === 'e59')
  assert(actorEvent)
  actorEvent.state.position[0] = 11
  const storedActorEvent = h
    .__readInnEvidence()
    .events.find((event) => event.kind === 'actor' && event.id === 'e59')
  assert.equal(storedActorEvent.state.position[0], 0)
  for (let i = 0; i < 6002; i++) h.__innPoint('commit:move', state([i, 0, 0]))
  assert.equal(h.__readInnEvidence().overflow, true)
})
