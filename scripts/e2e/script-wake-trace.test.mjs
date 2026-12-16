import assert from 'node:assert/strict'
import test from 'node:test'
import { pageLifecycleRuntime } from './opening-runtime-fixture.mjs'
import { checkPersistentEffects } from './persistent-effect-model.mjs'
import { verifyOpeningWaitReceipt } from './script-wait-receipt.mjs'
import { completedWorldDraw } from './world-draw-test-fixture.mjs'

test('automatic wait receipts preserve remaining time across a real take/release, rejecting lost time and missing ownership', () => {
  const self = { scene: 's003', entity: 'e62' }
  const occurrence = {
    id: 7,
    self,
    timing: 'auto',
    command: { kind: 'leaf', command: { kind: 'wait', ms: 1300 } },
  }
  const start = {
    phase: 'wait-start',
    engine: 'reforge',
    order: 1,
    runId: 1,
    waitId: 3,
    ms: 1300,
    now: 100,
    deadline: 1400,
    clock: { frameId: 1, now: 100 },
    occurrence,
  }
  const authority = (kind, order) => ({
    phase: 'command',
    order,
    runId: 2,
    occurrence: { command: { kind: 'leaf', command: { kind, target: self } } },
  })
  const events = [
    start,
    authority('takeEntity', 3),
    {
      phase: 'wait-pause',
      order: 4,
      runId: 1,
      waitId: 3,
      occurrence,
      now: 400,
      remainingMs: 1000,
      clock: { frameId: 2, now: 400 },
    },
    { phase: 'clock', order: 5, now: 2400, frozen: false, clock: { frameId: 3, now: 2400 } },
    authority('releaseEntity', 6),
    {
      phase: 'wait-resume',
      order: 7,
      runId: 1,
      waitId: 3,
      occurrence,
      now: 2400,
      deadline: 3400,
      clock: { frameId: 3, now: 2400 },
    },
    { phase: 'clock', order: 8, now: 3300, frozen: false, clock: { frameId: 4, now: 3300 } },
    { phase: 'clock', order: 9, now: 3400, frozen: false, clock: { frameId: 5, now: 3400 } },
    {
      phase: 'wait-end',
      order: 10,
      runId: 1,
      waitId: 3,
      reason: 'deadline',
      now: 3400,
      clock: { frameId: 5, now: 3400 },
    },
    { phase: 'command', order: 11, runId: 1 },
  ]
  const draws = [{ order: 2 }, { order: 12 }]
  verifyOpeningWaitReceipt(start, events, draws)
  for (const [reason, corrupt] of [
    [
      /pause lost remaining time/,
      (e) => {
        e[2].remainingMs = 1300
      },
    ],
    [
      /resume restarted\/consumed/,
      (e) => {
        e[5].deadline = 2400
      },
    ],
    [
      /paused wait owner changed/,
      (e) => {
        e[2].runId = 9
      },
    ],
    [
      /resume lacks entity release/,
      (e) => {
        e[4].occurrence.command.command.kind = 'takeEntity'
      },
    ],
    [
      /resume lacks pause/,
      (e) => {
        e.splice(2, 1)
      },
    ],
    [
      /first eligible frame/,
      (e) => {
        e[8].clock.frameId = 4
      },
    ],
  ]) {
    const copy = structuredClone(events)
    corrupt(copy)
    assert.throws(() => verifyOpeningWaitReceipt(copy[0], copy, draws), reason)
  }
})

