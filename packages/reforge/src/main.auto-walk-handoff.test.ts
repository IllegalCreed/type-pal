// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import {
  automatic,
  bootAutomaticScene,
  neighbor,
  sprite,
  target,
} from './__tests__/runtime-shell/automatic-scene.js'
import { drain } from './__tests__/runtime-shell/driver.js'
import { sceneWithCommands } from './__tests__/runtime-shell/project.js'
import { advance, state } from './__tests__/runtime-shell/scenarios.js'

test('taking an automatic walk draws idle while retaining the phase for release without moving while held', async () => {
  const first = sceneWithCommands('a', [
    { kind: 'wait', ms: 900 },
    { kind: 'takeEntity', target },
    { kind: 'giveMoney', delta: 9 },
    { kind: 'wait', ms: 1000 },
    { kind: 'releaseEntity', target },
  ])
  first.entities = [
    automatic('target', [
      { kind: 'wait', ms: 300 },
      { kind: 'moveEntity', target, to: { col: 7, row: 4, height: 0 }, speed: 'slow' },
    ]),
  ]
  const { h, unchanged } = await bootAutomaticScene(first, {
    presentationSprite: {
      ...sprite,
      layout: { kind: 'directional', framesPerDir: 2 },
    },
  })
  const { WorldMotionRuntime } = await import('./world-motion-runtime.js')
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const marks = vi.spyOn(WorldMotionRuntime.prototype, 'markGait')
  const rendered = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  const currentPresentation = () => {
    const value = rendered.mock.contexts.at(-1)
    if (!(value instanceof WorldScenePresentation))
      throw new Error('actual world presentation was never used')
    return value
  }
  const targetMarks = () => marks.mock.calls.filter(([id]) => id === 'target').length
  await advance(h, () => state().world.money === 59)
  const motion = marks.mock.contexts.find((value) => value instanceof WorldMotionRuntime)
  if (!(motion instanceof WorldMotionRuntime)) throw new Error('actual gait owner was never used')
  const phaseAtTake = targetMarks(),
    posAtTake = structuredClone(state().entities.find((entity) => entity.id === 'target')?.pos)
  expect(phaseAtTake).toBeGreaterThanOrEqual(2)
  expect(motion.gaitPhase('target')).toBe(phaseAtTake)
  // User choice (2026-10-10): pause in idle, retaining the phase only for resuming the walk.
  // This legal directional resource makes idle observably different from the retained step.
  const retainedFrame = 6 + (phaseAtTake % 2)
  expect(retainedFrame).not.toBe(6)
  const expectedFrame = 6
  expect(currentPresentation().renderedEntityFrame('target')).toBe(expectedFrame)
  for (let turn = 0; turn < 6; turn++) {
    await h.frame(100)
    await drain()
    expect(state().entities.find((entity) => entity.id === 'target')?.pos).toEqual(posAtTake)
    expect(targetMarks()).toBe(phaseAtTake)
    expect(motion.gaitPhase('target')).toBe(phaseAtTake)
    expect(currentPresentation().renderedEntityFrame('target')).toBe(expectedFrame)
  }
  // Valid rejected-candidate counter: expose the retained gait in the actual paused input,
  // keeping the actor, resource, position and phase; that wrongly draws a stepping pose.
  const presentation = currentPresentation()
  const input = rendered.mock.calls.at(-1)?.[0]
  if (!presentation || !input) throw new Error('actual world presentation was never used')
  const present = WorldScenePresentation.prototype.sprites
  present.call(presentation, {
    ...input,
    entityGait: (id) => (id === 'target' ? motion.gaitPhase(id) : input.entityGait(id)),
  })
  expect(presentation.renderedEntityFrame('target')).toBe(retainedFrame)
  present.call(presentation, input)
  expect(presentation.renderedEntityFrame('target')).toBe(expectedFrame)
  await advance(h, () => targetMarks() > phaseAtTake)
  expect(motion.gaitPhase('target')).toBe(phaseAtTake + 1)
  await advance(h, () => state().entities.find((entity) => entity.id === 'target')?.pos.col === 7)
  expect(state().entities.find((entity) => entity.id === 'target')?.pos).toEqual({
    col: 7,
    row: 4,
    height: 0,
  })
  expect(motion.hasGait('target')).toBe(false)
  unchanged()
})

