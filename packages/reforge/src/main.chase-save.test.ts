import { validateRuntimeScenes } from '@type-pal/content'
import { afterEach, expect, test, vi } from 'vitest'
import { checkpointHarness } from './__tests__/checkpoint-export-fixture.js'
import { deferred } from './__tests__/deferred.js'
import { instantiateMainBindings } from './__tests__/main-binding-fixture.js'
import { stage } from './__tests__/save-lineage-fixture.js'
import { expectDefined } from './defined.js'
import { RuntimeFrameSession } from './runtime-frame-session.js'
import type { AutomaticMotionCheckpoint } from './script-runner-core.js'
import { chaseWaitMs } from './world-motion-timing.js'

afterEach(() => vi.restoreAllMocks())

test.each([
  { kind: 'chase-range', cause: '队长离开追逐范围' },
  { kind: 'chase-pacing', cause: '实体已被前景接管' },
])('按世界拍追逐时，$cause 产生的实际等待能通过读档预检', async ({ kind }) => {
  const entered = deferred()
  const controller = new AbortController()
  const { signal } = controller
  const activation = { entityId: 'entity', controller, epoch: 1 }
  const h = checkpointHarness({
    currentSceneId: () => 'target',
    executeEffect: async (command, context, active) => {
      if (command.kind !== 'chasePlayer') throw new Error('unexpected leaf')
      const waiting = main.runChaseStep(
        'auto',
        'entity',
        command.range,
        command.speed,
        false,
        active,
        command.worldStep,
        context.autoMotionCheckpoint,
      )
      entered.resolve()
      await waiting
    },
  })
  const entity = expectDefined(h.env.definition.entities[0])
  const page = expectDefined(entity.pages?.[0])
  page.auto = 'pursuit'
  expectDefined(entity.behaviors).auto = {
    pursuit: {
      label: '追逐',
      order: 0,
      flow: stage([{ kind: 'chasePlayer', range: 8, speed: 4, worldStep: true }]),
    },
  }
  validateRuntimeScenes([h.env.definition])
  h.env.autoActivations.set(entity.id, activation)
  h.env.player.pos.col = 9.5
  const main = instantiateMainBindings<{
    runChaseStep(
      source: 'auto',
      id: string,
      range: number | undefined,
      speed: number | undefined,
      floating: boolean,
      active: AbortSignal,
      worldStep?: true,
      checkpoint?: AutomaticMotionCheckpoint,
    ): Promise<void>
  }>(['assertRunnerActive', 'runChaseStep', 'chaseContactRange', 'waitAutomaticDelay'], [], {
    ...h.env,
    chaseWaitMs,
    frames: new RuntimeFrameSession(100),
    autoActivationBySignal: new Map([[signal, activation]]),
    currentMotionSceneSessionId: () => 1,
    entityMotionPermanentlyRemoved: () => false,
    entityLifecycleGates: () => ({ autoAllowed: true, visible: true }),
    authority: new Map(kind === 'chase-pacing' ? [[entity.id, { kind: 'script' }]] : []),
    clearPendingChaseTerminal: () => {},
    automaticWaitPaused: () => false,
  })
  const running = h.runtime.runEntityBehavior(h.env.definition, entity.id, 'auto', { signal })
  await entered.promise
  try {
    const payload = await h.hooks.dumpSave()
    const wait = expectDefined(payload.sceneRuntime.target?.automatic.entity?.wait)
    expect(wait).toEqual({ kind, durationMs: 100, remainingMs: 100 })
    const restored = await h.api.normalizeStoredPayload(structuredClone(payload), 'chase')
    expect(restored.sceneRuntime.target?.automatic.entity?.wait).toEqual(wait)
    wait.durationMs = kind === 'chase-pacing' ? 120 : 240
    await expect(h.api.normalizeStoredPayload(payload, 'chase')).rejects.toThrow(
      'chase等待类型/时长',
    )
    wait.durationMs = 101
    await expect(h.api.normalizeStoredPayload(payload, 'chase')).rejects.toThrow(
      'chase等待类型/时长',
    )
  } finally {
    controller.abort()
    await expect(running).rejects.toMatchObject({ name: 'AbortError' })
  }
})
