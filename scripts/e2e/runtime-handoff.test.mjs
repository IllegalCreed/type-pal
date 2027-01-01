import assert from 'node:assert/strict'
import test from 'node:test'
import { verifyAutomaticWaitReceipt } from './automatic-language-receipts.mjs'
import { assertReforgeRestoreInput } from './restore-input-contract.mjs'
import { assertRestoredPoseHandoff, verifyRuntimeHandoffs } from './runtime-handoff-contract.mjs'
import {
  currentSaveFixture,
  handoffSession,
  observedLoadCommit,
} from './runtime-handoff-fixture.mjs'
import { checkDeferredOwners } from './script-invocation-contract.mjs'
import { storyRuntime } from './story-runtime-test-fixture.mjs'

test('restore input matches the actual current codec defaults without losing nonempty save state', async (t) => {
  const server = await storyRuntime(t)
  const { preflightCurrentSave, normalizeCurrentSave } = await server.ssrLoadModule(
    '/src/save/current-codec.ts',
  )
  const saveFixture = await currentSaveFixture(server)
  const references = new Map([['s001', new Set(['e001'])]])
  for (const omitted of [
    [],
    ['skillUseCounts'],
    ['entityLifecycles'],
    ['skillUseCounts', 'entityLifecycles'],
  ]) {
    const raw = saveFixture.payload()
    raw.world.skillUseCounts = { hero: { heal: 3 } }
    for (const field of omitted) delete raw.world[field]
    const original = structuredClone(raw)
    const resolver = await preflightCurrentSave({ manifest: saveFixture.manifest(), payload: raw })
    const inputPayload = normalizeCurrentSave(raw, resolver, references)
    const trace = {
      causes: [],
      restoreCommits: [{ loadId: 1, order: 1, source: 'commit:restorePayload', inputPayload }],
    }
    assertReforgeRestoreInput(trace, raw)
    assert.deepEqual(raw, original)
    for (const corrupt of [
      (input) => {
        input.world.skillUseCounts = { hero: { heal: 4 } }
      },
      (input) => {
        input.world.entityLifecycles = { s001: { e001: { phase: 'removed' } } }
      },
      (input) => {
        input.world.money++
      },
      (input) => {
        delete input.world.inventory
      },
      (input) => {
        delete input.world.skillUseCounts
      },
      (input) => {
        delete input.world.entityLifecycles
      },
    ]) {
      const changed = structuredClone(trace)
      corrupt(changed.restoreCommits[0].inputPayload)
      assert.throws(() => assertReforgeRestoreInput(changed, raw), /normalized current checkpoint/)
    }
  }
})

test('a partial automatic wait must spend exactly its own committed step carry once', () => {
  const frame = {
    engine: 'reforge',
    scene: 's019',
    sceneVisit: 3,
    tick: 56,
    clock: { frameId: 91, now: 9200 },
  }
  const runner = { ...frame, runId: 13, entity: 'e327' }
  const timer = {
    ...runner,
    waitId: 5,
    occurrence: {
      id: 82,
      timing: 'auto',
      self: { scene: frame.scene, entity: runner.entity },
      command: { kind: 'leaf', command: { kind: 'wait', ms: 100 } },
    },
  }
  const causes = [
    {
      ...frame,
      order: 21,
      phase: 'cadence',
      frozen: false,
      dt: 67,
      stepMs: 100,
      before: { tick: 55, accumulator: 83 },
      after: { tick: 56, accumulator: 50 },
    },
    {
      ...runner,
      order: 22,
      phase: 'motion-slot-committed',
      worldTick: 56,
      slot: { source: 'auto', kind: 'step', activationOwnerId: 'e327' },
    },
    { ...timer, order: 25, phase: 'wait-start', ms: 50, now: 9200, deadline: 9250 },
    {
      ...timer,
      order: 26,
      phase: 'runtime-wait-consumed',
      kind: 'command',
      durationMs: 100,
      stepElapsedMs: 50,
      remainingMs: 50,
      origin: null,
      resumed: null,
    },
  ]
  assert.deepEqual(verifyRuntimeHandoffs({ causes }).consumed, [causes[3]])
  const change = (index, fields) =>
    verifyRuntimeHandoffs({
      causes: causes.map((event, i) => (i === index ? { ...event, ...fields } : event)),
    })
  assert.throws(() => change(0, { dt: 66 }), /world step carry differs/)
  assert.throws(() => change(1, { entity: 'e331' }), /lacks same-frame commit/)
  assert.throws(() => change(3, { stepElapsedMs: 51 }), /wait carry differs/)
  assert.throws(() => change(2, { ms: 100, deadline: 9300 }), /scheduled wrong remaining/)
  assert.throws(
    () => verifyRuntimeHandoffs({ causes: [...causes, { ...causes[3], order: 27 }] }),
    /lacks same-frame commit/,
  )
})