test('a foreground waypoint counts its arrival step before handing the retained walk back to auto', async () => {
  const first = sceneWithCommands('a', [
    { kind: 'wait', ms: 900 },
    { kind: 'takeEntity', target },
    { kind: 'moveEntity', target, to: { col: 4, row: 8.125, height: 0 }, speed: 'normal' },
    { kind: 'giveMoney', delta: 9 },
    { kind: 'wait', ms: 1000 },
    { kind: 'releaseEntity', target },
  ])
  first.entities = [
    automatic('target', [
      { kind: 'wait', ms: 300 },
      { kind: 'moveEntity', target, to: { col: 4, row: 12, height: 0 }, speed: 'normal' },
    ]),
  ]
  const { h, unchanged } = await bootAutomaticScene(first)
  const { WorldMotionRuntime } = await import('./world-motion-runtime.js')
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const marks = vi.spyOn(WorldMotionRuntime.prototype, 'markGait')
  const rendered = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  await advance(h, () => state().world.money === 59)
  const motion = marks.mock.contexts.find((value) => value instanceof WorldMotionRuntime)
  if (!(motion instanceof WorldMotionRuntime)) throw new Error('actual gait owner was never used')
  // This is the execution-state contract; PAL's separate draw trace remains the frame oracle.
  // Eleven actual 3/8-cell steps include the foreground endpoint, not just the ten transit steps.
  expect(state().entities.find((entity) => entity.id === 'target')?.pos).toEqual({
    col: 4,
    row: 8.125,
    height: 0,
  })
  expect(motion.gaitPhase('target')).toBe(11)
  const resumedOwner = motion.coordinator.autoSlots.get('target')
  expect(resumedOwner?.kind).toBe('move')
  expect(motion.gaitOwner('target')).toEqual({ source: 'auto', epoch: resumedOwner?.commandEpoch })
  for (let tick = 0; tick < 5; tick++) {
    await h.frame(100)
    await drain()
    expect(motion.gaitPhase('target')).toBe(11)
    expect(state().entities.find((entity) => entity.id === 'target')?.pos.row).toBe(8.125)
    expect(rendered.mock.calls.at(-1)?.[0].entityGait('target')).toBeUndefined()
  }
  await advance(h, () => state().entities.find((entity) => entity.id === 'target')?.pos.row === 8.5)
  expect(motion.gaitPhase('target')).toBe(12)
  expect(motion.coordinator.autoSlots.get('target')).toBe(resumedOwner)
  await advance(h, () => state().entities.find((entity) => entity.id === 'target')?.pos.row === 12)
  expect(motion.hasGait('target')).toBe(false)
  unchanged()
})

test.each([
  'no-auto',
  'cancelled-auto',
  'final-destination',
  'zero-distance',
] as const)('a foreground endpoint does not retain a walk for %s', async (mode) => {
  const endpoint = { col: 4, row: mode === 'zero-distance' ? 4 : 8.125, height: 0 }
  const first = sceneWithCommands('a', [
    { kind: 'wait', ms: 900 },
    { kind: 'takeEntity', target },
    ...(mode === 'cancelled-auto'
      ? [
          {
            kind: 'selectEntityBehavior' as const,
            target,
            channel: 'auto' as const,
            selection: { kind: 'disabled' as const },
          },
        ]
      : []),
    { kind: 'moveEntity', target, to: endpoint, speed: 'normal' },
    { kind: 'giveMoney', delta: 9 },
    { kind: 'wait', ms: 1000 },
    { kind: 'releaseEntity', target },
    { kind: 'giveMoney', delta: 1 },
  ])
  first.entities = [
    mode === 'no-auto' || mode === 'zero-distance'
      ? { id: 'target', sprite: 'walker', pos: { col: 4, row: 4, height: 0 } }
      : automatic('target', [
          { kind: 'wait', ms: 300 },
          {
            kind: 'moveEntity',
            target,
            to: { col: 4, row: mode === 'final-destination' ? endpoint.row : 12, height: 0 },
            speed: 'normal',
          },
        ]),
  ]
  const { h, unchanged } = await bootAutomaticScene(first)
  const { WorldMotionRuntime } = await import('./world-motion-runtime.js')
  const registrations = vi.spyOn(WorldMotionRuntime.prototype, 'registerMove')
  await advance(h, () => state().world.money === 59)
  const motion = registrations.mock.contexts.find((value) => value instanceof WorldMotionRuntime)
  if (!(motion instanceof WorldMotionRuntime)) throw new Error('actual move was not registered')
  expect(state().entities.find((entity) => entity.id === 'target')?.pos).toEqual(endpoint)
  expect(motion.hasGait('target')).toBe(false)
  await advance(h, () => state().world.money === 60)
  for (let tick = 0; tick < 5; tick++) {
    await h.frame(100)
    await drain()
    await h.settleIO()
  }
  expect(state().entities.find((entity) => entity.id === 'target')?.pos).toEqual(endpoint)
  expect(motion.hasGait('target')).toBe(false)
  expect(motion.coordinator.autoSlots.has('target')).toBe(false)
  unchanged()
})

