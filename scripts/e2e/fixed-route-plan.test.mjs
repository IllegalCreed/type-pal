import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
import { installCommittedRoutePlayback } from './committed-route.mjs'
import { errandCausalObserverScript } from './errand-observer.mjs'
import {
  assertConsecutiveRouteSteps,
  executeFixedRoute,
  fixedRoutePlan,
  recordFixedRouteLeg,
} from './fixed-route-plan.mjs'
import { innCausalObserverScript } from './inn-observer.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { dispatchRouteKeyup, partyCommit, releaseContext } from './route-browser-fixture.mjs'

test('fixed journey binds actual input ledger, event route and independent completion without rewriting its plan', async () => {
  for (const fault of [null, 'missing-recorded-commit', 'wrong-story-end']) {
    const target = new EventTarget()
    let delayedReceipt = false
    const host = vm.createContext({
      addEventListener: target.addEventListener.bind(target),
      removeEventListener: target.removeEventListener.bind(target),
      structuredClone,
      performance,
      TextEncoder,
      setTimeout,
      clearTimeout,
    })
    vm.runInContext(innCausalObserverScript(), host)
    vm.runInContext(`(${installCommittedRoutePlayback.toString()})()`, host)
    let pos = [3, 4, 0]
    const point = () =>
      host.__innPoint('commit:player.input', {
        scene: 's003',
        actors: { party: { position: pos, facing: 'left' } },
        roomActors: [],
        routeReady: true,
        routeDialogue: false,
        control: true,
        money: 0,
      })
    point()
    const plan = fixedRoutePlan('reforge', {
      id: 'test:fixed',
      scene: 's003',
      start: [3, 4],
      holds: [['ArrowLeft', 2]],
      completion: { scene: 's003', position: [1, 4], mode: 'ready' },
    })
    const original = structuredClone(plan),
      calls = [],
      report = { actions: [], route: { inputs: [], legs: [] } }
    const run = () =>
      executeFixedRoute({
        page: {
          context: releaseContext(host),
          evaluate: async (fn, arg) => {
            const result = await new Function('window', 'arg', `return (${fn.toString()})(arg)`)(
              host,
              arg,
            )
            // The next movement tick can precede delivery of the final position.
            if (!fault && !delayedReceipt && result?.value?.position?.[0] === 1) {
              delayedReceipt = true
              if (calls.at(-1)?.[0] === 'down') {
                pos = [0, 4, 0]
                point()
              }
            }
            return result
          },
          keyboard: {
            down: async (key) => {
              calls.push(['down', key])
              for (const col of [2, 1]) {
                pos = [col, 4, 0]
                point()
              }
            },
            up: async (key) => {
              calls.push(['up', key])
              dispatchRouteKeyup(target, key)
            },
          },
        },
        engine: 'reforge',
        plan,
        scene: 's003',
        id: 0,
        phase: 'walk',
        report,
        snapshot: async () => ({
          scene: 's003',
          position: pos,
          ready: fault !== 'wrong-story-end',
        }),
        evidence: async () => {
          const trace = host.__readInnEvidence()
          if (fault === 'missing-recorded-commit')
            trace.events = trace.events.filter((event) => event.state?.position?.[0] !== 2)
          return trace
        },
        ready: (s) => s.ready,
        finished: (s) => s.ready,
      })
    if (fault)
      await assert.rejects(
        run,
        fault === 'wrong-story-end' ? /independent story condition/ : /differ from fixed plan/,
      )
    else {
      await run()
      assert.equal(delayedReceipt, true)
      assertInputLedger(report.actions, { requireReceipts: true })
      const [leg] = JSON.parse(JSON.stringify(report)).route.legs
      assert.deepEqual(leg.replay.completion, plan.completion)
      assert.deepEqual(leg.inputPlan, plan)
      const incomplete = { route: { legs: [] } }
      assert.throws(
        () => recordFixedRouteLeg(incomplete, leg, () => plan),
        /requires an expanded authored input plan/,
      )
      assert.deepEqual(incomplete.route.legs, [])
      assert.equal(report.actions[0].scope, 'story')
      assert.equal(report.actions[0].routeId, 0)
    }
    assert.deepEqual(calls, [
      ['down', 'ArrowLeft'],
      ['up', 'ArrowLeft'],
    ])
    assert.deepEqual(plan, original, 'observations cannot rewrite the expected route')
    assert.equal(report.route.legs.length, fault ? 0 : 1)
  }
})