test('only the single wait in the live proximity loop can spend the current world remainder', () => {
  const actor = { scene: 's048', entity: 'e797' }
  const near = {
    kind: 'entitiesNear',
    from: actor,
    to: { scene: 's048', entity: 'e796' },
    range: 0.5,
  }
  const wait = { kind: 'leaf', command: { kind: 'wait', ms: 100 } }
  const frame = {
    engine: 'reforge',
    scene: actor.scene,
    sceneVisit: 10,
    tick: 647,
    clock: { frameId: 4115, now: 71015 },
  }
  const runner = { ...frame, runId: 366, runnerId: 367, activityId: 363 }
  const loop = {
    ...runner,
    order: 1,
    phase: 'command',
    occurrence: {
      id: 21,
      timing: 'auto',
      self: actor,
      path: ['initial', 0],
      command: { kind: 'loop', mode: 'while', cond: { kind: 'not', cond: near }, body: [wait] },
    },
  }
  const sample = {
    ...runner,
    occurrence: {
      id: 22,
      timing: 'auto',
      self: actor,
      path: ['initial', 0, 'body', 0],
      command: wait,
    },
  }
  const cadence = {
    ...frame,
    order: 2,
    phase: 'cadence',
    stepMs: 100,
    frozen: false,
    dt: 30,
    before: { tick: 646, accumulator: 87 },
    after: { tick: 647, accumulator: 17 },
  }
  const command = { ...sample, order: 3, phase: 'command' }
  const timer = {
    ...sample,
    order: 4,
    phase: 'wait-start',
    waitId: 3,
    ms: 83,
    now: 71015,
    deadline: 71098,
  }
  const end = {
    ...sample,
    order: 5,
    phase: 'runtime-wait-consumed',
    waitId: 3,
    kind: 'command',
    entity: actor.entity,
    durationMs: 100,
    stepElapsedMs: 17,
    remainingMs: 83,
    origin: null,
    resumed: null,
  }
  const check = (events) => verifyRuntimeHandoffs({ causes: events }).consumed
  const run = [loop, cadence, command, timer, end]
  assert.deepEqual(check(run), [end])
  // The movement clock can pause during interaction while a script still
  // polls its last position. This preserves 17 ms without advancing a step.
  const paused = { ...cadence, frozen: true, before: cadence.after }
  assert.deepEqual(check([loop, paused, command, timer, end]), [end])
  const change = (i, fields) => check(run.map((e, j) => (i === j ? { ...e, ...fields } : e)))
  const wrongLoop = (fields) =>
    change(0, {
      occurrence: { ...loop.occurrence, command: { ...loop.occurrence.command, ...fields } },
    })
  assert.throws(() => wrongLoop({ body: [wait, wait] }), /lacks same-frame commit/)
  assert.throws(
    () => wrongLoop({ cond: { kind: 'chance', percent: 50 } }),
    /lacks same-frame commit/,
  )
  assert.throws(() => change(0, { runId: 365 }), /lacks same-frame commit/)
  assert.throws(() => change(1, { dt: 31 }), /poll cadence differs/)
  assert.throws(() => change(2, { sceneVisit: 11 }), /poll lacks/)
  assert.throws(() => change(3, { clock: { ...frame.clock, frameId: 4116 } }), /poll lacks/)
  assert.throws(() => change(4, { stepElapsedMs: 16 }), /poll carry differs/)
  assert.throws(
    () => change(4, { occurrence: { ...sample.occurrence, path: ['initial', 1] } }),
    /poll path/,
  )
  assert.throws(() => check([...run, { ...end, order: 6 }]), /poll lacks/)
})