test.each([
  'target',
  'owner',
] as const)('a foreground waypoint stays standing when the retained auto %s is suspended', async (suspended) => {
  const owner = suspended === 'owner' ? neighbor : target
  const first = sceneWithCommands('a', [
    { kind: 'wait', ms: 900 },
    { kind: 'takeEntity', target },
    { kind: 'suspendEntity', target: owner, ticks: 1000 },
    { kind: 'moveEntity', target, to: { col: 4, row: 8.125, height: 0 }, speed: 'normal' },
    { kind: 'releaseEntity', target },
    { kind: 'giveMoney', delta: 9 },
    { kind: 'wait', ms: 1000 },
  ])
  first.entities = [
    ...(suspended === 'owner'
      ? [{ id: 'target', sprite: 'walker', pos: { col: 4, row: 4, height: 0 } }]
      : []),
    automatic(owner.entity, [
      { kind: 'wait', ms: 300 },
      { kind: 'moveEntity', target, to: { col: 4, row: 12, height: 0 }, speed: 'normal' },
    ]),
  ]
  const { h, unchanged } = await bootAutomaticScene(first)
  const { WorldMotionRuntime } = await import('./world-motion-runtime.js')
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const registrations = vi.spyOn(WorldMotionRuntime.prototype, 'registerMove')
  const rendered = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  await advance(h, () => state().world.money === 59)
  const motion = registrations.mock.contexts.find((value) => value instanceof WorldMotionRuntime)
  if (!(motion instanceof WorldMotionRuntime)) throw new Error('actual move was not registered')
  expect(motion.coordinator.autoSlots.get('target')).toMatchObject({
    activationOwnerId: owner.entity,
    to: { col: 4, row: 12, height: 0 },
  })
  for (let tick = 0; tick < 5; tick++) {
    await h.frame(100)
    await drain()
    expect(state().entities.find((entity) => entity.id === 'target')?.pos.row).toBe(8.125)
    expect(rendered.mock.calls.at(-1)?.[0].entityGait('target')).toBeUndefined()
    expect(motion.hasGait('target')).toBe(false)
  }
  unchanged()
})

test('scene return resumes an automatic walk from the exact departure pose instead of its previous endpoint', async () => {
  const first = sceneWithCommands('a', [
    { kind: 'selectSceneHooks', scene: 'a', selection: { onEnter: { kind: 'disabled' } } },
    { kind: 'wait', ms: 700 },
    { kind: 'loadScene', scene: 'b' },
  ])
  first.entities = [
    automatic('target', [
      { kind: 'moveEntity', target, to: { col: 7, row: 4, height: 0 }, speed: 'slow' },
      { kind: 'giveMoney', delta: 9 },
    ]),
  ]
  const second = sceneWithCommands('b', [
    { kind: 'wait', ms: 2000 },
    { kind: 'loadScene', scene: 'a' },
  ])
  const { h, unchanged } = await bootAutomaticScene(first, { second })
  const { WorldMotionRuntime } = await import('./world-motion-runtime.js')
  const marks = vi.spyOn(WorldMotionRuntime.prototype, 'markGait')
  let departure: { pos: { col: number; row: number; height: number }; facing: string } | undefined
  let departurePhase: number | undefined
  const originalTeardown = WorldMotionRuntime.prototype.teardownScene
  // Observe the old scene immediately before its real teardown, without replacing any behavior.
  const teardown = vi
    .spyOn(WorldMotionRuntime.prototype, 'teardownScene')
    .mockImplementation(function (this: InstanceType<typeof WorldMotionRuntime>, options) {
      if (state().sceneId === 'a') {
        const npc = state().entities.find((entity) => entity.id === 'target')
        if (npc) departure = structuredClone(npc)
        departurePhase = this.gaitPhase('target')
      }
      return originalTeardown.call(this, options)
    })
  await advance(h, () => state().sceneId === 'b')
  expect(departure?.pos.col).toBeGreaterThan(4)
  expect(departure?.pos.col).toBeLessThan(7)
  expect(teardown).toHaveBeenCalled()
  if (!departure || !departurePhase) throw new Error('missing active departure gait')
  await advance(h, () => state().sceneId === 'a')
  expect(state().entities.find((entity) => entity.id === 'target')).toMatchObject(departure)
  const motion = marks.mock.contexts.find((value) => value instanceof WorldMotionRuntime)
  if (!(motion instanceof WorldMotionRuntime)) throw new Error('actual motion owner missing')
  expect(motion.gaitPhase('target')).toBe(departurePhase)
  await advance(h, () => state().world.money === 59)
  expect(state().entities.find((entity) => entity.id === 'target')?.pos).toEqual({
    col: 7,
    row: 4,
    height: 0,
  })
  unchanged()
})
