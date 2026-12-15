import assert from 'node:assert/strict'
import test from 'node:test'
import { recordStandingPartyInput, replayCommittedRoute } from './committed-route.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { releaseContext, routeBrowser } from './route-browser-fixture.mjs'
import { standingInputFinding } from './standing-input-comparison.mjs'

function standingRoute(engine, { misses = 1, loseControl = false } = {}) {
  const { host, target, evaluate, point } = routeBrowser()
  const gait = { walking: false, stepFrame: 2 }
  host.__tpgs = { walkingFrame: gait }
  host.__readNativePartyGait = () => gait
  const calls = [],
    consumed = [],
    actions = []
  let pressed
  const route = fixedRoutePlan(engine, {
    id: 'return',
    scene: 's003',
    start: [1, 2],
    holds: [['ArrowRight', 1]],
    completion: { scene: 's003', position: [2, 2], mode: 'ready' },
  })
  const [step] = route.steps
  point(step.from)
  const dispatch = (type, key, repeat = false) => {
    const event = new Event(type, { cancelable: true })
    Object.defineProperties(event, {
      isTrusted: { value: true },
      key: { value: key },
      code: { value: key },
      repeat: { value: repeat },
    })
    if (!target.dispatchEvent(event)) return false
    consumed.push(type)
    if (type === 'keydown') {
      pressed = event
      point(step.to, { source: step.source })
    }
    return true
  }
  const page = {
    context: releaseContext(host),
    evaluate(fn, arg) {
      if (arg?.stepFrame === 2) {
        gait.stepFrame = 2
        const phases = [0, 2]
        host.cancelAnimationFrame = () => {}
        host.requestAnimationFrame = (render) => {
          const next = phases.shift()
          assert.notEqual(next, undefined)
          queueMicrotask(() => {
            calls.push(next)
            gait.stepFrame = next
            render()
          })
        }
      }
      return evaluate(fn, arg)
    },
    keyboard: {
      async down(key) {
        if (loseControl) point(step.from, { ready: false })
        if (misses-- > 0) {
          gait.stepFrame = 0
          assert.equal(dispatch('keydown', key), false)
          gait.stepFrame = 2
          assert.equal(dispatch('keydown', key, true), false)
        } else dispatch('keydown', key)
      },
      async up(key) {
        dispatch('keyup', key)
      },
    },
  }
  const run = () =>
    recordStandingPartyInput(page, engine, 2, step.key, (beforeFirstInput) =>
      replayCommittedRoute({ page, route, beforeFirstInput, onInput: (a) => actions.push(a) }),
    )
  return { run, calls, consumed, actions, standing: () => host.__routeStandingInput(pressed) }
}

test('a missed phase isolates both physical key edges and only the admitted pair moves the party', async () => {
  for (const engine of ['game', 'reforge']) {
    const { run, calls, consumed, actions, standing } = standingRoute(engine)
    const observed = await run()
    assert.deepEqual(calls, [0, 2, 0, 2])
    assert.deepEqual(consumed, ['keydown', 'keyup'])
    assert.deepEqual(
      actions.map((a) => a.kind),
      ['down', 'up'],
    )
    assertInputLedger(actions, { requireReceipts: true })
    assert.equal(observed.rejected[0].input.stepFrame, 0)
    assertInputLedger(observed.rejected[0].actions, { requireReceipts: true })
    assert.equal(observed.input.stepFrame, 2)
    const leg = {
      phase: 'return',
      startOrder: 7,
      replay: { steps: [{ order: 10, key: 'ArrowRight' }] },
    }
    const native = {
      order: 9,
      key: 'ArrowRight',
      type: 'keydown',
      repeat: false,
      atMs: observed.input.atMs,
      standingGait: standing(),
    }
    assert.equal(standingInputFinding(leg, [native], observed, 2), null)
    const previousConfirm = { ...native, order: 8, key: 'Enter', standingGait: null }
    assert.equal(standingInputFinding(leg, [previousConfirm, native], observed, 2), null)
    const release = { ...previousConfirm, type: 'keyup', key: 'ArrowRight' }
    assert.equal(
      standingInputFinding(leg, [release, native], observed, 2)?.issue,
      'unproved-standing-phase-at-route-keydown',
    )
    assert.equal(
      standingInputFinding(
        leg,
        [{ ...release, atMs: observed.rejected[0].ready.atMs - 1 }, native],
        observed,
        2,
      ),
      null,
    )
    assert.equal(
      standingInputFinding(leg, [{ ...previousConfirm, key: 'ArrowLeft' }, native], observed, 2)
        ?.issue,
      'unproved-standing-phase-at-route-keydown',
    )
    for (const input of [
      { ...native, order: 11 },
      { ...native, standingGait: null },
      { ...native, standingGait: { ...native.standingGait, stepFrame: 0 } },
      { ...native, atMs: observed.input.atMs - 1 },
    ])
      assert.equal(
        standingInputFinding(leg, [input], observed, 2)?.issue,
        'unproved-standing-phase-at-route-keydown',
      )
    for (const mutate of [
      (copy) => {
        delete copy.rejected
      },
      (copy) => {
        copy.rejected[0].actions.pop()
      },
      (copy) => {
        copy.rejected[0].actions[1].execution.status = 'failed'
      },
      (copy) => {
        copy.rejected[0].up.atMs = copy.input.atMs + 1
      },
    ]) {
      const forged = structuredClone(observed)
      mutate(forged)
      assert.equal(
        standingInputFinding(leg, [native], forged, 2)?.issue,
        'unproved-standing-phase-at-route-keydown',
      )
    }
  }
})

test('losing control fails immediately and repeated misses have a bounded budget', async () => {
  for (const [settings, count, error] of [
    [{ loseControl: true }, 1, /lost the actual route start/],
    [{ misses: 3 }, 3, /missed three native windows/],
  ]) {
    const { run, calls, consumed, actions } = standingRoute('reforge', settings)
    await assert.rejects(run, error)
    assert.equal(calls.length, 2 * count)
    assert.deepEqual(consumed, [])
    assert.deepEqual(actions, [])
  }
})