test('an automatic pose can spend only the preceding timer overrun on the same frame', () => {
  const owner = {
    engine: 'reforge',
    scene: 's023',
    sceneVisit: 2,
    runId: 17,
    activityId: 12,
    runnerId: 21,
    entity: 'e460',
  }
  const wait = (id, now, durationMs, poseElapsedMs) => {
    const elapsed = poseElapsedMs ?? 0
    const timer = {
      ...owner,
      tick: id === 1 ? 1 : 3,
      clock: { frameId: id === 1 ? 1 : 14, now },
      waitId: id,
      occurrence: {
        id,
        timing: 'auto',
        self: { scene: owner.scene, entity: owner.entity },
        command: { kind: 'leaf', command: { kind: 'wait', ms: durationMs } },
      },
    }
    return [
      {
        ...timer,
        phase: 'wait-start',
        order: id * 10,
        ms: durationMs - elapsed,
        now,
        deadline: now + durationMs - elapsed,
      },
      {
        ...timer,
        phase: 'runtime-wait-consumed',
        order: id * 10 + 1,
        kind: 'command',
        durationMs,
        remainingMs: durationMs - elapsed,
        origin: null,
        resumed: null,
        ...(elapsed ? { poseElapsedMs } : {}),
      },
    ]
  }
  const first = wait(1, 1000, 200)
  const frame = { ...owner, clock: { frameId: 14, now: 1216 }, tick: 3 }
  const second = wait(2, 1216, 100, 16)
  const causes = [
    ...first,
    { ...frame, order: 15, phase: 'cadence', stepMs: 100 },
    { ...frame, order: 16, phase: 'wait-end', reason: 'deadline', waitId: 1, now: 1216 },
    {
      ...frame,
      order: 17,
      phase: 'command',
      occurrence: {
        id: 3,
        timing: 'auto',
        command: {
          kind: 'leaf',
          command: {
            kind: 'setEntityFrame',
            target: { scene: owner.scene, entity: owner.entity },
            frame: 1,
          },
        },
      },
    },
    ...second,
  ]
  const check = (index, edit) =>
    verifyRuntimeHandoffs({ causes: causes.map((e, i) => (i === index ? { ...e, ...edit } : e)) })
  assert.deepEqual(check().consumed, [first[1], second[1]])
  assert.throws(() => check(3, { reason: 'abort' }), /same-frame deadline/)
  assert.throws(
    () => check(4, { occurrence: { command: { command: { kind: 'giveMoney', delta: 7 } } } }),
    /same-frame deadline/,
  )
  assert.throws(() => check(6, { activityId: 13 }), /same-frame deadline/)
  assert.throws(() => check(6, { poseElapsedMs: 15 }), /pose carry differs/)
})

