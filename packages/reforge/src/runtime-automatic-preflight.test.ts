import {
  type EntityLifecycleEntry,
  type RuntimeCommand,
  validateRuntimeScenes,
} from '@type-pal/content'
import { expect, test, vi } from 'vitest'
import { deferred } from './__tests__/deferred.js'
import { fixture, stage } from './__tests__/save-lineage-fixture.js'
import { ScriptProjectRuntime } from './runtime-script-project.js'
import type { StoredAutomaticChaseClaim } from './save/types.js'

function retainedChaseFixture(index = 1) {
  const effect = vi.fn()
  const f = fixture({ executeEffect: effect })
  const entity = f.scene.entities[0]!
  entity.pages![0]!.auto = 'chase'
  entity.behaviors!.auto = {
    chase: {
      label: 'Chase',
      order: 0,
      flow: stage([{ kind: 'chasePlayer' }, { kind: 'wait', ms: 1000 }]),
    },
  }
  validateRuntimeScenes([f.scene])
  const world = structuredClone(f.world)
  world.script!.behaviors.entities = {
    s: {
      e: {
        auto: {
          selection: { kind: 'use', value: 'chase' },
          cursor: {
            behavior: 'chase',
            at: { kind: 'stage', stage: 'first' },
            resume: {
              digest: 'c'.repeat(64),
              frames: [
                index === 0
                  ? {
                      index,
                      control: { kind: 'leaf', command: 'chasePlayer', phase: 'continuation' },
                    }
                  : { index },
              ],
            },
          },
        },
      },
    },
  }
  const claim: StoredAutomaticChaseClaim = {
    owner: { scene: 's', entity: 'e' },
    target: { scene: 's', entity: 'e' },
    behavior: 'chase',
  }
  return { ...f, effect, saved: world, claim }
}

test.each([
  0, 1,
])('restore preflight accepts a contact claim at chase or later wait index %i without executing gameplay', async (index) => {
  const f = retainedChaseFixture(index)
  const before = structuredClone(f.saved)
  await f.runtime.validateAutomaticContinuations(f.saved, f.signal, [f.claim], 's')
  expect(f.saved).toEqual(before)
  expect(f.effect).not.toHaveBeenCalled()
})

test('a prototype name cannot supply a missing automatic behavior during preflight', async () => {
  const f = retainedChaseFixture()
  const cursor = f.saved.script?.behaviors.entities?.s?.e?.auto?.cursor
  if (!cursor) throw new Error('missing automatic cursor')
  cursor.behavior = 'constructor'
  await expect(f.runtime.validateAutomaticContinuations(f.saved, f.signal)).rejects.toThrow(
    'auto resume: 所属behavior不存在',
  )
  const automatic = f.scene.entities[0]?.behaviors?.auto
  if (!automatic?.chase) throw new Error('missing chase behavior')
  const name: string = cursor.behavior
  automatic[name] = { ...automatic.chase, order: 1 }
  validateRuntimeScenes([f.scene])
  await f.runtime.validateAutomaticContinuations(f.saved, f.signal)
  expect(f.effect).not.toHaveBeenCalled()
})

test('a committed chase cannot be restored without its contact ownership', async () => {
  const f = retainedChaseFixture(0)
  await expect(
    f.runtime.validateAutomaticContinuations(f.saved, f.signal, [], 's'),
  ).rejects.toThrow('缺少已提交追逐认领')
  expect(f.effect).not.toHaveBeenCalled()
})

test.each([
  { phase: 'despawned', remainingTicks: 1000 },
  { phase: 'awaitingExit' },
  { phase: 'removed' },
] satisfies EntityLifecycleEntry[])('cancelled offstage chase %j can retain a continuation without a live claim', async (entry) => {
  const f = retainedChaseFixture(0)
  f.saved.entityLifecycles = { s: { e: entry } }
  await f.runtime.validateAutomaticContinuations(f.saved, f.signal, [], 's')
  expect(f.effect).not.toHaveBeenCalled()
})

