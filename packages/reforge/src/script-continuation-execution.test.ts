import type {
  AutoCommandControl,
  AutoScriptContinuation,
  BaseAuthorCommand,
  FlowCursor,
  RuntimeScriptLibrary,
} from '@type-pal/content'
import { expect, test } from 'vitest'
import { deferred } from './__tests__/deferred.js'
import {
  compileProbeFlow,
  scriptProbeDigest,
  scriptRunnerHost,
} from './__tests__/script-runner-probe.js'
import {
  digest,
  hostOptions,
  sceneFixture,
  worldFixture,
} from './__tests__/script-world-fixture.js'
import { expectDefined } from './defined.js'
import { ScriptProjectRuntime } from './runtime-script-project.js'
import { buildCurrentSavePayload } from './save/ops.js'
import {
  type AutomaticCommandCheckpoint,
  type AutomaticMotionCheckpoint,
  type FlowCursorController,
  ScriptRunnerCore,
} from './script-runner-core.js'

const owner = { scene: 'village', entity: 'keeper' }
const startCursor = { kind: 'stage', stage: 'one' } satisfies FlowCursor

function compileAutomatic(body: BaseAuthorCommand[]) {
  return compileProbeFlow({ kind: 'stages', initial: 'one', stages: [{ id: 'one', body }] }, 'auto')
}

function checkpointProbe(readyDecisions: ('wait' | 'stop')[] = []) {
  const checkpoints: {
    cursor: FlowCursor
    frames: AutoScriptContinuation['frames']
    ready: boolean
  }[] = []
  const readiness: boolean[] = []
  const cursors: FlowCursor[] = []
  let gateTurns = 0
  const controller: FlowCursorController = {
    checkpointEnabled: true,
    checkpoint: (cursor, resume, ready) => {
      checkpoints.push({ cursor, frames: resume.frames, ready })
      return 'continue'
    },
    setCheckpointReady: (ready) => {
      readiness.push(ready)
      return readyDecisions.shift() ?? 'continue'
    },
    waitForCheckpointGate: async () => {
      gateTurns++
    },
    reachSafePoint: (cursor) => {
      cursors.push(structuredClone(cursor))
      return 'continue'
    },
  }
  return { controller, checkpoints, readiness, cursors, gateTurns: () => gateTurns }
}

function giveMoney(delta: number) {
  return { kind: 'giveMoney', delta } satisfies BaseAuthorCommand
}

test('a failed confirmation publishes neither choice and releases the save barrier', async () => {
  const world = worldFixture()
  const scene = sceneFixture('village')
  const asked = deferred()
  const answer = deferred<boolean>()
  const failure = new Error('failed to draw the confirmation')
  const runtime = new ScriptProjectRuntime(
    { sharedScripts: {} },
    world,
    digest,
    hostOptions(scene, {
      confirm: () => {
        asked.resolve()
        return answer.promise
      },
    }),
  )

  const running = runtime.runCommands(
    [
      { kind: 'setVar', var: 'progress', value: 1 },
      {
        kind: 'confirm',
        onYes: [{ kind: 'setVar', var: 'choice', value: 1 }],
        onNo: [{ kind: 'setVar', var: 'choice', value: 2 }],
      },
      { kind: 'setVar', var: 'progress', value: 2 },
    ],
    { signal: new AbortController().signal },
  )
  const outcome = running.then(
    () => null,
    (error: unknown) => error,
  )
  await expect(
    Promise.race([asked.promise.then(() => 'asked'), outcome.then(() => 'finished')]),
  ).resolves.toBe('asked')
  try {
    expect(expectDefined(world.script).vars).toStrictEqual({ progress: 1 })
  } finally {
    answer.reject(failure)
  }
  expect(await outcome).toBe(failure)

  await expect(
    runtime.withSaveBarrier(() => structuredClone(expectDefined(world.script).vars), 1_000),
  ).resolves.toStrictEqual({ progress: 1 })
})

