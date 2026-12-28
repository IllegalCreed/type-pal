// @vitest-environment jsdom
import type { AuthorCommand } from '@type-pal/content'
import { expect, test, vi } from 'vitest'
import { deferred } from './__tests__/deferred.js'
import { automatic, bootAutomaticScene, target } from './__tests__/runtime-shell/automatic-scene.js'
import { drain, key } from './__tests__/runtime-shell/driver.js'
import { sceneWithCommands, shellScene } from './__tests__/runtime-shell/project.js'
import { advance, state } from './__tests__/runtime-shell/scenarios.js'
import { landingZone, sceneWithEntry } from './__tests__/runtime-shell/scene-entry.js'

import { expectDefined } from './defined.js'

test('a scene without an entry starts its automatic behavior when its declared fade finishes', async () => {
  const first = sceneWithCommands('a', [
    { kind: 'wait', ms: 300 },
    { kind: 'loadScene', scene: 'b' },
  ])
  const second = shellScene('b')
  second.entities = [automatic('target', [{ kind: 'giveMoney', delta: 9 }])]
  let targetFadeCompleted = false
  const { h, unchanged } = await bootAutomaticScene(first, {
    second,
    observe: async () => {
      const { SupersedingFadeDriver } = await import('./fade-driver.js')
      const begin = SupersedingFadeDriver.prototype.begin
      vi.spyOn(SupersedingFadeDriver.prototype, 'begin').mockImplementation(function (
        this: InstanceType<typeof SupersedingFadeDriver>,
        ...args
      ) {
        const result = begin.apply(this, args)
        const exposed: unknown = Reflect.get(window, '__reforge')
        if (
          args[0] === 0 &&
          exposed &&
          typeof exposed === 'object' &&
          'sceneId' in exposed &&
          exposed.sceneId === 'b'
        ) {
          expect(args[2]).toBe(260)
          void result.then(() => {
            targetFadeCompleted = true
          })
        }
        return result
      })
    },
  })
  for (let tick = 0; tick < 30 && !targetFadeCompleted; tick++) {
    expect(state().world.money).toBe(50)
    await h.frame(100)
    await drain()
  }
  expect(targetFadeCompleted).toBe(true)
  expect(state().sceneId).toBe('b')
  expect(state().world.money).toBe(59)
  unchanged()
})

test('source return holds restored automatic actions, keeps page animations live and resumes at control', async () => {
  const first = shellScene('a')
  first.entities = [
    automatic('target', [
      {
        kind: 'playEntityAction',
        target,
        sprite: 'walker',
        action: 'gesture',
        loop: true,
        wait: false,
      },
    ]),
    {
      id: 'neighbor',
      sprite: 'walker',
      pos: { col: 6, row: 4, height: 0 },
      initialPage: 'normal',
      pages: [
        {
          id: 'normal',
          label: 'Normal',
          animation: { sprite: 'walker', action: 'gesture', loop: true },
        },
      ],
    },
    landingZone('switch', 3, 2, [
      {
        kind: 'loadScene',
        scene: 'b',
        transition: {
          kind: 'source',
          outMs: 600,
          inMs: 600,
          color: 'black',
          evidenceId: 'pal-load-scene-1650',
        },
      },
    ]),
  ]
  const second = sceneWithCommands('b', [
    {
      kind: 'loadScene',
      scene: 'a',
      transition: {
        kind: 'source',
        outMs: 600,
        inMs: 600,
        color: 'black',
        evidenceId: 'pal-load-scene-1650',
      },
    },
  ])
  const { h, unchanged } = await bootAutomaticScene(first, { second })
  const { EntityActionPlayer } = await import('./entity-action-player.js')
  const frames = vi.spyOn(EntityActionPlayer.prototype, 'frame')
  await h.frame(100)
  await drain()
  await key(h, 'ArrowRight')
  const player = frames.mock.contexts.at(-1)
  if (!(player instanceof EntityActionPlayer)) throw new Error('missing action player')
  const phase = () => player.capture().find((v) => v.entity === 'target')?.override
  const background = () => player.capture().find((v) => v.entity === 'neighbor')?.base
  const saved = phase()
  expect(saved).toMatchObject({ source: 'automatic', binding: { loop: true } })
  expect(state().player.pos).toEqual({ col: 3, row: 2, height: 0 })
  for (const dt of [16, 84, 100]) {
    await h.frame(dt)
    await drain()
    expect(phase()).toEqual(saved)
  }
  await advance(h, () => state().sceneId === 'b')
  await advance(h, () => state().sceneId === 'a')
  expect(phase()).toEqual(saved)
  const ambient = background()
  expect(ambient).toBeDefined()
  for (let tick = 0; tick < 6; tick++) {
    expect(state().script.running).toBe(true)
    await h.frame(100)
    await drain()
    expect(phase()).toEqual(saved)
  }
  expect(background()).toEqual({ ...ambient, stepIndex: 1 - expectDefined(ambient).stepIndex })
  expect(state().script.running).toBe(false)
  await h.frame(100)
  await drain()
  const active = expectDefined(saved)
  const elapsed = active.elapsedInStepMs + 100
  expect(phase()).toEqual({
    ...saved,
    stepIndex: (active.stepIndex + Math.floor(elapsed / 600)) % 2,
    elapsedInStepMs: elapsed % 600,
  })
  unchanged()
})

