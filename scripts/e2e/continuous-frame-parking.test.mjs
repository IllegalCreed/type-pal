import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { mock, test } from 'node:test'
import {
  chapterFrameParkingPlugin,
  installChapterFrameParking,
} from './continuous-frame-parking.mjs'

const require = createRequire(resolve('packages/reforge/package.json'))
const { createServer } = await import(require.resolve('vite'))
const finish005 = { fragment: '005', scene: 's004', renderId: 103, order: 206 }

function clocks(t) {
  const callbacks = new Map(),
    listeners = new Map()
  const globals = new Map()
  let rafId = 0,
    wall = 0
  const set = (name, value) => {
    globals.set(name, Object.getOwnPropertyDescriptor(globalThis, name))
    Object.defineProperty(globalThis, name, { value, writable: true, configurable: true })
  }
  const time = mock.method(performance, 'now', () => wall)
  set('requestAnimationFrame', (callback) => {
    callbacks.set(++rafId, callback)
    return rafId
  })
  set('cancelAnimationFrame', (id) => callbacks.delete(id))
  set('addEventListener', (name, callback) => listeners.set(name, callback))
  set('__chapterFrameParking', undefined)
  set('__openingCauseFrame', undefined)
  t.after(() => {
    time.mock.restore()
    for (const [name, descriptor] of globals)
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else delete globalThis[name]
  })
  installChapterFrameParking()
  return {
    gate: globalThis.__chapterFrameParking,
    at(at) {
      wall = at
    },
    input(type, code) {
      const event = { type, code, key: code, repeat: false, isTrusted: true }
      listeners.get(type)(event)
      return event
    },
    raf(at) {
      wall = at
      assert.equal(callbacks.size, 1)
      const [id, fn] = callbacks.entries().next().value
      callbacks.delete(id)
      fn(wall)
    },
  }
}

async function modules(t, packageName) {
  const cacheDir = await mkdtemp(join(tmpdir(), 'type-pal-park-frame-'))
  let server
  t.after(async () => {
    try {
      await server?.close()
    } finally {
      await rm(cacheDir, { recursive: true, force: true })
    }
  })
  server = await createServer({
    configFile: false,
    cacheDir,
    optimizeDeps: { noDiscovery: true, include: [] },
    root: resolve('packages', packageName),
    plugins: [chapterFrameParkingPlugin()],
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    appType: 'custom',
  })
  return (name) => server.ssrLoadModule(name)
}

test('instrumented real Game RAF keeps the pending partial tick through an actual wall-time parking epoch', async (t) => {
  const load = await modules(t, 'game')
  const [{ startRafLoop }, { prepareEmptyLoopContext, heldSnapshot }] = await Promise.all([
    load('/src/shell/main-loop.ts'),
    load('/src/shell/__tests__/loop-context.ts'),
  ])
  const c = clocks(t),
    calls = []
  const ctx = prepareEmptyLoopContext()
  ctx.gs.wNumScene = 5
  let pressed = []
  ctx.input.nextSnapshot = (frame) => {
    calls.push([frame, ...pressed])
    return heldSnapshot(pressed, frame)
  }
  const stop = startRafLoop(ctx)
  try {
    c.raf(20)
    c.raf(75)
    assert.deepEqual(calls, [])
    c.at(79)
    const park = c.gate.park(finish005)
    assert.equal(park.native.accumulator, 75)
    c.raf(700)
    c.raf(1400)
    assert.equal(ctx.gs.frameNum, park.native.tick)
    assert.deepEqual(calls, [])
    c.at(1460)
    c.gate.release(park.id)
    c.raf(1450) // compositor timestamp generated before the release receipt
    assert.deepEqual(calls, [])
    c.raf(1470) // native epoch updates the previous-rAF anchor only
    assert.deepEqual(calls, [])
    c.raf(1486)
    assert.deepEqual(calls, [], '75ms+16ms must not consume input yet')
    const proof = c.gate.read()
    assert.equal(proof.park.lastFrame.raf, 75)
    assert.equal(proof.epoch.raf, 1470)
    assert.equal(proof.firstOrdinary.raf, 1486)
    assert.deepEqual(proof.park.native, proof.epoch.native)
    assert.equal(proof.firstOrdinary.native.accumulator, 91)
    const code = 'ArrowRight'
    c.gate.armFirstInput(code)
    c.at(1491)
    const down = c.input('keydown', code)
    pressed = ['Right']
    c.raf(1502)
    assert.equal(calls.length, 1)
    assert.equal(calls[0][1], 'Right')
    c.at(1505)
    const up = c.input('keyup', code)
    const expected = { id: park.id, key: code, code }
    const receipt = c.gate.read()
    assert.equal(receipt.unexpectedInput, undefined)
    assert.deepEqual(receipt.firstInput, {
      key: code,
      armedAt: 1486,
      down: { ...expected, type: 'keydown', atMs: 1491 },
      up: { ...expected, type: 'keyup', atMs: 1505 },
    })
    assert.deepEqual(c.gate.inputReceipt(down), receipt.firstInput.down)
    assert.deepEqual(c.gate.inputReceipt(up), receipt.firstInput.up)
    assert.equal(c.gate.inputReceipt({ ...down }), undefined)
  } finally {
    stop()
  }
})