test('actual capture/project/automatic-wait callers preserve exact timer provenance across a scene cache and save load', async (t) => {
  const digest = 'a'.repeat(64)
  const {
    server,
    ScriptRunnerCore,
    compileBaseScriptFlow,
    saveFixture,
    frames,
    ports,
    errors,
    causes,
    observation,
    nextOrder,
    cursor,
    entity,
    fixed,
    projections,
    activate,
    release,
    deps,
    actual,
  } = await handoffSession(t, digest)
  await frames.tick(0, ports)
  const flow = compileBaseScriptFlow(
    {
      kind: 'stages',
      initial: 'initial',
      stages: [{ id: 'initial', body: [{ kind: 'wait', ms: 200 }], next: { kind: 'complete' } }],
    },
    { timing: 'auto', canonicalContentDigest: digest },
  )
  async function runWait(controller, atCheckpoint) {
    const entered = Promise.withResolvers()
    const done = new ScriptRunnerCore(
      {
        execute(command, context, signal) {
          assert.equal(context.timing, 'auto')
          assert.equal(command.kind, 'wait')
          const waiting = actual.executeWait(command, context, signal)
          entered.resolve()
          return waiting
        },
      },
      controller.signal,
    ).runFlow(flow, {
      self: { scene: 's003', entity: 'e62' },
      cursor: cursor.at,
      resume: cursor.resume,
      cursorController: {
        checkpointEnabled: true,
        reachSafePoint: () => 'continue',
        async waitForCheckpointGate(signal) {
          // After settlement, main enters the checkpoint gate before removing the timer.
          if (deps.automaticWaits.has(signal)) atCheckpoint?.()
        },
      },
    })
    await Promise.race([
      entered.promise,
      done.then(() => assert.fail('wait finished without entering the host')),
    ])
    return { done }
  }
  let controller = activate()
  deps.motion.advanceExplicitAnimation('e62')
  const first = (await runWait(controller)).done
  await frames.tick(100, ports)
  // Paused wall time must not consume the automatic wait. The real getter supplies its value.
  deps.automaticWaits.get(controller.signal).timer.setPaused(true)
  await frames.tick(1100, ports)
  actual.cache()
  assert.equal(actual.sceneRuntime().s003.automatic.e62.wait.remainingMs, 100)
  controller.abort()
  await assert.rejects(first, { name: 'AbortError' })
  assert.equal(deps.automaticWaits.size, 0, 'aborted wait must release its timer entry')
  release(controller)
  fixed.set('e62', 2)
  deps.motion.clearExplicitAnimation('e62')
  entity.facing = 'up'
  observation.sceneVisit++
  actual.applyWorldToScene()
  assert.deepEqual(projections, [
    ['before:scene-projection', 'up', 2],
    ['commit:scene-ready', 'down', 1],
  ])
  assert.equal(entity.facing, 'down')
  assert.equal(fixed.get('e62'), 1)
  assert.equal(deps.motion.explicitAnimation('e62'), 1)
  controller = activate()
  let raw
  const resumed = (
    await runWait(controller, () => {
      assert.equal(raw, undefined)
      actual.cache()
      raw = actual.captureCurrentSavePayload()
    })
  ).done
  assert.equal(deps.restoredWaits.size, 0)
  const secondStart = causes.filter((e) => e.phase === 'wait-start').at(-1)
  assert.equal(secondStart.ms, 100)
  await frames.tick(1200, ports)
  await resumed
  assert.equal(deps.automaticWaits.size, 0, 'completed wait must release its timer entry')
  assert(raw, 'settled wait did not pass through the checkpoint gate')
  const zero = actual.sceneRuntime().s003
  assert.equal(zero.automatic.e62.wait.remainingMs, 0)
  release(controller)
  assert.deepEqual(raw.sceneRuntime.s003, zero)
  assert.deepEqual(raw.world.script.entityPos.s003.e62, { col: 137, row: 73, height: 0 })
  assert.equal(raw.position.sceneId, 's003')
  const { preflightCurrentSave, normalizeCurrentSave } = await server.ssrLoadModule(
    '/src/save/current-codec.ts',
  )
  const resolver = await preflightCurrentSave({ manifest: saveFixture.manifest(), payload: raw })
  const payload = normalizeCurrentSave(
    raw,
    resolver,
    new Map([
      ['s001', new Set(['e001'])],
      ['s003', new Set(['e62'])],
    ]),
  )
  assert.deepEqual(payload, raw)
  assert.notEqual(payload.sceneRuntime.s003, raw.sceneRuntime.s003)
  // The actual restore copies every cached scene before switching away from the
  // bootstrap scene. A world-level input receipt cannot depend on that old scene.
  observation.scene = 's000'
  actual.load(payload)
  observation.scene = 's003'
  observation.sceneVisit++
  actual.applyWorldToScene()
  const restoreCommits = observedLoadCommit(payload, actual.captureCurrentSavePayload, nextOrder)
  controller = activate()
  const starts = causes.filter((e) => e.phase === 'wait-start').length
  await (await runWait(controller, () => actual.captureCurrentSavePayload())).done
  assert.equal(deps.automaticWaits.size, 0)
  assert.equal(causes.filter((e) => e.phase === 'wait-start').length, starts)
  release(controller)
  assert.deepEqual(errors, [])
  const proof = verifyRuntimeHandoffs({ causes, restoreCommits })
  assert.equal(proof.projections.length, 2, 'both actual scene restorations must remain available')
  // The active cache comes from an independent checkpoint reconstruction.
  // Even a valid raw load cannot stand in for this projection (or vice versa).
  const liveEntry = structuredClone(payload)
  const liveCache = (trace) => verifyRuntimeHandoffs(trace, { liveEntry })
  assert.deepEqual(liveCache({ causes, restoreCommits }).consumed, proof.consumed)
  const altered = structuredClone(restoreCommits)
  altered[0].payload.sceneRuntime.s003.entities.e62.motion.explicitAnimation++
  assert.throws(
    () => liveCache({ causes, restoreCommits: altered }),
    /live checkpoint cache changed/,
  )
  const original = structuredClone(restoreCommits)
  original[0].inputPayload.sceneRuntime.s003.entities.e62.motion.explicitAnimation++
  assert.throws(
    () => liveCache({ causes, restoreCommits: original }),
    /lacks independently recorded restore payload/,
  )
  const poseReceipts = causes.filter((event) => event.phase === 'runtime-projection-pose')
  assert.equal(poseReceipts.length, 2)
  for (const pose of poseReceipts) assertRestoredPoseHandoff(pose, proof)
  assert.throws(
    () => assertRestoredPoseHandoff(poseReceipts[0], { projections: proof.projections.slice(1) }),
    /restored pose lacks unique verified handoff/,
  )
  for (const change of [
    (p) => {
      p.sceneVisit++
    },
    (p) => {
      p.endOrder = poseReceipts[0].order
    },
    (p) => {
      p.poseReceipts[0].order++
    },
  ]) {
    const changed = structuredClone(proof)
    change(changed.projections[0])
    assert.throws(
      () => assertRestoredPoseHandoff(poseReceipts[0], changed),
      /restored pose lacks unique verified handoff/,
    )
  }
  assert.equal(checkDeferredOwners({ causes }).status, 'proved')
  const settledRead = causes.find((event) => event.phase === 'wait-remaining' && event.settled)
  assert(settledRead, 'actual post-deadline remaining getter must be exercised')
  for (const change of [
    (event) => {
      event.runId++
    },
    (event) => {
      event.settled = false
    },
    (event) => {
      event.remainingMs = 1
    },
    (event) => {
      event.phase = 'wait-end'
    },
    (event) => {
      event.phase = 'wait-pause'
    },
  ]) {
    const changed = structuredClone(causes)
    change(changed.find((event) => event.order === settledRead.order))
    assert.equal(checkDeferredOwners({ causes: changed }).status, 'rejected')
  }
  assert.equal(proof.consumed.length, 3)
  assert(proof.captures.some((capture) => capture.waits.e62?.origin?.kind === 'immediate'))
  const zeroConsumed = proof.consumed.find((receipt) => receipt.remainingMs === 0),
    zeroCommand = causes.find(
      (event) =>
        event.phase === 'command' &&
        event.runId === zeroConsumed.runId &&
        event.occurrence?.id === zeroConsumed.occurrence.id,
    )
  assert.equal(
    verifyAutomaticWaitReceipt(zeroCommand, { causes }, { waits: [], handoffs: proof }),
    zeroConsumed.order,
  )
  assert.throws(
    () =>
      verifyAutomaticWaitReceipt(
        zeroCommand,
        { causes },
        { waits: [], handoffs: { ...proof, consumed: [] } },
      ),
    /verified zero remainder/,
  )
  for (const corrupt of [
    (e) => {
      e.runId++
    },
    (e) => {
      e.sceneVisit++
    },
    (e) => {
      e.occurrence.command.command.ms++
    },
  ]) {
    const changed = structuredClone(zeroCommand)
    corrupt(changed)
    assert.throws(
      () => verifyAutomaticWaitReceipt(changed, { causes }, { waits: [], handoffs: proof }),
      /verified zero remainder/,
    )
  }
  for (const phase of ['runtime-wait-consumed', 'leaf-completed']) {
    const changed = causes.map((event) =>
      event.phase === phase &&
      event.runId === zeroCommand.runId &&
      event.occurrence?.id === zeroCommand.occurrence.id
        ? { ...event, runnerId: event.runnerId + 1 }
        : event,
    )
    assert.throws(
      () =>
        verifyAutomaticWaitReceipt(
          zeroCommand,
          { causes: changed },
          { waits: [], handoffs: proof },
        ),
      new RegExp(`${phase} changed runnerId`),
    )
  }
  const extraDraw = {
    causes: structuredClone(causes),
    worldRenders: [{ order: zeroConsumed.order + 1 }],
  }
  for (const event of extraDraw.causes) if (event.order > zeroConsumed.order) event.order++
  assert.throws(
    () => verifyAutomaticWaitReceipt(zeroCommand, extraDraw, { waits: [], handoffs: proof }),
    /unexplained draw/,
  )
  assert(proof.consumed.every((e) => Number.isSafeInteger(e.runId)))
  assertReforgeRestoreInput({ causes, restoreCommits }, raw)
  for (const [name, corrupt, reason] of [
    [
      'missing committed input',
      (trace) => {
        delete trace.restoreCommits[0].inputPayload
      },
      /actual restore input differs from normalized current checkpoint/,
    ],
    [
      'foreign load identity',
      (trace) => {
        trace.restoreCommits[0].loadId++
      },
      /runtime loaded from another input identity/,
    ],
    [
      'wrong animation in input',
      (trace) => {
        trace.restoreCommits[0].inputPayload.sceneRuntime.s003.entities.e62.motion
          .explicitAnimation++
      },
      /actual restore input differs from normalized current checkpoint/,
    ],
    [
      'no load for saved scene',
      (trace) => {
        trace.causes = trace.causes.filter((event) => event.phase !== 'runtime-loaded')
      },
      /restore runtime scene census differs/,
    ],
  ]) {
    await t.test(name, () => {
      const changed = structuredClone({ causes, restoreCommits })
      corrupt(changed)
      assert.throws(() => assertReforgeRestoreInput(changed, raw), reason)
    })
  }
  for (const [name, corrupt, reason] of [
    [
      'wait restored in a different scene',
      (events) => {
        events.find((e) => e.phase === 'runtime-wait-restored').scene = 's004'
      },
      /restored wait uses another scene/,
    ],
    [
      'wait restored in a different visit',
      (events) => {
        events.find((e) => e.phase === 'runtime-wait-restored').sceneVisit++
      },
      /restored wait uses another visit/,
    ],
    [
      'immediate remainder consumed by a later visit',
      (events) => {
        events.find((e) => e.phase === 'runtime-wait-consumed' && e.immediateId).sceneVisit++
      },
      /runtime wait consumed in another visit/,
    ],
    [
      'missing capture identity propagated into the cache',
      (events) => {
        const id = events.find((e) => e.phase === 'runtime-captured').snapshotId
        for (const event of events) {
          if (event.snapshotId === id) delete event.snapshotId
          if (event.origin?.snapshotId === id) delete event.origin.snapshotId
        }
      },
      /runtime capture lacks snapshot identity/,
    ],
    [
      'foreign wait read retains the right time',
      (events) => {
        events.find((e) => e.phase === 'wait-remaining' && e.settled).runId++
      },
      /runtime remaining read belongs to another invocation/,
    ],
    [
      'a timer was registered by another instruction in the same flow',
      (events) => {
        events.find((e) => e.phase === 'wait-start').occurrence.id++
      },
      /runtime timer belongs to another instruction/,
    ],
    [
      'missing applied motion',
      (events) => {
        delete events.find((e) => e.phase === 'runtime-projection-pose').actualMotion
      },
      /runtime motion restore did not apply its input/,
    ],
    [
      'changed applied animation',
      (events) => {
        events.find((e) => e.phase === 'runtime-projection-pose').actualMotion.explicitAnimation++
      },
      /runtime motion restore did not apply its input/,
    ],
    [
      'changed stored remainder',
      (events) => {
        events.find((e) => e.phase === 'runtime-stored').saved.automatic.e62.wait.remainingMs++
      },
      /stored runtime snapshot changed/,
    ],
    [
      'wrong cursor frame',
      (events) => {
        events.find((e) => e.phase === 'runtime-projection-start').cursors.e62.auto.cursor.resume
          .frames[0].index++
      },
      /restored wait owner cursor mismatched/,
    ],
    [
      'stale snapshot',
      (events) => {
        events.find((e) => e.phase === 'runtime-projection-start').snapshotId++
      },
      /runtime projected stale snapshot/,
    ],
    [
      'reuse restored wait',
      (events) => {
        const i = events.findIndex((e) => e.phase === 'runtime-wait-consumed' && e.origin)
        events.splice(i + 1, 0, structuredClone(events[i]))
      },
      /runtime wait missing or consumed twice/,
    ],
    [
      'altered duration at unchanged deadline',
      (events) => {
        events.filter((e) => e.phase === 'wait-start')[1].ms = 200
      },
      /runtime timer deadline differs/,
    ],
    [
      'discarded paused time',
      (events) => {
        events.find((e) => e.phase === 'wait-remaining' && e.pausedRemaining !== null).remainingMs =
          0
      },
      /runtime remaining read is not exact/,
    ],
    [
      'registered timer for immediate wait',
      (events) => {
        events.find((e) => e.phase === 'runtime-wait-consumed' && e.immediateId).waitId = 999
      },
      /zero runtime remainder must not start a timer/,
    ],
    [
      'wrong fixed frame',
      (events) => {
        events.find((e) => e.phase === 'runtime-projection-pose').fixedFrame = 2
      },
      /runtime fixed frame not restored/,
    ],
    [
      'absent pose receipts',
      (events) => {
        for (let i = events.length - 1; i >= 0; i--)
          if (events[i].phase === 'runtime-projection-pose') events.splice(i, 1)
      },
      /runtime projection lost entity effects/,
    ],
    [
      'missing save assembly',
      (events) => {
        events.splice(
          events.findIndex((e) => e.phase === 'runtime-save-assembled'),
          1,
        )
      },
      /runtime payload lacks save assembly/,
    ],
    [
      'changed assembled frame',
      (events) => {
        events.find(
          (e) => e.phase === 'runtime-save-assembled',
        ).scenes.s003.entities.e62.fixedFrame = 999
      },
      /runtime save assembly differs from stored snapshots/,
    ],
    [
      'reused timer',
      (events) => {
        const i = events.findIndex((e) => e.phase === 'runtime-wait-consumed')
        events.splice(i + 1, 0, structuredClone(events[i]))
      },
      /runtime timer consumed twice/,
    ],
    [
      'captured wrong position',
      (events) => {
        events.find((e) => e.phase === 'runtime-captured').positions.e62.col = 999
      },
      /runtime captured position differs from live entity/,
    ],
    [
      'different timer runner',
      (events) => {
        events.find((e) => e.phase === 'runtime-wait-consumed').runId++
      },
      /runtime timer belongs to another invocation/,
    ],
    [
      'loading mismatched scene despite matching copy',
      (events) => {
        const loaded = events.find((e) => e.phase === 'runtime-loaded')
        loaded.saved.entities.e62.fixedFrame = 999
        loaded.input.entities.e62.fixedFrame = 999
      },
      /loaded runtime snapshot lacks independently recorded restore payload/,
    ],
  ]) {
    await t.test(name, () => {
      const changed = structuredClone(causes)
      corrupt(changed)
      assert.throws(() => verifyRuntimeHandoffs({ causes: changed, restoreCommits }), reason)
    })
  }
  assert.throws(() => verifyRuntimeHandoffs({ causes }), /independently recorded restore/)
})