test('suspension retains activation and still requires a committed chase claim', async () => {
  const f = retainedChaseFixture(0)
  f.saved.entityLifecycles = { s: { e: { phase: 'suspended', remainingTicks: 1000 } } }
  await expect(
    f.runtime.validateAutomaticContinuations(f.saved, f.signal, [], 's'),
  ).rejects.toThrow('缺少已提交追逐认领')
})

test.each([
  ['scene', 'auto chase claim: 不属于保存场景'],
  ['owner', 'script entity 不存在: s/missing'],
  ['target', 'script entity 不存在: s/missing'],
  ['behavior', 'auto chase claim: owner方案未选中'],
] as const)('a retained cross-leaf chase claim with invalid %s rejects before effects', async (field, message) => {
  const f = retainedChaseFixture()
  if (field === 'scene') f.claim.target.scene = 'other'
  else if (field === 'owner') f.claim.owner.entity = 'missing'
  else if (field === 'target') f.claim.target.entity = 'missing'
  else f.claim.behavior = 'missing'
  await expect(
    f.runtime.validateAutomaticContinuations(f.saved, f.signal, [f.claim], 's'),
  ).rejects.toThrow(message)
  expect(f.effect).not.toHaveBeenCalled()
})

test.each([
  'missing-selected',
  'wrong-kind',
  'mismatched-child',
  'extra-result-map',
] as const)('restore preflight refuses a %s confirmation continuation before effects', async (kind) => {
  const entered = deferred(),
    release = deferred()
  const effect = vi.fn(async (command: RuntimeCommand) => {
    if (command.kind === 'wait') {
      entered.resolve()
      await release.promise
    }
  })
  const f = fixture({ confirm: async () => false, executeEffect: effect })
  const e = f.scene.entities[0]!
  e.pages![0]!.auto = 'answer'
  e.behaviors!.auto = {
    answer: {
      label: 'Answer',
      order: 0,
      flow: stage([
        {
          kind: 'confirm',
          onYes: [],
          onNo: [
            { kind: 'giveMoney', delta: 1 },
            { kind: 'wait', ms: 500_000 },
          ],
        },
      ]),
    },
  }
  validateRuntimeScenes([f.scene])
  const running = f.runtime.runEntityBehavior(f.scene, 'e', 'auto', { signal: f.signal })
  await entered.promise
  const saved = await f.runtime.withSaveBarrier(() => structuredClone(f.world))
  await f.runtime.validateAutomaticContinuations(saved, new AbortController().signal)
  const resume = saved.script!.behaviors.entities!.s!.e!.auto!.cursor!.resume!
  if (kind === 'missing-selected') delete resume.frames[0]!.control
  if (kind === 'wrong-kind') resume.frames[0]!.control = { kind: 'branch', arm: 'then' }
  if (kind === 'mismatched-child') resume.frames[0]!.control = { kind: 'confirm', arm: 'onYes' }
  if (kind === 'extra-result-map') Object.assign(resume, { outcomes: {} })
  const before = structuredClone({ live: f.world, candidate: saved })
  expect(effect).toHaveBeenCalledTimes(2)
  effect.mockClear()
  try {
    const errors = {
      'missing-selected': '缺少confirm选择',
      'wrong-kind': '帧0控制类型不匹配',
      'mismatched-child': '帧1指令越界',
      'extra-result-map': 'resume.outcomes: 未知字段',
    }
    await expect(
      f.runtime.validateAutomaticContinuations(saved, new AbortController().signal),
    ).rejects.toThrow(errors[kind])
    expect({ live: f.world, candidate: saved }).toEqual(before)
    expect(effect).not.toHaveBeenCalled()
  } finally {
    release.resolve()
    await running
  }
})