test('live route intervals keep input commits and exact bounds while retaining full actor evidence', () => {
  const host = vm.createContext({
    structuredClone,
    performance,
    TextEncoder,
    addEventListener() {},
  })
  vm.runInContext(errandCausalObserverScript(), host)
  const point = (source, col, control = true) =>
    host.__errandPoint(source, {
      scene: 's003',
      actors: { party: { position: [col, 4, 0], facing: 'left' } },
      control,
      money: 0,
    })

  point('commit:player.input', 4)
  const start = host.__readErrandRouteInterval()
  assert.deepEqual(start.events, [])
  point('commit:player.input', 3)
  point('commit:script', 2)
  point('commit:player.input', 1)
  point('commit:refreshRuntimeProjection', 1)

  const interval = host.__readErrandRouteInterval(start.throughOrder)
  const full = host.__readErrandRouteEvidence()
  assert.equal(interval.throughOrder, full.events.at(-1).order)
  assert.deepEqual(
    interval.events.map(({ state }) => state.position[0]),
    [3, 1],
  )
  assert.deepEqual(
    full.events.map(({ state }) => state.position[0]),
    [4, 3, 2, 1, 1],
  )
  assert.deepEqual(host.__readErrandRouteInterval(interval.throughOrder).events, [])
  point('commit:player.input', 0, false)
  const landing = host.__readErrandRouteInterval(interval.throughOrder, true)
  assert.deepEqual(
    landing.events.map((e) => e.kind),
    ['actor', 'control'],
  )
  const [foot, loss] = landing.events
  assert.equal(loss.state, false)
  assert.equal(host.__readErrandRouteInterval().throughOrder, foot.order)
  assert.equal(landing.throughOrder, loss.order)
  assert.deepEqual(host.__readErrandRouteInterval(landing.throughOrder, true).events, [])
})

test('a recorded village leg needs matching moves on adjacent beats of the same visit', () => {
  const source = 'commit:tickSceneInput'
  const { steps } = fixedRoutePlan('game', {
    id: 'village',
    scene: 's004',
    start: [140, 31],
    holds: [['ArrowRight', 2]],
    completion: { scene: 's004', position: [142, 31], mode: 'ready' },
  })
  const receipt = steps.map((step, index) => ({ ...step, order: [21, 25][index] }))
  const first = {
    ...partyCommit(21, source, [1744, 1368], [1760, 1376]),
    scene: 's004',
    sceneVisit: 2,
    tick: 2504,
  }
  const second = {
    ...partyCommit(25, source, [1760, 1376], [1776, 1384]),
    scene: 's004',
    sceneVisit: 2,
    tick: 2505,
  }
  const verify = (...events) => assertConsecutiveRouteSteps({ events }, receipt)
  verify(first, second)
  assert.throws(() => verify(first, { ...second, tick: 2506 }), /extra world beat/)
  assert.throws(() => verify(first, { ...second, sceneVisit: 3 }), /native movement clock/)
  assert.throws(() => verify(first, { ...second, state: second.before }), /position/)
  assert.throws(
    () => verify({ ...first, sceneVisit: null }, { ...second, sceneVisit: null }),
    /native movement clock/,
  )
})

