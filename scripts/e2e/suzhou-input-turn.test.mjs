import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { chapterFrameParkingScript } from './continuous-frame-parking.mjs'
import { checkpointOptions, dockPlan, requestedChapter } from './suzhou-chapter.mjs'
import { verifyRouteReleases } from './suzhou-continuous-context.mjs'
import { observeRouteRelease } from './suzhou-input-turn.mjs'

test('a route turn binds both DOM objects despite listener cost, without crediting late, missing or duplicate inputs', async () => {
  for (const option of ['suzhou', ...Object.keys(checkpointOptions)]) {
    await checkTurn(requestedChapter({ [option]: true }))
  }
})

async function checkTurn(chapter) {
  const listeners = new Map()
  let clock = 100
  const host = {
    performance: { now: () => clock },
    addEventListener: (type, listener) => listeners.set(type, listener),
    __routeWatchNativeKeyup: () => {},
    __routeWait: async () => ({ value: { ready: true } }),
  }
  runInNewContext(chapterFrameParkingScript(chapter, dockPlan(chapter)()), host)
  runInNewContext(`(${observeRouteRelease})()`, host)
  const gate = host.__chapterFrameParking
  const a = 'ArrowUp',
    b = 'ArrowLeft'
  const inputs = []
  function input(type, key) {
    const e = { type, key, code: key, isTrusted: true, repeat: false }
    listeners.get(type)(e)
    assert.equal(gate.inputReceipt({ ...e }), undefined)
    clock += 16
    inputs.push({ type, key, trusted: true, atMs: clock, frameParkInput: gate.inputReceipt(e) })
  }
  input('keydown', a)
  host.__routeWatchNativeKeyup({ key: a, steps: [{ key: b }] })
  await host.__routeWait(4)
  clock += 20
  assert.equal(gate.enter('game', clock), null)
  input('keyup', a)
  input('keydown', b)
  assert.equal(gate.enter('game', clock).raf, clock)
  host.__routeWatchNativeKeyup({ key: b })
  await host.__routeWait(5)
  clock += 100
  input('keyup', b)
  const report = structuredClone({
    keyReleases: host.__chapterInputTurn.close(),
    markers: { start: { atMs: 5 } },
    route: { inputs: inputs.map((e) => ({ key: e.key, kind: e.type.slice(3) })) },
  })
  const story = structuredClone({ inputs })
  assert.deepEqual(verifyRouteReleases(report, story), { releases: 2, deferred: 1 })
  const bad = structuredClone(story)
  bad.inputs[2].frameParkInput.route = 5
  assert.throws(() => verifyRouteReleases(report, bad), assert.AssertionError)
  assert.throws(
    () => verifyRouteReleases(report, { inputs: story.inputs.slice(0, 3) }),
    /missing DOM/,
  )
  assert.throws(
    () => verifyRouteReleases(report, { inputs: [...story.inputs, story.inputs[3]] }),
    assert.AssertionError,
  )
  report.keyReleases[0].down = report.keyReleases[0].notified + 254
  assert.throws(() => verifyRouteReleases(report, story), /delayed physical/)
}
