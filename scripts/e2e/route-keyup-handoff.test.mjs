import assert from 'node:assert/strict'
import test from 'node:test'
import { replayCommittedRoute } from './committed-route.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { routeBrowser } from './route-browser-fixture.mjs'

test('native release arms the next hold without an RPC and preserves the old hold guard', async (t) => {
  for (const scenario of ['read before up', 'up before read', 'extra commit', 'lost receipt']) {
    await t.test(scenario, async (t) => {
      const { host, point, evaluate, target } = routeBrowser()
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
      const finalizations = []
      const original = host.__routeFinalize
      host.__routeFinalize = () => {
        finalizations.push(inKeyup ? 'native' : 'page')
        return original()
      }
      const readStarted = Promise.withResolvers()
      const upArrived = Promise.withResolvers()
      point(start)
      let inKeyup = false
      const keyup = (key, isTrusted) => {
        const event = new Event('keyup')
        Object.defineProperties(event, { key: { value: key }, isTrusted: { value: isTrusted } })
        inKeyup = true
        target.dispatchEvent(event)
        inKeyup = false
      }
      const waitForUp = host.__routeWaitNativeKeyup
      host.__routeWaitNativeKeyup = async () => {
        if (scenario === 'lost receipt') return Promise.reject(null)
        if (scenario === 'up before read') await upArrived.promise
        readStarted.resolve()
        return waitForUp()
      }
      const page = {
        evaluate,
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
              finalizations,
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
      }
      assertInputLedger(actions, { requireReceipts: true })
      assert.deepEqual(
        finalizations,
        scenario === 'extra commit' || scenario === 'lost receipt'
          ? ['native']
          : ['native', 'page', 'page'],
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
      const { host, point, evaluate, target } = routeBrowser()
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