test('a seventh blocked Game beat needs an unfinished 600 ms fade at input dispatch', () => {
  const scene = 's065',
    sceneVisit = 4,
    source = 'commit:tickSceneInput'
  const { steps } = fixedRoutePlan('game', {
    id: 'battle',
    scene,
    start: [139, 66],
    holds: [['ArrowRight', 2]],
    completion: { scene, position: [141, 66], mode: 'ready' },
  })
  const route = steps.map((step, i) => ({ ...step, order: i ? 50 : 1 }))
  const events = route.map(({ order, from, to }, i) => ({
    ...partyCommit(order, source, from, to),
    scene,
    sceneVisit,
    tick: i ? 49031 : 49021,
    atMs: i ? 68236 : 62000,
  }))
  const control = (order, tick, state, atMs) => ({
    kind: 'control',
    scene,
    sceneVisit,
    order,
    tick,
    state,
    atMs,
  })
  events.splice(1, 0, control(2, 49022, false, 62100), control(3, 49023, true, 67536.6))
  const causes = []
  for (let i = 0; i < 8; i++) {
    const clock = {
      now: [67535.7, 67635.7, 67735.7, 67835.7, 67935.7, 68035.6, 68135.6, 68235.6][i],
    }
    const add = (phase) =>
      causes.push({
        phase,
        engine: 'game',
        scene,
        sceneVisit,
        order: 4 + causes.length,
        tick: 49024 + i,
        paletteFade: i < 7,
        clock,
      })
    add('auto-explore-start')
    if (i === 7) add('auto-batch-start')
    add('auto-explore-end')
  }
  const check = (rows, delta = 0) =>
    assertConsecutiveRouteSteps(
      { events: [...events.slice(0, -1), { ...events.at(-1), tick: 49031 + delta }], causes: rows },
      route,
      [{ scene, menu: 63000, screens: [{ atMs: 67000 }] }],
    )
  check(causes)
  // The callback timestamp is exactly 600 ms after the first, while
  // the adjacent native draws straddle the real release deadline.
  events[2].source = 'tick:tickEventSystem'
  const edge = structuredClone(causes)
  const start = edge[12]
  start.clock.now = 68135.7
  start.atMs = 68136.5
  edge[13].atMs = 68136.5
  const stamp = { engine: 'game', scene, sceneVisit, tick: start.tick, clock: start.clock }
  const draw = { ...stamp, phase: 'dialogue-presentation', source: 'draw' }
  const previous = {
    ...draw,
    tick: start.tick - 1,
    clock: edge[11].clock,
    renderId: 278,
    atMs: 68119.8,
  }
  edge.splice(14, 0, { ...draw, renderId: 279, atMs: 68137.2 })
  edge.splice(12, 0, previous, { ...stamp, phase: 'clock', atMs: 68136.4 })
  for (const [i, q] of edge.entries()) q.order = 4 + i
  check(edge)
  previous.renderId--
  assert.throws(() => check(edge), /battle fade duration/)
  previous.renderId++
  previous.atMs = 68136.6
  assert.throws(() => check(edge), /battle fade duration/)
  for (const corrupt of [
    (rows) => rows.splice(4, 1),
    (rows) => {
      rows[8].sceneVisit++
    },
    (rows) => {
      rows[5].paletteFade = false
    },
    (rows) => {
      rows[12].clock.now = 68136
    },
    (rows) => {
      rows[9].phase = 'auto-batch-start'
    },
  ]) {
    const copy = structuredClone(causes)
    corrupt(copy)
    assert.throws(() => check(copy), /battle fade/)
  }
  assert.throws(() => check([]), /first movement/)
  assert.throws(() => check(causes, 1), /first movement/)
})

test('interrupted Game input retains the clock and actual draw used by offline fade checks', () => {
  const host = vm.createContext({
    structuredClone,
    performance,
    TextEncoder,
    addEventListener() {},
  })
  vm.runInContext(errandCausalObserverScript(), host)
  const gs = {
    wNumScene: 4,
    frameNum: 18,
    mode: 'battle',
    party: { x: 16, y: 8, facing: 'left' },
    walkingFrame: { walking: false },
    PlayerRolesRuntime: { rgwSpriteNum: [1] },
    partyMembers: [0],
    partyScriptedFrame: [],
    dwCash: 4,
    allEventObjects: [],
    npcs: [],
  }
  host.__errandGame(gs, 'commit:tickSceneInput')
  const start = host.__readErrandRouteInterval().throughOrder
  gs.mode = 'explore'
  host.__errandGame(gs, 'tick:tickEventSystem')
  gs.frameNum++
  host.__openingCauseGame(gs, 'clock', null, {
    frameId: gs.frameNum,
    now: 800,
    autoEligible: false,
  })
  host.__openingCauseGame(gs, 'auto-explore-start', null, { paletteFade: true })
  host.__openingCauseGame(gs, 'auto-explore-end', null, { paletteFade: true })
  host.__openingCauseDialogueDraw('game', gs)
  gs.party.x = 0
  host.__errandGame(gs, 'commit:tickSceneInput')
  const { causes } = host.__readErrandRouteInterval(start, true)
  assert.deepEqual(
    causes.map((q) => q.phase),
    ['clock', 'auto-explore-start', 'auto-explore-end', 'dialogue-presentation'],
  )
  const trace = host.__readErrandEvidence()
  assert.deepEqual(
    causes.map((q) => [q.order, q.atMs, q.clock.now, q.source, q.renderId]),
    trace.causes.map((q) => [q.order, q.atMs, q.clock.now, q.source, q.renderId]),
  )
  assert.deepEqual(host.__readErrandRouteInterval(start).causes, [])
})