test('a settled real timer gates on an authored take and resumes before the first release draw', async (t) => {
  const { server, host } = await pageLifecycleRuntime(t)
  const load = (name) => server.ssrLoadModule(`/packages/reforge/src/${name}.ts`)
  const { ScriptRunnerCore } = await load('script-runner-core')
  const { BaseProjectScriptRuntimeHost } = await load('script-project-core')
  const { compileBaseScriptFlow } = await load('script-compiler-core')
  const { ScriptWakeGate } = await load('script-wake-gate')
  const { MotionRuntimeCoordinator } = await load('motion-runtime-coordinator')
  const { RuntimeFrameSession } = await load('runtime-frame-session')
  const { ScriptWorkQueue } = await load('script-work-queue')
  const { emptyWorldScriptState } = await server.ssrLoadModule(
    '/packages/content/src/author-script-core.ts',
  )
  const target = { scene: 's001', entity: 'zone' },
    world = { script: emptyWorldScriptState() },
    gate = new ScriptWakeGate(),
    motion = new MotionRuntimeCoordinator(),
    frames = new RuntimeFrameSession(100),
    queue = new ScriptWorkQueue(),
    auto = new AbortController(),
    foreground = new AbortController()
  world.script.entityState.s001 = { zone: 1 }
  const snapshot = () => {
    host.__openingCauseWorld(world)
    host.__openingMatrixPoint('observe:causal', { scene: 's001', actors: {} })
  }
  const lifecycle = () => ({
    scene: 's001',
    sceneSession: motion.currentSceneSessionId('s001'),
    authority: Object.fromEntries(motion.authority),
    epochs: Object.fromEntries(motion.authorityEpoch),
    activations: [
      {
        entity: 'zone',
        signal: auto.signal,
        epoch: 1,
        sceneSession: motion.currentSceneSessionId('s001'),
      },
    ],
    restored: [],
  })
  for (const [key, value] of Object.entries({
    __openingCauseSnapshot: snapshot,
    __openingCauseLifecycleSnapshot: lifecycle,
  })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key)
    globalThis[key] = value
    host[key] = value
    t.after(() => {
      if (old) Object.defineProperty(globalThis, key, old)
      else delete globalThis[key]
    })
  }
  host.__e2eSceneBoundary({ scene: 's001' })
  const allowed = (signal, boundary) =>
    signal !== auto.signal ||
    boundary?.kind === 'settlement' ||
    !motion.authority.has(target.entity)
  const projectHost = new BaseProjectScriptRuntimeHost(
    world.script,
    {},
    {
      currentSceneId: () => 's001',
      gameplayNow: () => frames.now,
      gateOpen: allowed,
      gate: (signal, boundary) => gate.wait(signal, () => allowed(signal, boundary)),
      executeEffect(command, _context, signal) {
        if (command.kind === 'wait') return frames.wait(command.ms, signal)
        if (command.kind === 'takeEntity') motion.setAuthority(target.entity, { kind: 'script' })
        else if (command.kind === 'releaseEntity') {
          motion.releaseAuthority(target.entity)
          gate.notify()
        } else assert.equal(command.kind, 'setEntityState')
      },
    },
  )
  const flow = (body, timing) =>
    compileBaseScriptFlow(
      {
        kind: 'stages',
        initial: 'initial',
        stages: [{ id: 'initial', body, next: { kind: 'complete' } }],
      },
      { timing, canonicalContentDigest: 'a'.repeat(64) },
    )
  const run = (body, timing, controller) => {
    const done = queue.begin(controller.signal)
    return new ScriptRunnerCore(projectHost, controller.signal)
      .runFlow(flow(body, timing), {
        ...(timing === 'auto' ? { self: target } : {}),
        cursorController: { reachSafePoint: () => 'continue' },
      })
      .finally(done)
  }
  let takeover
  const ports = {
    afterScriptWork: (action) => queue.whenIdle(action),
    activateConfirm() {},
    resumeScriptGates: () => gate.notify(),
    gameplayFrozen: () => false,
    advanceFade() {},
    settleClosedDialogue() {},
    consumePressed: () => new Set(),
    tickHostiles() {},
    advanceMoves() {},
    deriveMounts() {},
    advanceLifecycle() {
      if (frames.now === 100 && !takeover)
        takeover = run(
          [
            { kind: 'takeEntity', target },
            { kind: 'wait', ms: 100 },
            { kind: 'releaseEntity', target },
            { kind: 'wait', ms: 1 },
          ],
          'interactive',
          foreground,
        )
    },
    advanceEntityActions() {},
    clearWorldTicks() {},
    presentBattle: () => false,
    routeInput() {},
    presentWorld() {
      host.__openingMatrixPoint('render:world', {
        scene: 's001',
        actors: {},
        renderEvidence: completedWorldDraw(),
      })
    },
  }
  await frames.tick(0, ports)
  const pending = run(
    [
      { kind: 'wait', ms: 100 },
      { kind: 'setEntityState', target, state: 2 },
      { kind: 'wait', ms: 1 },
    ],
    'auto',
    auto,
  )
  await frames.tick(1, ports)
  await frames.tick(100, ports)
  assert(motion.authority.has(target.entity))
  await frames.tick(150, ports)
  await frames.tick(200, ports)
  await frames.tick(201, ports)
  await Promise.all([pending, takeover])
  const trace = host.__readOpeningMatrix(),
    events = trace.causes,
    start = events.find(
      (event) => event.phase === 'wait-start' && event.occurrence?.timing === 'auto',
    )
  assert.deepEqual(trace.errors, [])
  const receipt = verifyOpeningWaitReceipt(start, events, trace.worldRenders)
  assert.equal(receipt.end.now, 100)
  assert.equal(receipt.wakeGate.ready.clock.now, 200)
  for (const [reason, corrupt] of [
    [
      /lacks its first-frame wake gate/,
      (copy) =>
        copy.splice(
          copy.findIndex((event) => event.phase === 'gate-wait'),
          1,
        ),
    ],
    [
      /gate signal changed/,
      (copy) => {
        copy.find((event) => event.phase === 'gate-ready').signalActivityId++
      },
    ],
    [
      /lacks exact take\/release callers/,
      (copy) => {
        copy.find(
          (event) =>
            event.phase === 'command' && event.occurrence.command.command.kind === 'releaseEntity',
        ).occurrence.command.command.target.entity = 'other'
      },
    ],
    [
      /release epoch did not advance/,
      (copy) => {
        copy.find((event) => event.phase === 'authority-changed' && event.after === null)
          .epochAfter++
      },
    ],
    [
      /lost authority before release/,
      (copy) => {
        copy.find(
          (event) => event.phase === 'clock' && event.now === 150,
        ).lifecycle.authority.zone = undefined
      },
    ],
    [
      /continuation missed wake frame/,
      (copy) => {
        copy.find((event) => event.phase === 'gate-ready').clock.frameId++
      },
    ],
    [
      /released continuation missed its first available draw/,
      (copy) => {
        copy.find((event) => event.order === receipt.resumed.order).order = receipt.after.order + 1
      },
    ],
  ]) {
    const copy = structuredClone(events)
    corrupt(copy)
    assert.throws(() => verifyOpeningWaitReceipt(start, copy, trace.worldRenders), reason)
  }
})