test.each([
  'digest',
  'index',
  'control',
  'child',
  'outcome',
  'motion-phase',
] as const)('restore preflight refuses corrupt %s without executing anything', async (kind) => {
  const entered = deferred(),
    arrive = deferred()
  const effect = vi.fn(async (command: RuntimeCommand) => {
    if (command.kind === 'moveEntity') {
      entered.resolve()
      await arrive.promise
    }
  })
  const f = fixture({ executeEffect: effect })
  const e = f.scene.entities[0]!
  e.pages![0]!.auto = 'walk'
  e.behaviors!.auto = {
    walk: {
      label: 'Walk',
      order: 0,
      flow: stage([
        {
          kind: 'moveEntity',
          target: { scene: 's', entity: 'e' },
          to: { col: 10, row: 10, height: 0 },
          speed: 'normal',
        },
      ]),
    },
  }
  validateRuntimeScenes([f.scene])
  const running = f.runtime.runEntityBehavior(f.scene, 'e', 'auto', { signal: f.signal })
  await entered.promise
  const snapshot = await f.runtime.withSaveBarrier(() => structuredClone(f.world))
  const resume = snapshot.script!.behaviors.entities!.s!.e!.auto!.cursor!.resume!
  if (kind === 'digest') resume.digest = 'a'.repeat(64)
  if (kind === 'index') resume.frames[0]!.index = 2
  if (kind === 'control') resume.frames[0]!.control = { kind: 'branch', arm: 'then' }
  if (kind === 'child') resume.frames.push({ index: 0 })
  if (kind === 'outcome')
    Object.assign(resume, { outcomes: { missing: { command: 'confirm', no: false } } })
  if (kind === 'motion-phase')
    resume.frames[0]!.control = { kind: 'leaf', command: 'stepEntity', phase: 'done' }
  const before = structuredClone({ live: f.world, candidate: snapshot })
  expect(effect).toHaveBeenCalledTimes(1)
  effect.mockClear()
  try {
    const errors = {
      digest: '内容digest不匹配',
      index: '帧0指令越界',
      control: '帧0控制类型不匹配',
      child: '叶指令不能有子帧',
      outcome: 'resume.outcomes: 未知字段',
      'motion-phase': '单步相位与命令不匹配',
    }
    await expect(
      f.runtime.validateAutomaticContinuations(snapshot, new AbortController().signal),
    ).rejects.toThrow(errors[kind])
    expect({ live: f.world, candidate: snapshot }).toEqual(before)
    expect(effect).not.toHaveBeenCalled()
  } finally {
    arrive.resolve()
    await running
  }
})

test('restore preflight rejects excessive shared depth and a mismatched scene before effects', async () => {
  const effect = vi.fn()
  const f = fixture({ executeEffect: effect })
  const e = f.scene.entities[0]!
  e.pages![0]!.auto = 'walk'
  e.behaviors!.auto = {
    walk: { label: 'Walk', order: 0, flow: stage([{ kind: 'callScript', script: 'recursive' }]) },
  }
  const snapshot = structuredClone(f.world)
  snapshot.script!.behaviors.entities = {
    s: {
      e: {
        auto: {
          cursor: {
            behavior: 'walk',
            at: { kind: 'stage', stage: 'first' },
            resume: {
              digest: 'c'.repeat(64),
              frames: Array.from({ length: 130 }, () => ({ index: 0 })),
            },
          },
        },
      },
    },
  }
  const runtime = new ScriptProjectRuntime(
    {
      sharedScripts: {
        recursive: {
          name: 'Recursive',
          self: 'none',
          body: [{ kind: 'callScript', script: 'recursive' }],
        },
      },
    },
    f.world,
    'c'.repeat(64),
    f.options,
  )
  await expect(runtime.validateAutomaticContinuations(snapshot, f.signal)).rejects.toThrow(
    '调用深度越界',
  )
  snapshot.script!.behaviors.entities!.wrong = snapshot.script!.behaviors.entities!.s!
  delete snapshot.script!.behaviors.entities!.s
  await expect(runtime.validateAutomaticContinuations(snapshot, f.signal)).rejects.toThrow(
    'scene地址不匹配',
  )
  expect(effect).not.toHaveBeenCalled()
  expect(snapshot.money).toBe(0)
})