test('instrumented real Reforge frame session keeps wait and cadence through frozen native epoch', async (t) => {
  const load = await modules(t, 'reforge')
  const [{ RuntimeFrameSession }, { WorldMotionRuntime }] = await Promise.all([
    load('/src/runtime-frame-session.ts'),
    load('/src/world-motion-runtime.ts'),
  ])
  const c = clocks(t),
    frames = new RuntimeFrameSession(100),
    motion = new WorldMotionRuntime(100)
  const events = [],
    clocksObserved = [],
    key = new Set()
  globalThis.__openingCauseFrame = (row) => clocksObserved.push(row)
  const ports = {
    activateConfirm() {},
    resumeScriptGates() {},
    gameplayFrozen: () => false,
    advanceFade() {},
    settleClosedDialogue() {},
    consumePressed: () => new Set(key),
    tickHostiles() {},
    advanceMoves: (dt, pressed) => {
      motion.advanceCadence(dt, false)
      events.push(['moves', dt, ...pressed])
    },
    deriveMounts() {},
    advanceLifecycle() {},
    advanceEntityActions() {},
    clearWorldTicks() {},
    presentBattle: () => false,
    routeInput: (pressed, raf) => events.push(['input', raf, ...pressed]),
    presentWorld: () => events.push(['draw']),
  }
  const native = () => ({
    ...frames.__chapterTiming,
    tick: motion.worldTick,
    accumulator: motion.__chapterAccumulator,
  })
  const tick = async (raf) => {
    c.at(raf)
    const handle = c.gate.enter('reforge', raf)
    if (!handle) return
    await frames.tick(raf, ports)
    c.gate.finish(handle, native)
  }
  await tick(0)
  const timer = frames.scheduleWait(100, new AbortController().signal)
  let settled = false
  void timer.done.then(() => {
    settled = true
  })
  await tick(75)
  const park = c.gate.park(finish005)
  assert.equal(timer.remainingMs, 25)
  assert.equal(park.native.accumulator, 75)
  events.length = 0
  await tick(800)
  await tick(1400)
  assert.equal(settled, false)
  assert.equal(timer.remainingMs, 25)
  assert.deepEqual(events, [])
  c.gate.release(park.id)
  await tick(1470)
  assert.deepEqual(events, [])
  assert.deepEqual(clocksObserved, [
    {
      now: 75,
      realNow: 1470,
      frozen: true,
      stepping: false,
      requested: false,
      source: 'chapter-resume-epoch',
      holdId: park.id,
    },
  ])
  assert.equal(timer.remainingMs, 25)
  await tick(1486)
  const resumed = c.gate.read()
  assert.deepEqual(resumed.epoch.native, park.native)
  assert.equal(resumed.firstOrdinary.raf, 1486)
  assert.equal(frames.now, 91)
  assert.equal(motion.worldTick, 0)
  assert.equal(motion.__chapterAccumulator, 91)
  assert.equal(timer.remainingMs, 9)
  assert.deepEqual(events, [['moves', 16], ['input', 1486], ['draw']])
  key.add('ArrowRight')
  await tick(1502)
  await timer.done
  assert.equal(settled, true)
  assert.equal(motion.worldTick, 1)
  assert.deepEqual(events.slice(-3), [
    ['moves', 16, 'ArrowRight'],
    ['input', 1502, 'ArrowRight'],
    ['draw'],
  ])
})

test('reject an input while parked and a boundary read taken inside an uncompleted native frame', async (t) => {
  const c = clocks(t)
  c.at(10)
  const frame = c.gate.enter('game', 10)
  assert.throws(() => c.gate.park(finish005), /returned to the boundary/)
  const result = c.gate.atFrameBoundary(() => c.gate.park(finish005))
  c.gate.finish(frame, () => ({ tick: 3, accumulator: 5 }))
  const park = await result
  c.input('keydown', 'ArrowRight')
  c.input('keyup', 'ArrowRight')
  assert.throws(() => c.gate.release(park.id), /parked input/)
})