test.each([
  'source',
  'modern',
  'authored',
  'aborted source',
] as const)('%s presentation keeps its own outgoing-world and recovery semantics', async (variant) => {
  const source = variant === 'source' || variant === 'aborted source'
  const transition: AuthorCommand =
    variant === 'authored'
      ? { kind: 'fade', dir: 'out', ms: 600 }
      : {
          kind: 'loadScene',
          scene: 'b',
          transition: source
            ? {
                kind: 'source',
                outMs: 600,
                inMs: 600,
                color: 'black',
                evidenceId: 'pal-load-scene-1650',
              }
            : { kind: 'modern', outMs: 260, inMs: 260, color: 'black' },
        }
  const first = sceneWithCommands('a', [{ kind: 'wait', ms: 400 }, transition])
  first.entities = [
    automatic('target', [
      { kind: 'moveEntity', target, to: { col: 30, row: 4, height: 0 }, speed: 'slow' },
    ]),
  ]
  const second = shellScene('b')
  second.entities = [automatic('target', [{ kind: 'giveMoney', delta: 9 }])]
  let departingCol: number | undefined
  let fadeEnded = false
  const duringFade: Array<number | undefined> = []
  const frozenCadence: Array<{ dt: number; frozen: boolean; stepped: boolean }> = []
  const { h, unchanged } = await bootAutomaticScene(first, {
    second,
    observe: async () => {
      const { WorldMotionRuntime } = await import('./world-motion-runtime.js')
      const advanceCadence = WorldMotionRuntime.prototype.advanceCadence
      vi.spyOn(WorldMotionRuntime.prototype, 'advanceCadence').mockImplementation(function (
        this: InstanceType<typeof WorldMotionRuntime>,
        dt,
        frozen,
      ) {
        const stepped = advanceCadence.call(this, dt, frozen)
        if (departingCol !== undefined && !fadeEnded && state().sceneId === 'a')
          frozenCadence.push({ dt, frozen, stepped })
        return stepped
      })
      const { SupersedingFadeDriver } = await import('./fade-driver.js')
      const begin = SupersedingFadeDriver.prototype.begin
      vi.spyOn(SupersedingFadeDriver.prototype, 'begin').mockImplementation(function (
        this: InstanceType<typeof SupersedingFadeDriver>,
        ...args
      ) {
        const result = begin.apply(this, args)
        if (args[0] !== 1 || state().sceneId !== 'a') return result
        departingCol = state().entities.find(({ id }) => id === 'target')?.pos.col
        return result.then(() => {
          fadeEnded = true
          if (variant === 'aborted source')
            throw new DOMException('scene exit cancelled', 'AbortError')
        })
      })
    },
  })
  for (let tick = 0; tick < 25; tick++) {
    await h.frame(100)
    await drain()
    if (departingCol !== undefined && !fadeEnded)
      duringFade.push(state().entities.find(({ id }) => id === 'target')?.pos.col)
  }
  if (departingCol === undefined) throw new Error('outgoing fade did not start')
  expect(departingCol).toBeGreaterThan(4)
  expect(duringFade.length).toBeGreaterThan(1)
  expect(fadeEnded).toBe(true)
  if (source) {
    expect(new Set(duringFade)).toEqual(new Set([departingCol]))
    expect(frozenCadence).toEqual(
      Array.from({ length: duringFade.length }, () => ({ dt: 100, frozen: true, stepped: false })),
    )
  } else {
    expect(duringFade.every((col) => col !== undefined)).toBe(true)
    expect(new Set(duringFade).size).toBeGreaterThan(1)
  }
  if (variant === 'aborted source') {
    expect(state().sceneId).toBe('a')
    expect(state().entities.find(({ id }) => id === 'target')?.pos.col).toBeGreaterThan(
      departingCol,
    )
  } else if (variant === 'authored') {
    expect(state().sceneId).toBe('a')
    expect(state().world.money).toBe(50)
  } else {
    expect(state().sceneId).toBe('b')
    expect(state().world.money).toBe(59)
  }
  unchanged()
})

