import { validateRuntimeScenes } from '@type-pal/content'
import { afterEach, expect, test, vi } from 'vitest'
import { deferred } from './__tests__/deferred.js'
import { flag, stage } from './__tests__/save-lineage-fixture.js'
import {
  digest,
  hostOptions,
  sceneFixture,
  worldFixture,
} from './__tests__/script-world-fixture.js'
import { expectDefined } from './defined.js'
import { compileRuntimeScriptFlow } from './runtime-script-compiler.js'
import {
  type ProjectScriptHostOptions,
  ProjectScriptRuntimeHost,
  ScriptProjectRuntime,
} from './runtime-script-project.js'
import { RuntimeScriptRunner } from './runtime-script-runner.js'
import { FlowRuntimeCoordinator } from './script-world.js'

afterEach(() => vi.restoreAllMocks())

function session(options: Partial<ProjectScriptHostOptions> = {}) {
  const world = worldFixture()
  const scene = sceneFixture('source')
  validateRuntimeScenes([scene])
  const runtime = new ScriptProjectRuntime(
    { sharedScripts: {} },
    world,
    digest,
    hostOptions(scene, options),
  )
  return { world, scene, runtime, signal: new AbortController().signal }
}

test('only a live interactive invocation can delegate a trigger with its original context', async () => {
  const scene = sceneFixture('source')
  const invoke = vi.fn<NonNullable<ProjectScriptHostOptions['invokeEntityTrigger']>>(async () => {})
  const host = new ProjectScriptRuntimeHost(
    worldFixture(),
    new FlowRuntimeCoordinator(),
    hostOptions(scene, { invokeEntityTrigger: invoke }),
  )
  const target = { scene: scene.id, entity: 'entity' }
  const command = { kind: 'runEntityTrigger', target } as const
  const context = { timing: 'interactive' } as const
  const controller = new AbortController()
  const signal = controller.signal
  await expect(host.execute(command, { timing: 'auto' }, signal)).rejects.toThrow(
    'runEntityTrigger 仅允许 interactive 执行',
  )
  await host.execute(command, context, signal)
  controller.abort()
  await expect(host.execute(command, context, signal)).rejects.toMatchObject({ name: 'AbortError' })
  expect(invoke.mock.calls).toStrictEqual([[target, context, signal]])
  expect(invoke.mock.calls[0]?.[1]).toBe(context)
  expect(invoke.mock.calls[0]?.[2]).toBe(signal)
})

test('invalid content identity is rejected before constructing script state', async () => {
  const world = worldFixture()
  delete world.script
  const options = hostOptions(sceneFixture('source'))
  expect(
    () => new ScriptProjectRuntime({ sharedScripts: {} }, world, 'not-a-digest', options),
  ).toThrow('ScriptProjectRuntime: canonicalContentDigest 非法')
  expect(world.script).toBeUndefined()
  const runtime = new ScriptProjectRuntime({ sharedScripts: {} }, world, digest, options)
  await runtime.runCommands([flag('ready')], { signal: new AbortController().signal })
  expect(runtime.world.script?.flags).toEqual({ ready: true })
})

test('missing private use scripts and missing entities reject with their actual address', async () => {
  const { scene, runtime, signal } = session()
  await expect(runtime.runItemPrivateScript({}, 'item-1', 'use', { signal })).rejects.toThrow(
    'item private script 不存在: item-1/use',
  )
  await expect(runtime.runEntityBehavior(scene, 'ghost', 'trigger', { signal })).rejects.toThrow(
    'script entity 不存在: source/ghost',
  )
})

test('an address from another scene cannot enter even a bound trigger or hook', async () => {
  const { runtime, scene, signal } = session({ currentSceneId: () => 'away' })
  const entity = vi.spyOn(runtime.coordinator, 'beginEntityBehavior')
  const hook = vi.spyOn(runtime.coordinator, 'beginSceneHook')
  expect(await runtime.runEntityBehavior(scene, 'entity', 'trigger', { signal })).toBe(false)
  expect(await runtime.runSceneHook(scene, 'onTeleport', { signal })).toBe(false)
  expect(entity).not.toHaveBeenCalled()
  expect(hook).not.toHaveBeenCalled()
})

test('an absent channel and a completed hook need no lease and run no effects', async () => {
  const { runtime, scene, world, signal } = session()
  delete scene.hooks?.onEnter
  const exit = expectDefined(scene.hooks?.onTeleport?.variants.exit)
  exit.flow = stage([flag('used'), { kind: 'finishStep', next: { kind: 'complete' } }])
  validateRuntimeScenes([scene])
  const entity = vi.spyOn(runtime.coordinator, 'beginEntityBehavior')
  const hook = vi.spyOn(runtime.coordinator, 'beginSceneHook')
  expect(await runtime.runEntityBehavior(scene, 'entity', 'auto', { signal })).toBe(false)
  expect(await runtime.runSceneHook(scene, 'onEnter', { signal })).toBe(false)
  expect(entity).not.toHaveBeenCalled()
  expect(hook).not.toHaveBeenCalled()
  expect(await runtime.runSceneHook(scene, 'onTeleport', { signal })).toBe(true)
  const script = expectDefined(world.script)
  expect(script.flags.used).toBe(true)
  delete script.flags.used
  expect(await runtime.runSceneHook(scene, 'onTeleport', { signal })).toBe(false)
  expect(script.flags.used).toBeUndefined()
  expect(hook).toHaveBeenCalledTimes(1)
})