test.each([
  {
    name: 'confirmed choice',
    command: { kind: 'confirm', onYes: [giveMoney(5)], onNo: [giveMoney(9)] },
    control: { kind: 'confirm', arm: 'onYes' },
    expected: 5,
  },
  {
    name: 'lost battle',
    command: {
      kind: 'startBattle',
      enemyTeamId: 'team-1',
      onLose: [giveMoney(6)],
      onFlee: [giveMoney(7)],
    },
    control: { kind: 'startBattle', arm: 'onLose' },
    expected: 6,
  },
  {
    name: 'failed teleport',
    command: { kind: 'teleportOut', onFail: [giveMoney(8)] },
    control: { kind: 'teleportOut', failed: true },
    expected: 8,
  },
] satisfies {
  name: string
  command: BaseAuthorCommand
  control: AutoCommandControl
  expected: number
}[])('restores the $name and executes only its selected arm', async ({
  command,
  control,
  expected,
}) => {
  const host = scriptRunnerHost()
  const { controller, cursors } = checkpointProbe()
  const rewards: number[] = []
  const repeatedInteraction = async (): Promise<never> => {
    throw new Error('A restored interaction must not start again')
  }
  host.confirm = repeatedInteraction
  host.startBattle = repeatedInteraction
  host.teleportOut = repeatedInteraction
  host.execute = (leaf, context) => {
    if (leaf.kind !== 'giveMoney') throw new Error('Expected a reward command')
    expect(context.timing).toBe('auto')
    rewards.push(leaf.delta)
  }

  await new ScriptRunnerCore(host, new AbortController().signal).runFlow(
    compileAutomatic([command, giveMoney(1)]),
    {
      cursor: startCursor,
      resume: { digest: scriptProbeDigest, frames: [{ index: 0, control }] },
      cursorController: controller,
    },
  )
  expect(rewards).toEqual([expected, 1])
  expect(cursors).toEqual([startCursor])
})

const step = { kind: 'stepEntity', target: owner, dir: 'down' } satisfies BaseAuthorCommand

test('a finished leaf cannot publish a late motion checkpoint', async () => {
  const host = scriptRunnerHost()
  const { controller, checkpoints, readiness, cursors } = checkpointProbe()
  let motion: AutomaticMotionCheckpoint | undefined
  const lateAttempts: string[] = []
  function replayLateCommit(when: string) {
    const before = checkpoints.length
    const retained = expectDefined(motion)
    retained.ready()
    retained.settle('done')
    expect(checkpoints).toHaveLength(before)
    expect(retained.phase).toBeUndefined()
    lateAttempts.push(when)
  }
  host.execute = (command, context) => {
    if (command.kind === 'giveMoney') return replayLateCommit('next command')
    motion = expectDefined(context.autoMotionCheckpoint)
    expect(motion.phase).toBeUndefined()
    motion.settle('continuation')
    expect(motion.phase).toBe('continuation')
  }
  host.gate = (_signal, boundary) => {
    if (boundary?.committed) replayLateCommit('after frame removal')
  }

  await new ScriptRunnerCore(host, new AbortController().signal).runFlow(
    compileAutomatic([step, giveMoney(1)]),
    {
      cursorController: controller,
    },
  )
  expect(lateAttempts).toEqual(['next command', 'after frame removal'])
  expect(readiness).toEqual([])
  expect(checkpoints).toContainEqual({
    cursor: startCursor,
    ready: true,
    frames: [{ index: 0, control: { kind: 'leaf', command: 'stepEntity', phase: 'continuation' } }],
  })
  expect(cursors).toEqual([startCursor])
})

test.each([
  'stopped lease',
  'storage error',
] as const)('dispatches the %s at the live checkpoint inside the motion commit', async (failureKind) => {
  const host = scriptRunnerHost()
  const { controller } = checkpointProbe()
  const trace: string[] = []
  const failure = new Error('controller storage failed')
  controller.checkpoint = (_cursor, resume, ready) => {
    const control = resume.frames[0]?.control
    if (!ready || control?.kind !== 'leaf' || control.phase !== 'continuation') return 'continue'
    trace.push('publish')
    if (failureKind === 'storage error') throw failure
    return 'stop'
  }
  host.execute = (_command, context) => {
    trace.push('commit')
    expectDefined(context.autoMotionCheckpoint).settle('continuation')
    trace.push('continue commit')
  }
  const running = new ScriptRunnerCore(host, new AbortController().signal).runFlow(
    compileAutomatic([step]),
    { cursorController: controller },
  )

  if (failureKind === 'storage error') {
    await expect(running).rejects.toBe(failure)
    expect(trace).toEqual(['commit', 'publish'])
  } else {
    await running
    expect(trace).toEqual(['commit', 'publish', 'continue commit'])
  }
})