test('a real self-hiding leaf completes before its next effect blocks at the actual wake gate', async (t) => {
  const { server, host } = await pageLifecycleRuntime(t)
  const { ScriptRunnerCore } = await server.ssrLoadModule(
    '/packages/reforge/src/script-runner-core.ts',
  )
  const { BaseProjectScriptRuntimeHost } = await server.ssrLoadModule(
    '/packages/reforge/src/script-project-core.ts',
  )
  const { compileBaseScriptFlow } = await server.ssrLoadModule(
    '/packages/reforge/src/script-compiler-core.ts',
  )
  const { ScriptWakeGate } = await server.ssrLoadModule('/packages/reforge/src/script-wake-gate.ts')
  const { emptyWorldScriptState } = await server.ssrLoadModule(
    '/packages/content/src/author-script-core.ts',
  )
  const target = { scene: 's001', entity: 'zone' },
    world = { script: emptyWorldScriptState() },
    gate = new ScriptWakeGate(),
    controller = new AbortController()
  world.script.entityState.s001 = { zone: 1 }
  const snapshot = () => {
    host.__openingCauseWorld(world)
    host.__openingMatrixPoint('observe:causal', {
      scene: 's001',
      actors: { zone: { position: [0, 0, 0], state: world.script.entityState.s001.zone } },
    })
  }
  const old = Object.getOwnPropertyDescriptor(globalThis, '__openingCauseSnapshot')
  globalThis.__openingCauseSnapshot = snapshot
  host.__openingCauseSnapshot = snapshot
  t.after(() => {
    if (old) Object.defineProperty(globalThis, '__openingCauseSnapshot', old)
    else delete globalThis.__openingCauseSnapshot
  })
  snapshot()
  let failEffect = false
  const allowed = (_signal, boundary) =>
    boundary?.kind === 'settlement' || world.script.entityState.s001.zone > 0
  const projectHost = new BaseProjectScriptRuntimeHost(
    world.script,
    {},
    {
      currentSceneId: () => 's001',
      gateOpen: allowed,
      gate: (signal, boundary) => gate.wait(signal, () => allowed(signal, boundary)),
      executeEffect(command) {
        assert.equal(
          command.kind,
          'setEntityState',
          'the hidden owner must not execute its next wait',
        )
        if (failEffect) throw new Error('host effect failed')
      },
    },
  )
  const flow = compileBaseScriptFlow(
    {
      kind: 'stages',
      initial: 'initial',
      stages: [
        {
          id: 'initial',
          body: [
            { kind: 'setEntityState', target, state: 0 },
            { kind: 'wait', ms: 100 },
          ],
          next: { kind: 'complete' },
        },
      ],
    },
    { timing: 'auto', canonicalContentDigest: 'a'.repeat(64) },
  )
  const options = { self: target, cursorController: { reachSafePoint: () => 'continue' } }
  const pending = new ScriptRunnerCore(projectHost, controller.signal).runFlow(flow, options)
  await new Promise(setImmediate)
  const trace = host.__readOpeningMatrix(),
    completed = trace.causes.filter((e) => e.phase === 'leaf-completed')
  assert.deepEqual(trace.errors, [])
  assert.equal(completed.length, 1)
  assert.equal(completed[0].world.script.entityState.s001.zone, 0)
  assert.equal(trace.causes.at(-1).phase, 'gate-wait')
  assert.equal(
    trace.causes.some((e) => e.phase === 'run-ended'),
    false,
  )
  assert.equal(
    checkPersistentEffects(trace, [target]).status,
    'proved',
    JSON.stringify(checkPersistentEffects(trace, [target])),
  )
  const missing = structuredClone(trace)
  missing.causes = missing.causes.filter((e) => e.phase !== 'leaf-completed')
  assert.equal(checkPersistentEffects(missing, [target]).status, 'unknown')
  const wrong = structuredClone(trace)
  wrong.causes.find((e) => e.phase === 'leaf-completed').world.script.entityState.s001.zone = 1
  assert.equal(checkPersistentEffects(wrong, [target]).status, 'rejected')
  controller.abort()
  await assert.rejects(pending, { name: 'AbortError' })
  world.script.entityState.s001.zone = 1
  failEffect = true
  await assert.rejects(
    new ScriptRunnerCore(projectHost, new AbortController().signal).runFlow(flow, options),
    /host effect failed/,
  )
  assert.equal(
    host.__readOpeningMatrix().causes.filter((e) => e.phase === 'leaf-completed').length,
    1,
    'a rejected host effect cannot publish a successful completion',
  )
})
