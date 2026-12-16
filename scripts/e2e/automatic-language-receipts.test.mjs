import assert from 'node:assert/strict'
import test from 'node:test'
import {
  verifyAutomaticWaitReceipt,
  verifyBoundAutomaticRuns,
} from './automatic-language-receipts.mjs'
import { checkLoopControl } from './loop-control-contract.mjs'
import { createScriptCausalObserver } from './script-causal-observer.mjs'
import { verifyStoryWaits } from './story-presentation-intent.mjs'
import { tracedStoryRuntime } from './story-runtime-test-fixture.mjs'

// Record one completed pose followed by a still-live timer. Neither the
// invocation nor the timer is reconstructed from the expected command list.
async function liveLoop(t) {
  const server = await tracedStoryRuntime(t)
  const { RuntimeFrameSession } = await server.ssrLoadModule('/src/runtime-frame-session.ts')
  const { ScriptRunnerCore } = await server.ssrLoadModule('/src/script-runner-core.ts')
  const { compileBaseScriptFlow } = await server.ssrLoadModule('/src/script-compiler-core.ts')
  const self = { scene: 's001', entity: 'e10' }
  const binding = { ...self, channel: 'auto', behavior: 'default', stage: 'initial' }
  const sceneSession = 's001:1'
  const body = [
    { kind: 'setEntityFrame', target: self, frame: 1 },
    { kind: 'wait', ms: 100 },
  ]
  const flow = {
    kind: 'stages',
    initial: binding.stage,
    stages: [
      {
        id: binding.stage,
        body: [{ kind: 'loop', mode: 'forever', body }],
        next: { kind: 'complete' },
      },
    ],
  }
  const scenes = {
    s001: { entities: [{ id: self.entity, behaviors: { auto: { default: { flow } } } }] },
  }
  const controller = new AbortController()
  const frames = new RuntimeFrameSession(100)
  const observer = createScriptCausalObserver({
    append(rows, event) {
      rows.push(structuredClone({ ...event, order: rows.length + 1 }))
    },
    context: () => ({ scene: self.scene, sceneVisit: 1, tick: 1 }),
    scenes: [self.scene],
    fail(error) {
      throw error
    },
  })
  globalThis.__openingCauseSnapshot = () =>
    globalThis.__openingCauseWorld({ script: { behaviors: { entities: {} } } })
  globalThis.__openingCauseLifecycleSnapshot = () => ({
    activations: [{ ...self, sceneSession, epoch: 1, signal: controller.signal }],
    restored: [],
  })
  const runner = new ScriptRunnerCore(
    {
      gameplayNow: () => frames.now,
      execute(command, context, signal) {
        assert.equal(context.timing, 'auto')
        if (command.kind === 'wait') return frames.wait(command.ms, signal)
        assert.equal(command.kind, 'setEntityFrame')
      },
    },
    controller.signal,
  )
  globalThis.__openingCauseBinding(runner, {
    kind: 'entity-behavior',
    ...self,
    channel: 'auto',
    behavior: 'default',
    sceneSession,
  })
  const running = runner.runFlow(
    compileBaseScriptFlow(flow, { timing: 'auto', canonicalContentDigest: 'a'.repeat(64) }),
    { self, cursorController: { reachSafePoint: () => 'continue' } },
  )
  try {
    await new Promise(setImmediate)
    const trace = { causes: structuredClone(observer.read()), worldRenders: [] }
    const proof = verifyBoundAutomaticRuns(trace, [binding], scenes)
    assert.deepEqual(proof.control.final.runs, [
      { runId: proof.starts[0].runId, commands: 3, outcome: 'proved-prefix' },
    ])
    return { trace, scenes }
  } finally {
    controller.abort()
    await assert.rejects(running, { name: 'AbortError' })
  }
}

test('an automatic loop cannot complete a different address or reuse a dispatch number', async (t) => {
  const { trace, scenes } = await liveLoop(t)
  const completion = trace.causes.find((e) => e.phase === 'leaf-completed')
  const wait = trace.causes.findLast((e) => e.phase === 'command')
  for (const [event, change] of [
    [completion, { path: wait.occurrence.path }],
    [wait, { id: completion.occurrence.id }],
    [wait, { id: 0 }],
    [wait, { timing: 'interactive' }],
  ]) {
    const altered = trace.causes.map((e) =>
      e === event ? { ...e, occurrence: { ...e.occurrence, ...change } } : e,
    )
    const verdict = checkLoopControl({ causes: altered }, scenes)
    assert.equal(verdict.status, 'rejected', JSON.stringify(change))
    assert.equal(verdict.witness.rule, 'loop-control-word')
  }
  const start = trace.causes.find((e) => e.phase === 'run-started')
  assert.equal(checkLoopControl({ causes: [...trace.causes, start] }, scenes).status, 'rejected')
  const noOwner = trace.causes.map((e) => (e === start ? { ...e, runId: null } : e))
  assert.equal(checkLoopControl({ causes: noOwner }, scenes).status, 'unknown')
})

test('an automatic wait binds the native registration, even before settlement', async (t) => {
  const { trace } = await liveLoop(t)
  const command = trace.causes.findLast((e) => e.phase === 'command')
  const start = trace.causes.find((e) => e.phase === 'wait-start')
  const waits = verifyStoryWaits(trace)
  assert.equal(verifyAutomaticWaitReceipt(command, trace, { waits }), start.order)
  for (const field of ['runnerId', 'activityId']) {
    const borrowed = {
      ...trace,
      causes: trace.causes.map((e) => (e === start ? { ...start, [field]: start[field] + 1 } : e)),
    }
    assert.throws(
      () => verifyAutomaticWaitReceipt(command, borrowed, { waits }),
      new RegExp(`wait-start changed ${field}`),
    )
  }
  for (const change of [
    { start: command.order },
    { waitId: start.waitId + 1 },
    { ms: start.ms + 1 },
  ]) {
    assert.throws(
      () => verifyAutomaticWaitReceipt(command, trace, { waits: [{ ...waits[0], ...change }] }),
      /automatic language wait lacks own receipt/,
      JSON.stringify(change),
    )
  }
})
