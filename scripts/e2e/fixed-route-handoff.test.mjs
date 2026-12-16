import assert from 'node:assert/strict'
import test from 'node:test'
import { executeFixedRouteHandoff, fixedRoutePlan } from './fixed-route-plan.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { RETURN_ROUTE, returnLegCompletion } from './return-to-inn-route.mjs'
import { partyCommit, releaseContext, routeBrowser } from './route-browser-fixture.mjs'
import { storyInputPlan } from './story-input-plans.mjs'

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
  const delayedTurn = 'a delayed village turn receipt cannot hold Right for another step'
  for (const scenario of [
    'valid handoff',
    delayedTurn,
    'return route identity',
    ...Object.keys(failures),
  ]) {
    await t.test(scenario, async (t) => {
      const consecutiveSteps = scenario === delayedTurn
      const isReturn = scenario === 'return route identity'
      const [entrance, dock] = isReturn ? returnRoute : boat
      const { host, point, evaluate, target } = routeBrowser()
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
      const held = new Set()
      let observedTurn = false
      const page = {
        context: releaseContext(host),
        evaluate: async (fn, arg) => {
          if (scenario === 'already unblocked' && arg?.fromBlockedWorld)
            publish({ ...view, ready: true }, 'render:world')
          const result = await evaluate(fn, arg)
          // Hold back the ordinary RPC result across the next input tick at
          // the one-step right turn. A real keyup must already have been sent.
          if (
            consecutiveSteps &&
            arg?.handoff?.key === 'ArrowRight' &&
            view.scene === 's004' &&
            view.position[0] === 101 &&
            view.position[1] === 38
          ) {
            observedTurn = true
            if (held.has('ArrowRight'))
              publish({ ...view, position: [102, 38, 0] }, 'commit:player.input')
          }
          return result
        },
        keyboard: {
          async down(key) {
            held.add(key)
            // A queued keydown is sent before the next receipt subscription.
            // Its world tick runs after the preceding keyup has armed the turn.
            if (consecutiveSteps) await new Promise((resolve) => setImmediate(resolve))
            if (plan === dock && stepIndex === 0 && scenario !== 'premature commit') {
              assert.equal(view.ready, false, 'the normal down key arrives in the blocked world')
              publish({ ...view, ready: true }, 'render:world')
            }
            assert.equal(plan.steps[stepIndex].key, key)
            const active = plan
            while (plan === active && plan.steps[stepIndex]?.key === key) {
              const step = plan.steps[stepIndex++]
              trace.push({
                ...partyCommit(trace.length + 1, step.source, view.position, step.to),
                scene: step.scene,
                tick: trace.length + 1,
                sceneVisit: view.sceneVisit,
              })
              publish({ ...view, position: step.to }, step.source)
            }
          },
          async up(key) {
            held.delete(key)
            const event = new Event('keyup')
            Object.defineProperties(event, { isTrusted: { value: true }, key: { value: key } })
            target.dispatchEvent(event)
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
          consecutiveSteps,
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
      assert.equal(observedTurn, consecutiveSteps)
      assert.deepEqual([...held], [])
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
