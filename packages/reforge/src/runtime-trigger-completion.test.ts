import {
  type RuntimeCommand,
  type RuntimeScriptFlow,
  validateRuntimeScenes,
} from '@type-pal/content'
import { expect, test } from 'vitest'
import { deferred } from './__tests__/deferred.js'
import {
  digest,
  hostOptions,
  sceneFixture,
  worldFixture,
} from './__tests__/script-world-fixture.js'
import { expectDefined } from './defined.js'
import { palStageBody } from './pal-scene-fixture.js'
import { type ProjectScriptHostOptions, ScriptProjectRuntime } from './runtime-script-project.js'

const target = { scene: 'target', entity: 'entity' }

function trigger(
  flow: RuntimeScriptFlow,
  hooks: Pick<Partial<ProjectScriptHostOptions>, 'executeEffect' | 'confirm'> = {},
) {
  const scene = sceneFixture()
  const behaviors = expectDefined(scene.entities[0]?.behaviors?.trigger)
  expectDefined(behaviors.first).flow = flow
  expectDefined(behaviors.second).flow = oneStep([
    { kind: 'setFlag', flag: 'alternate-ran', value: true },
  ])
  validateRuntimeScenes([scene])
  const world = worldFixture()
  const runtime = new ScriptProjectRuntime(
    {
      sharedScripts: {
        decline: {
          name: 'decline',
          self: 'none',
          body: [
            { kind: 'giveMoney', delta: 100 },
            { kind: 'returnScript' },
            { kind: 'giveMoney', delta: 1 },
          ],
        },
      },
    },
    world,
    digest,
    hostOptions(scene, {
      currentSceneId: () => scene.id,
      ...hooks,
    }),
  )
  const script = expectDefined(world.script)
  return {
    script,
    binding: () => script.behaviors.entities?.target?.entity?.trigger,
    active: () => runtime.isEntityTriggerActive(target),
    activate: (signal = new AbortController().signal) =>
      runtime.runEntityBehavior(scene, target.entity, 'trigger', { signal }),
  }
}

function oneStep(body: RuntimeCommand[]): RuntimeScriptFlow {
  return { kind: 'stages', initial: 'initial', stages: [{ id: 'initial', body }] }
}

