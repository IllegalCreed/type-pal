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
  const point = (source, col) =>
    host.__errandPoint(source, {
      scene: 's003',
      actors: { party: { position: [col, 4, 0], facing: 'left' } },
      control: true,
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