async function settleWithCheckpointDecision(decisions: ('wait' | 'stop')[]) {
  const host = scriptRunnerHost()
  const probe = checkpointProbe(decisions)
  let checkpoint: AutomaticCommandCheckpoint | undefined
  host.execute = (_command, context) => {
    checkpoint = expectDefined(context.autoCommandCheckpoint)
  }
  host.gate = async (_signal, boundary) => {
    if (boundary?.committed) await expectDefined(checkpoint).beginMutation()
  }
  await new ScriptRunnerCore(host, new AbortController().signal).runFlow(compileAutomatic([step]), {
    cursorController: probe.controller,
  })
  return probe
}

test('empty-frame settlement retries mutation after the checkpoint gate releases it', async () => {
  const open = await settleWithCheckpointDecision([])
  const waited = await settleWithCheckpointDecision(['wait'])
  expect(open.readiness).toEqual([false])
  expect(waited.readiness).toEqual([false, false])
  expect(waited.gateTurns()).toBe(open.gateTurns() + 1)
  expect(waited.cursors).toEqual([startCursor])
})

test('an empty-frame stop prevents cursor publication', async () => {
  const stopped = await settleWithCheckpointDecision(['stop'])
  expect(stopped.readiness).toEqual([false])
  expect(stopped.cursors).toEqual([])
})

// The root command list itself owns the first active frame.
function nestedBranch(frames: number) {
  const host = scriptRunnerHost()
  host.evalCondition = () => true
  let body: BaseAuthorCommand[] = [giveMoney(1)]
  for (let depth = 1; depth < frames; depth++) {
    body = [{ kind: 'branch', cond: { kind: 'flag', flag: 'deep', is: true }, then: body }]
  }
  const { controller, cursors } = checkpointProbe()
  const run = new ScriptRunnerCore(host, new AbortController().signal).runFlow(
    compileAutomatic(body),
    {
      cursorController: controller,
    },
  )
  return { run, cursors, rewards: () => host.calls.filter((call) => call.startsWith('execute:')) }
}

test('the 256th active frame can execute its reward and finish the stage', async () => {
  const { run, cursors, rewards } = nestedBranch(256)
  await run
  expect(rewards()).toEqual(['execute:giveMoney:-:-'])
  expect(cursors).toEqual([startCursor])
})

test('the 257th active frame fails before execution or settlement', async () => {
  const { run, cursors, rewards } = nestedBranch(257)
  await expect(run).rejects.toThrow('ScriptRunnerCore: 执行帧深度超过256')
  expect(rewards()).toEqual([])
  expect(cursors).toEqual([])
})

test('连续执行 100 个共享脚本，保存同一世界的累计效果且不带脚本正文', async () => {
  const world = worldFixture()
  const scene = sceneFixture('village')
  const position = { sceneId: scene.id, ...scene.entry }
  const scripts: RuntimeScriptLibrary = {}
  for (let index = 0; index < 100; index++) {
    scripts[`shared/visit-${index}`] = {
      name: `访问 ${index}`,
      self: 'none',
      body: [{ kind: 'addVar', var: 'visits', delta: 1 }],
    }
  }
  const runtime = new ScriptProjectRuntime(
    { sharedScripts: scripts },
    world,
    digest,
    hostOptions(scene, { currentSceneId: () => scene.id }),
  )
  const expected = structuredClone(buildCurrentSavePayload(world, position, 'demo'))
  expectDefined(expected.world.script).vars.visits = 100
  const signal = new AbortController().signal
  for (const id of Object.keys(scripts)) await runtime.runSharedScript(id, { signal })
  const saved = await runtime.withSaveBarrier(() =>
    JSON.stringify(buildCurrentSavePayload(world, position, 'demo')),
  )
  expect(expectDefined(world.script).vars.visits).toBe(100)
  expect(JSON.parse(saved)).toEqual(JSON.parse(JSON.stringify(expected)))
  expect(new TextEncoder().encode(saved).byteLength).toBe(
    new TextEncoder().encode(JSON.stringify(expected)).byteLength,
  )
  expect(saved).not.toMatch(/shared\/visit-|addVar|callScript/)
})