test('切场指令取消触发脚本，保留已执行位移，释放占用且不提交后续步骤', async () => {
  const controller = new AbortController()
  const observed: RuntimeCommand[] = []
  const portal = palStageBody('s249', 'e4394', 'default', 'initial')
  const run = trigger(
    oneStep([...portal, { kind: 'setFlag', flag: 'illegal-late-tail', value: true }]),
    {
      executeEffect(command) {
        observed.push(command)
        if (command.kind === 'loadScene') controller.abort()
      },
    },
  )
  await expect(run.activate(controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
  expect(observed.filter((c) => c.kind === 'nudgeParty')).toEqual(
    Array(4).fill({ kind: 'nudgeParty', dx: -8, dy: -8 }),
  )
  expect(observed.at(-1)).toEqual({
    kind: 'loadScene',
    scene: 's257',
    pos: { col: 122, row: 69, height: 0 },
  })
  expect(run.script.flags).toEqual({})
  expect(run.binding()?.cursor).toBeUndefined()
  expect(run.active()).toBe(false)
})

test('等待期间取消，迟到的完成不能改写已经提交的标记或写入游标', async () => {
  const controller = new AbortController()
  const entered = deferred()
  const release = deferred()
  const run = trigger(
    oneStep([
      { kind: 'setFlag', flag: 'committed', value: true },
      { kind: 'wait', ms: 100 },
      { kind: 'setFlag', flag: 'late', value: true },
    ]),
    {
      async executeEffect(command) {
        if (command.kind !== 'wait') return
        entered.resolve()
        await release.promise
      },
    },
  )
  const running = run.activate(controller.signal)
  await entered.promise
  const activeDuringWait = run.active()
  const flagsDuringWait = { ...run.script.flags }
  const cursorDuringWait = run.binding()?.cursor
  controller.abort()
  release.resolve()
  await expect(running).rejects.toMatchObject({ name: 'AbortError' })
  expect(activeDuringWait).toBe(true)
  expect(flagsDuringWait).toEqual({ committed: true })
  expect(cursorDuringWait).toBeUndefined()
  expect(run.script.flags).toEqual({ committed: true })
  expect(run.binding()?.cursor).toBeUndefined()
  expect(run.active()).toBe(false)
})

test('触发中改选自身方案，当前正文走完但旧游标不得抢回绑定', async () => {
  const run = trigger(
    oneStep([
      { kind: 'setFlag', flag: 'before-switch', value: true },
      {
        kind: 'selectEntityBehavior',
        target,
        channel: 'trigger',
        selection: { kind: 'use', value: 'second' },
      },
      { kind: 'setFlag', flag: 'same-activation-tail', value: true },
    ]),
  )
  expect(await run.activate()).toBe(true)
  expect(run.script.flags).toEqual({ 'before-switch': true, 'same-activation-tail': true })
  expect(run.binding()).toEqual({ selection: { kind: 'use', value: 'second' } })
  expect(await run.activate()).toBe(true)
  expect(run.script.flags['alternate-ran']).toBe(true)
  expect(run.binding()?.cursor).toEqual({
    behavior: 'second',
    at: { kind: 'stage', stage: 'initial' },
  })
})

test('拒绝分支内的共享脚本返回后，仍须执行调用者尾段并推进到复谈', async () => {
  const effects: RuntimeCommand[] = []
  const run = trigger(
    {
      kind: 'stages',
      initial: 'initial',
      stages: [
        {
          id: 'initial',
          body: [
            { kind: 'confirm', onYes: [], onNo: [{ kind: 'callScript', script: 'decline' }] },
            { kind: 'giveMoney', delta: -100 },
          ],
          next: 'repeat',
        },
        { id: 'repeat', body: [] },
      ],
    },
    {
      confirm: async () => false,
      executeEffect: (command) => {
        effects.push(command)
      },
    },
  )
  expect(await run.activate()).toBe(true)
  expect(effects).toEqual([
    { kind: 'giveMoney', delta: 100 },
    { kind: 'giveMoney', delta: -100 },
  ])
  expect(run.binding()?.cursor).toEqual({
    behavior: 'first',
    at: { kind: 'stage', stage: 'repeat' },
  })
})

test('同一场景下的特殊实体名各自推进和重置实际触发游标', async () => {
  const scene = sceneFixture()
  const original = expectDefined(scene.entities[0])
  const behavior = expectDefined(original.behaviors?.trigger?.first)
  behavior.flow = {
    kind: 'stages',
    initial: 'greet',
    stages: [
      { id: 'greet', body: [{ kind: 'giveMoney', delta: 1 }], next: 'return' },
      { id: 'return', body: [{ kind: 'giveMoney', delta: 2 }], next: 'greet' },
    ],
  }
  scene.entities = ['__proto__', 'constructor'].map((id, index) => ({
    ...structuredClone(original),
    id,
    pos: { ...original.pos, col: index + 1 },
  }))
  validateRuntimeScenes([scene])
  const world = worldFixture()
  const deltas: number[] = []
  const runtime = new ScriptProjectRuntime(
    { sharedScripts: {} },
    world,
    digest,
    hostOptions(scene, {
      currentSceneId: () => scene.id,
      executeEffect(command) {
        if (command.kind === 'giveMoney') deltas.push(command.delta)
      },
    }),
  )
  const signal = new AbortController().signal
  for (const id of ['__proto__', 'constructor', '__proto__']) {
    expect(await runtime.runEntityBehavior(scene, id, 'trigger', { signal })).toBe(true)
  }
  expect(deltas).toEqual([1, 1, 2])
  const rows = expectDefined(world.script?.behaviors.entities?.target)
  expect(Object.keys(rows).sort()).toEqual(['__proto__', 'constructor'])
  const triggers = new Map(Object.entries(rows))
  expect(triggers.get('__proto__')?.trigger?.cursor).toStrictEqual({
    behavior: 'first',
    at: { kind: 'stage', stage: 'greet' },
  })
  expect(triggers.get('constructor')?.trigger?.cursor).toStrictEqual({
    behavior: 'first',
    at: { kind: 'stage', stage: 'return' },
  })
})