function flowRunner(options: Partial<ProjectScriptHostOptions> = {}) {
  const { world, runtime, signal } = session(options)
  const runner = new RuntimeScriptRunner(runtime.host, signal)
  const controller = { reachSafePoint: vi.fn(() => 'continue' as const) }
  const compile = (complete: boolean) =>
    compileRuntimeScriptFlow(
      stage(
        complete
          ? [flag('ran'), { kind: 'finishStep', next: { kind: 'complete' } }]
          : [flag('ran')],
      ),
      { canonicalContentDigest: digest, timing: 'interactive' },
    )
  return { world, runner, controller, compile }
}

test('only flows declaring completion can start completed, without replaying the body', async () => {
  const { world, runner, controller, compile } = flowRunner()
  const options = { cursor: { kind: 'completed' } as const, cursorController: controller }
  await expect(runner.runFlow(compile(false), options)).rejects.toThrow('flow 未声明 complete')
  await runner.runFlow(compile(true), options)
  expect(world.script?.flags).toEqual({})
  expect(controller.reachSafePoint).not.toHaveBeenCalled()
})

test('a missing stage and a resume outside an automatic checkpoint fail before execution', async () => {
  const { world, runner, controller, compile } = flowRunner()
  const flow = compile(false)
  await expect(
    runner.runFlow(flow, {
      cursorController: controller,
      cursor: { kind: 'stage', stage: 'ghost' },
    }),
  ).rejects.toThrow('stage cursor 不存在 ghost')
  await expect(
    runner.runFlow(flow, {
      cursorController: controller,
      cursor: { kind: 'stage', stage: 'first' },
      resume: { digest, frames: [{ index: 0 }] },
    }),
  ).rejects.toThrow('auto resume: 缺少自动flow执行游标')
  expect(world.script?.flags).toEqual({})
  expect(controller.reachSafePoint).not.toHaveBeenCalled()
})

test('the stop decision prevents both the first effect and its stage commit', async () => {
  const { world, runner, controller, compile } = flowRunner({ gate: async () => 'stop' as const })
  await runner.runFlow(compile(true), { cursorController: controller })
  expect(world.script?.flags).toEqual({})
  expect(controller.reachSafePoint).not.toHaveBeenCalled()
})

test('a new runtime resumes at the second leaf without granting the first reward twice', async () => {
  const scene = sceneFixture('source')
  const entity = expectDefined(scene.entities[0])
  expectDefined(entity.pages?.[0]).auto = 'patrol'
  expectDefined(entity.behaviors).auto = {
    patrol: {
      label: 'Patrol',
      order: 0,
      flow: stage([{ kind: 'giveMoney', delta: 1 }, flag('finished')]),
    },
  }
  validateRuntimeScenes([scene])
  const world = worldFixture()
  const reached = deferred()
  const release = deferred()
  const apply: ProjectScriptHostOptions['executeEffect'] = (command) => {
    if (command.kind === 'giveMoney') world.money += command.delta
  }
  const first = new ScriptProjectRuntime(
    { sharedScripts: {} },
    world,
    digest,
    hostOptions(scene, {
      executeEffect: apply,
      gate: (_signal, boundary) => {
        if (!boundary && world.money === 11) {
          reached.resolve()
          return release.promise
        }
      },
    }),
  )
  const controller = new AbortController()
  const pending = first.runEntityBehavior(scene, entity.id, 'auto', { signal: controller.signal })
  try {
    await Promise.race([
      reached.promise,
      pending.then(() => {
        throw new Error('second gate bypassed')
      }),
    ])
    expect(world.script?.flags).toEqual({})
  } finally {
    controller.abort()
    release.resolve()
  }
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  expect(world.script?.behaviors.entities?.source?.entity?.auto?.cursor).toMatchObject({
    behavior: 'patrol',
    resume: { frames: [{ index: 1 }] },
  })
  const second = new ScriptProjectRuntime(
    { sharedScripts: {} },
    world,
    digest,
    hostOptions(scene, { executeEffect: apply }),
  )
  expect(
    await second.runEntityBehavior(scene, entity.id, 'auto', {
      signal: new AbortController().signal,
    }),
  ).toBe(true)
  expect(world.money).toBe(11)
  expect(world.script?.flags).toEqual({ finished: true })
})
