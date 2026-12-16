import assert from 'node:assert/strict'
import test from 'node:test'
import { verifyMotionSlotLifetimes } from './motion-slot-contract.mjs'
import { verifyRuntimeHandoffs } from './runtime-handoff-contract.mjs'
import { handoffSession } from './runtime-handoff-fixture.mjs'
import { verifyStoryMotion } from './story-motion-contract.mjs'

test('scene re-entry resumes a committed relative step without a second displacement', async (t) => {
  const digest = 'b'.repeat(64)
  const {
    server,
    frames,
    ports,
    ScriptRunnerCore,
    compileBaseScriptFlow,
    errors,
    causes,
    observation,
    nextOrder,
    cursor,
    entity,
    activate,
    release,
    deps,
    actual,
  } = await handoffSession(t, digest)
  const { autoActivations, canonicalScript } = deps
  let stepController = activate()
  autoActivations.get('e62').epoch = 1
  globalThis.__openingCauseSnapshot = () => globalThis.__openingCauseWorld(deps.world)
  globalThis.__openingCauseLifecycleSnapshot = () => ({
    sceneSession: deps.motion.currentSceneSessionId('s003'),
    authority: Object.fromEntries(deps.motion.coordinator.authority),
    activations: [...autoActivations.values()].map((a) => ({
      entity: a.entityId,
      epoch: a.epoch,
      signal: a.controller.signal,
    })),
    restored: [],
  })
  const step = { kind: 'stepEntity', target: { scene: 's003', entity: 'e62' }, dir: 'down' }
  const stepFlow = compileBaseScriptFlow(
    {
      kind: 'stages',
      initial: 'initial',
      stages: [{ id: 'initial', body: [step], next: { kind: 'complete' } }],
    },
    { timing: 'auto', canonicalContentDigest: digest },
  )
  const submitted = Promise.withResolvers()
  const runStep = (resume) => {
    const runner = new ScriptRunnerCore(
      {
        execute(command, context, signal) {
          const completion = actual.runAutoStepThroughContinuation(
            command.target.entity,
            command.dir,
            signal,
            context.autoMotionCheckpoint,
          )
          if (!resume) submitted.resolve()
          return completion
        },
      },
      stepController.signal,
    )
    globalThis.__openingCauseBinding(runner, {
      kind: 'entity-behavior',
      scene: 's003',
      entity: 'e62',
      channel: 'auto',
      behavior: 'default',
      sceneSession: deps.motion.currentSceneSessionId('s003'),
    })
    return runner.runFlow(stepFlow, {
      self: step.target,
      cursor: cursor.at,
      ...(resume ? { resume } : {}),
      cursorController: {
        checkpointEnabled: true,
        reachSafePoint: () => 'continue',
        checkpoint(at, continuation) {
          cursor.at = at
          cursor.resume = structuredClone(continuation)
          return 'continue'
        },
      },
    })
  }
  globalThis.__openingCauseWorld(deps.world)
  const movePorts = {
    ...ports,
    advanceMoves(dt, _pressed, frozen) {
      deps.motion.advanceCadence(dt, frozen)
    },
  }
  await frames.tick(2000, movePorts)
  assert.equal(deps.motion.worldTick, 0)
  const originalStep = runStep()
  await Promise.race([
    submitted.promise,
    originalStep.then(() => assert.fail('runner ended without submitting the original step')),
  ])
  const slot = deps.motion.coordinator.autoSlots.get('e62')
  assert(slot)
  await frames.tick(2100, movePorts)
  assert.equal(deps.motion.worldTick, 1)
  const before = Object.values(entity.pos)
  entity.pos = (await server.ssrLoadModule('/src/entity-walk.ts')).stepEntityPos(
    entity.pos,
    step.dir,
  )
  assert.deepEqual(entity.pos, { col: 137, row: 73.25, height: 0 })
  canonicalScript.entityPos.s003 = { e62: structuredClone(entity.pos) }
  const displacement = {
    order: nextOrder(),
    tick: deps.motion.worldTick,
    scene: 's003',
    sceneVisit: observation.sceneVisit,
    from: before.slice(0, 2),
    to: Object.values(entity.pos).slice(0, 2),
  }
  slot.commitAttempt()
  const draws = [
    {
      order: nextOrder(),
      sceneVisit: observation.sceneVisit,
      causalFrame: causes.findLast((e) => e.phase === 'clock').clock,
    },
  ]
  assert.equal(cursor.resume.frames[0].control.phase, 'continuation')
  actual.cache()
  stepController.abort()
  await assert.rejects(originalStep, { name: 'AbortError' })
  release(stepController)
  observation.sceneVisit++
  deps.motion.coordinator.invalidateSceneSession()
  actual.applyWorldToScene()
  stepController = activate()
  autoActivations.get('e62').epoch = 2
  globalThis.__openingCauseWorld(deps.world)
  await runStep(structuredClone(cursor.resume))
  assert.equal(deps.motion.coordinator.autoSlots.size, 0)
  assert.deepEqual(Object.values(entity.pos).slice(0, 2), displacement.to)
  assert.deepEqual(errors, [])
  release(stepController)
  const resumedTrace = { causes, worldRenders: draws }
  const verifyResumed = (trace = resumedTrace, displacements = [displacement]) =>
    verifyStoryMotion(
      trace,
      verifyMotionSlotLifetimes(trace.causes),
      [step.target],
      () => displacements,
      verifyRuntimeHandoffs(trace),
    )
  assert.equal(verifyResumed().resumedOneShots.length, 1)
  for (const [name, corrupt, reason] of [
    [
      'missing original commit',
      (trace) => {
        trace.causes = trace.causes.filter((e) => e.phase !== 'motion-slot-committed')
      },
      /continuation lacks unique original committed slot/,
    ],
    [
      'wrong continuation index',
      (trace) => {
        trace.causes.find((e) => e.phase === 'run-started' && e.resume).resume.frames[0].index++
      },
      /relative step lacks installed committed continuation/,
    ],
    [
      'foreign flow digest',
      (trace) => {
        trace.causes.find((e) => e.phase === 'run-started' && e.resume).resume.digest = 'c'.repeat(
          64,
        )
      },
      /relative step lacks installed committed continuation/,
    ],
    [
      'leaf marked done',
      (trace) => {
        trace.causes.find(
          (e) => e.phase === 'run-started' && e.resume,
        ).resume.frames[0].control.phase = 'done'
      },
      /relative step lacks installed committed continuation/,
    ],
    [
      'another cached projection',
      (trace) => {
        trace.causes.find((e) => e.phase === 'runtime-projection-start').snapshotId++
      },
      /runtime projected stale snapshot/,
    ],
    [
      'wrong resuming actor',
      (trace) => {
        trace.causes.find((e) => e.phase === 'run-started' && e.resume).self.entity = 'other'
      },
      /relative step lacks installed committed continuation/,
    ],
    [
      'resume in original session',
      (trace) => {
        trace.causes.find((e) => e.phase === 'run-started' && e.resume).author.sceneSession =
          's003:1'
      },
      /continuation uses another projected scene session/,
    ],
    [
      'original commit in resumed session',
      (trace) => {
        trace.causes.find((e) => e.phase === 'run-started' && !e.resume).author.sceneSession =
          's003:2'
      },
      /continuation lacks unique original committed slot/,
    ],
    [
      'missing leaf completion',
      (trace) => {
        trace.causes = trace.causes.filter((e) => e.phase !== 'leaf-completed')
      },
      /continuation lacks actual leaf completion/,
    ],
  ]) {
    await t.test(name, () => {
      const changed = structuredClone(resumedTrace)
      corrupt(changed)
      assert.throws(() => verifyResumed(changed), reason)
    })
  }
  const resumedCommand = causes.findLast(
    (e) => e.phase === 'command' && e.occurrence?.command?.command?.kind === 'stepEntity',
  )
  assert.throws(
    () =>
      verifyResumed(resumedTrace, [
        displacement,
        {
          ...displacement,
          order: resumedCommand.order + 1,
          sceneVisit: observation.sceneVisit,
        },
      ]),
    /repeated relative displacement/,
  )
})