test.each([
  'ready',
  'failed',
  'cancelled',
] as const)('source touch keeps the landing and freezes the cast while destination resources are %s', async (outcome) => {
  const first = shellScene('a')
  const landing = { col: 4, row: 2, height: 0 }
  first.entities = [
    automatic('target', [
      { kind: 'moveEntity', target, to: { col: 7, row: 4, height: 0 }, speed: 'slow' },
    ]),
    landingZone('exit', landing.col, landing.row, [
      {
        kind: 'loadScene',
        scene: 'b',
        transition: {
          kind: 'source',
          outMs: 600,
          inMs: 600,
          color: 'black',
          evidenceId: 'pal-load-scene-1650',
        },
      },
    ]),
  ]
  const { h, fixture, unchanged } = await bootAutomaticScene(first, { second: shellScene('b') })
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const draws = vi.spyOn(WorldScenePresentation.prototype, 'renderWorld')
  const { SupersedingFadeDriver } = await import('./fade-driver.js')
  const fades = vi.spyOn(SupersedingFadeDriver.prototype, 'begin')
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const castCol = () => expectDefined(state().entities.find(({ id }) => id === 'target')).pos.col
  const drawnFoot = () => {
    const leader = draws.mock.lastCall?.[0].sprites.find((draw) => draw.occlusionTrigger)
    return leader && [leader.worldX, leader.worldY]
  }
  const { AsyncIntentController } = await import('./async-intent.js')
  const requests = vi.spyOn(AsyncIntentController.prototype, 'begin')
  let departureCol: number | undefined
  const readGate = deferred()
  fixture.hooks.read = async (path) => {
    if (path !== 'content/maps/b.json') return
    departureCol = castCol()
    await readGate.promise
    if (outcome === 'failed') throw new DOMException('target map unavailable', 'NotFoundError')
  }
  try {
    await key(h, 'ArrowRight')
    expect(state().player.pos).toEqual({ col: 3, row: 2, height: 0 })
    expect(drawnFoot()).toEqual([16, 40])
    expect(departureCol).toBeUndefined()

    requests.mockClear()
    await key(h, 'ArrowRight')
    const castAtLanding = castCol()
    expect(state().script.running).toBe(true)
    expect(drawnFoot()).toEqual([32, 48])
    expect(departureCol).toBeUndefined()
    await h.frame(100)
    expect(departureCol).toBeUndefined()
    expect(drawnFoot()).toEqual([32, 48])
    expect(castCol()).toBe(castAtLanding)
    await advance(h, () => departureCol !== undefined)
    expect(departureCol).toBe(castAtLanding)
    expect(state().script.running).toBe(true)
    expect(state().player.pos).toEqual(landing)
    expect(drawnFoot()).toEqual([32, 48])

    for (let i = 0; i < 4; i++) {
      await h.frame(100)
      await drain()
      expect(state().sceneId).toBe('a')
      expect(state().player.pos).toEqual(landing)
      expect(drawnFoot()).toEqual([32, 48])
      expect(fades).not.toHaveBeenCalled()
      expect(castCol()).toBe(departureCol)
    }

    if (outcome === 'cancelled') {
      expect(requests.mock.contexts).toHaveLength(1)
      const intent = requests.mock.contexts[0]
      if (!(intent instanceof AsyncIntentController)) throw new Error('scene intent missing')
      intent.invalidate()
    }
    readGate.resolve()
    if (outcome === 'ready') {
      await advance(h, () => state().sceneId === 'b' && !state().script.running)
      expect(fades.mock.calls.map(([opacity]) => opacity)).toEqual([1, 0])
      expect(state().player.pos).toEqual({ col: 4, row: 3, height: 0 })
      expect(drawnFoot()).toEqual([16, 56])
    } else {
      await advance(h, () => !state().script.running)
      expect(state().sceneId).toBe('a')
      expect(state().player.pos).toEqual(landing)
      expect(drawnFoot()).toEqual([32, 48])
      expect(fades).not.toHaveBeenCalled()
      await advance(h, () => castCol() !== departureCol, 5)
      await key(h, 'ArrowLeft')
      expect(state().player.pos).toEqual({ col: 3, row: 2, height: 0 })
      expect(drawnFoot()).toEqual([16, 40])
    }
    if (outcome === 'failed') {
      expect(error.mock.calls).toEqual([
        [
          '[script]',
          'exit',
          expect.objectContaining({
            message: expect.stringMatching(
              /^content\/maps\/b\.json .*NotFoundError: target map unavailable$/u,
            ),
          }),
        ],
      ])
    } else expect(error).not.toHaveBeenCalled()
    unchanged()
  } finally {
    readGate.resolve()
  }
})

test.each([
  false,
  true,
])('parallel reveal resumes ambient work during the entry body only when withBody=%s', async (parallel) => {
  const first = sceneWithCommands('a', [
    { kind: 'wait', ms: 300 },
    { kind: 'loadScene', scene: 'b' },
  ])
  const reveal = {
    kind: 'fade' as const,
    outMs: 200,
    inMs: 500,
    ...(parallel && { withBody: true }),
  }
  const second = sceneWithEntry('b', reveal, [
    { kind: 'wait', ms: 1600 },
    { kind: 'giveMoney', delta: 20 },
  ])
  second.entities = [automatic('target', [{ kind: 'giveMoney', delta: 9 }])]
  const { h, unchanged } = await bootAutomaticScene(first, { second })
  await advance(h, () => state().sceneId === 'b')
  expect(state().sceneId).toBe('b')
  for (let i = 0; i < 3; i++) {
    await h.frame(100)
    await drain()
  }
  expect(state().world.money).toBe(50)
  for (let i = 0; i < 6; i++) {
    await h.frame(100)
    await drain()
  }
  expect(state().world.money).toBe(parallel ? 59 : 50)
  await advance(h, () => !state().script.running)
  expect(state().world.money).toBe(79)
  unchanged()
})
