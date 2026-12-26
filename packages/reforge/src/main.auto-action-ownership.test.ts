// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import {
  automatic,
  bootAutomaticScene,
  neighbor,
  target,
} from './__tests__/runtime-shell/automatic-scene.js'
import { drain, key } from './__tests__/runtime-shell/driver.js'
import { sceneWithCommands, shellScene } from './__tests__/runtime-shell/project.js'
import { saveInFlight } from './__tests__/runtime-shell/quick-restore.js'
import { advance, state } from './__tests__/runtime-shell/scenarios.js'
import { interactiveWalker } from './__tests__/runtime-shell/scene-entry.js'

test('an already playing automatic action keeps its exact phase while its target is held and resumes after release', async () => {
  const first = sceneWithCommands('a', [
    { kind: 'wait', ms: 400 },
    { kind: 'takeEntity', target },
    { kind: 'giveMoney', delta: 9 },
    { kind: 'wait', ms: 1000 },
    { kind: 'releaseEntity', target },
  ])
  first.entities = [
    automatic('target', [
      { kind: 'wait', ms: 100 },
      {
        kind: 'playEntityAction',
        target,
        sprite: 'walker',
        action: 'gesture',
        loop: false,
        wait: true,
      },
      { kind: 'giveMoney', delta: 7 },
    ]),
    automatic('neighbor', [
      { kind: 'wait', ms: 700 },
      { kind: 'giveMoney', delta: 11 },
    ]),
  ]
  const { h, unchanged } = await bootAutomaticScene(first)
  const { EntityActionPlayer } = await import('./entity-action-player.js')
  const actionFrame = vi.spyOn(EntityActionPlayer.prototype, 'frame')
  const targetFrames = () =>
    actionFrame.mock.calls.flatMap((args, index) =>
      args[0] === 'target' ? [actionFrame.mock.results[index]?.value] : [],
    )
  await advance(h, () => state().world.money === 59)
  await h.frame(100)
  await drain()
  const player = actionFrame.mock.contexts.at(-1)
  if (!(player instanceof EntityActionPlayer)) throw new Error('missing action player')
  const phase = () => player.capture().find((track) => track.entity === target.entity)?.override
  const held = phase()
  expect(held).toMatchObject({ source: 'automatic', stepIndex: 0, awaited: true })
  expect(held?.elapsedInStepMs).toBeGreaterThan(0)
  const frameAtTake = targetFrames().at(-1)
  expect(frameAtTake).toBe(2)
  for (let turn = 0; turn < 7; turn++) {
    await h.frame(100)
    await drain()
    expect(phase()).toEqual(held)
  }
  expect(state().script.running).toBe(true)
  expect(state().world.money).toBe(70)
  expect(targetFrames().at(-1)).toBe(frameAtTake)
  await advance(h, () => !state().script.running && state().world.money === 77)
  expect(phase()).toBeUndefined()
  unchanged()
})

test('a taken target pauses only its automatic page action while another page continues', async () => {
  const first = sceneWithCommands('a', [
    { kind: 'takeEntity', target },
    { kind: 'wait', ms: 1400 },
    { kind: 'releaseEntity', target },
    { kind: 'giveMoney', delta: 9 },
  ])
  first.entities = [target, neighbor].map((address) => ({
    id: address.entity,
    sprite: 'walker',
    pos: { col: address.entity === 'target' ? 4 : 6, row: 4, height: 0 },
    pages: [
      {
        id: 'normal',
        label: 'Normal',
        animation: { sprite: 'walker', action: 'gesture', loop: true },
      },
    ],
    initialPage: 'normal',
  }))
  const { h, unchanged } = await bootAutomaticScene(first)
  const { EntityActionPlayer } = await import('./entity-action-player.js')
  const frames = vi.spyOn(EntityActionPlayer.prototype, 'frame')
  for (let turn = 0; turn < 7; turn++) {
    await h.frame(100)
    await drain()
  }
  const lastFrame = (id: string) =>
    frames.mock.calls
      .flatMap((args, index) => (args[0] === id ? [frames.mock.results[index]?.value] : []))
      .at(-1)
  expect(state().script.running).toBe(true)
  expect(lastFrame('target')).toBe(2)
  expect(lastFrame('neighbor')).toBe(3)
  await advance(h, () => state().world.money === 59)
  for (let turn = 0; turn < 6; turn++) {
    await h.frame(100)
    await drain()
  }
  expect(lastFrame('target')).toBe(3)
  unchanged()
})

test('a foreground awaited action still finishes on a target it has explicitly taken', async () => {
  const first = sceneWithCommands('a', [
    { kind: 'takeEntity', target },
    {
      kind: 'playEntityAction',
      target,
      sprite: 'walker',
      action: 'gesture',
      loop: false,
      wait: true,
    },
    { kind: 'giveMoney', delta: 9 },
  ])
  first.entities = [{ id: 'target', sprite: 'walker', pos: { col: 4, row: 4, height: 0 } }]
  const { h, unchanged } = await bootAutomaticScene(first)
  await advance(h, () => !state().script.running && state().world.money === 59)
  unchanged()
})

test('a foreground action with the same binding replaces a paused automatic waiter and still completes', async () => {
  const first = sceneWithCommands('a', [
    { kind: 'wait', ms: 400 },
    { kind: 'takeEntity', target },
    {
      kind: 'playEntityAction',
      target,
      sprite: 'walker',
      action: 'gesture',
      loop: false,
      wait: true,
    },
    { kind: 'giveMoney', delta: 9 },
    { kind: 'releaseEntity', target },
  ])
  first.entities = [
    automatic('target', [
      {
        kind: 'playEntityAction',
        target,
        sprite: 'walker',
        action: 'gesture',
        loop: false,
        wait: true,
      },
      { kind: 'giveMoney', delta: 7 },
    ]),
  ]
  const { h, unchanged } = await bootAutomaticScene(first)
  for (let turn = 0; turn < 8; turn++) {
    await h.frame(100)
    await drain()
  }
  expect(state().script.running).toBe(true)
  expect(state().world.money).toBe(50)
  await advance(h, () => !state().script.running && state().world.money === 66)
  unchanged()
})

test('an action timeline pauses outside its scene and resumes without replaying its prefix', async () => {
  const first = sceneWithCommands('a', [
    { kind: 'selectSceneHooks', scene: 'a', selection: { onEnter: { kind: 'disabled' } } },
    { kind: 'wait', ms: 700 },
    { kind: 'loadScene', scene: 'b' },
  ])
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
      { kind: 'giveMoney', delta: 9 },
    ]),
  ]
  const second = sceneWithCommands('b', [
    { kind: 'wait', ms: 2000 },
    { kind: 'loadScene', scene: 'a' },
  ])
  const { h, unchanged } = await bootAutomaticScene(first, { second })
  const { EntityActionPlayer } = await import('./entity-action-player.js')
  const { WorldMotionRuntime } = await import('./world-motion-runtime.js')
  const observations = vi.spyOn(EntityActionPlayer.prototype, 'frame')
  await h.frame(1)
  await drain()
  const actions = observations.mock.contexts.find((value) => value instanceof EntityActionPlayer)
  if (!(actions instanceof EntityActionPlayer)) throw new Error('actual action player missing')
  let departure: ReturnType<typeof actions.capture> | undefined
  const teardown = WorldMotionRuntime.prototype.teardownScene
  vi.spyOn(WorldMotionRuntime.prototype, 'teardownScene').mockImplementation(function (
    this: InstanceType<typeof WorldMotionRuntime>,
    options,
  ) {
    if (state().sceneId === 'a') {
      departure = actions.capture()
    }
    return teardown.call(this, options)
  })
  await advance(h, () => state().sceneId === 'b')
  if (!departure) throw new Error('scene teardown was not observed')
  expect(departure[0]?.override?.binding).toEqual({
    sprite: 'walker',
    action: 'gesture',
    loop: true,
  })
  await advance(h, () => state().sceneId === 'a')
  expect(actions.capture()).toEqual(departure)
  expect(state().world.money).toBe(59)
  await h.frame(100)
  await drain()
  expect(actions.capture()).not.toEqual(departure)
  expect(state().world.money).toBe(59)
  unchanged()
})

test.each([
  'live',
  'restore-completed',
  'restore-waiting',
] as const)('disabling a completed automatic owner cancels its cross-entity background action (%s)', async (boundary) => {
  const first = shellScene('a')
  first.entities = [
    { id: 'target', sprite: 'walker', pos: { col: 4, row: 4, height: 0 } },
    automatic('caller', [
      {
        kind: 'playEntityAction',
        target,
        sprite: 'walker',
        action: 'gesture',
        loop: true,
        wait: false,
      },
      { kind: 'giveMoney', delta: 9 },
      { kind: 'wait', ms: 1000 },
      { kind: 'giveMoney', delta: 7 },
    ]),
    interactiveWalker('switch', 2, [
      {
        kind: 'selectEntityBehavior',
        target: { scene: 'a', entity: 'caller' },
        channel: 'auto',
        selection: { kind: 'disabled' },
      },
      { kind: 'giveMoney', delta: 3 },
    ]),
  ]
  const { h, unchanged } = await bootAutomaticScene(first)
  const { EntityActionPlayer } = await import('./entity-action-player.js')
  const observations = vi.spyOn(EntityActionPlayer.prototype, 'frame')
  await advance(h, () => state().world.money === 59)
  await h.frame(1)
  await drain()
  const actions = observations.mock.contexts.find((value) => value instanceof EntityActionPlayer)
  if (!(actions instanceof EntityActionPlayer)) throw new Error('actual action player missing')
  expect(actions.hasOverride('target')).toBe(true)
  if (boundary === 'restore-waiting') {
    const { saved } = await saveInFlight(h)
    expect(saved.sceneRuntime.a?.automatic.caller?.wait?.kind).toBe('command')
    await advance(h, () => state().world.money === 66)
    await key(h, 'F9', 1)
    await advance(h, () => state().world.money === 59)
    expect(actions.hasOverride('target')).toBe(true)
  }
  await advance(h, () => state().world.money === 66)
  expect(state().world.script?.behaviors.entities?.a?.caller?.auto?.cursor?.at.kind).toBe(
    'completed',
  )
  if (boundary === 'restore-completed') {
    await saveInFlight(h)
    await key(h, 'Enter', 1)
    await advance(h, () => state().world.money === 69)
    expect(actions.hasOverride('target')).toBe(false)
    await key(h, 'F9', 1)
    await advance(h, () => state().world.money === 66)
    expect(actions.hasOverride('target')).toBe(true)
    expect(state().world.script?.behaviors.entities?.a?.caller?.auto?.cursor?.at.kind).toBe(
      'completed',
    )
  }
  await key(h, 'Enter', 1)
  await advance(h, () => state().world.money === 69)
  expect(actions.hasOverride('target')).toBe(false)
  unchanged()
})

test('restoring a fulfilled automatic action does not clear a newer foreground fixed frame', async () => {
  const first = sceneWithCommands('a', [
    { kind: 'selectSceneHooks', scene: 'a', selection: { onEnter: { kind: 'disabled' } } },
    { kind: 'wait', ms: 300 },
    { kind: 'takeEntity', target },
    { kind: 'stopEntityAction', target, reset: false },
    { kind: 'setEntityFrame', target, frame: 4 },
    { kind: 'loadScene', scene: 'b' },
  ])
  first.entities = [
    automatic('target', [
      {
        kind: 'playEntityAction',
        target,
        sprite: 'walker',
        action: 'gesture',
        loop: false,
        wait: true,
      },
      { kind: 'giveMoney', delta: 9 },
    ]),
  ]
  const second = sceneWithCommands('b', [
    { kind: 'wait', ms: 1000 },
    { kind: 'loadScene', scene: 'a' },
  ])
  const { h, unchanged } = await bootAutomaticScene(first, { second })
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const renders = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  await h.frame(1)
  await drain()
  const presentation = renders.mock.contexts.find(
    (value) => value instanceof WorldScenePresentation,
  )
  if (!(presentation instanceof WorldScenePresentation))
    throw new Error('actual presentation missing')
  await advance(h, () => state().sceneId === 'b')
  expect(state().world.money).toBe(50)
  await advance(h, () => state().sceneId === 'a')
  expect(presentation.entityFrame('target')).toBe(4)
  await advance(h, () => state().world.money === 59)
  expect(presentation.entityFrame('target')).toBe(4)
  unchanged()
})

test.each([
  'hideEntity',
  'removeEntity',
] as const)('inactive %s preserves or removes a different owner’s background animation on the target', async (kind) => {
  const first = sceneWithCommands('a', [
    { kind: 'selectSceneHooks', scene: 'a', selection: { onEnter: { kind: 'disabled' } } },
    { kind: 'wait', ms: 700 },
    { kind: 'loadScene', scene: 'b' },
  ])
  first.entities = [
    { id: 'target', sprite: 'walker', pos: { col: 4, row: 4, height: 0 } },
    automatic('caller', [
      {
        kind: 'playEntityAction',
        target,
        sprite: 'walker',
        action: 'gesture',
        loop: true,
        wait: false,
      },
    ]),
  ]
  const second = sceneWithCommands('b', [
    kind === 'hideEntity' ? { kind, target, ticks: 1000 } : { kind, target },
    { kind: 'wait', ms: 1000 },
    { kind: 'loadScene', scene: 'a' },
  ])
  const { h, unchanged } = await bootAutomaticScene(first, { second })
  const { EntityActionPlayer } = await import('./entity-action-player.js')
  const observations = vi.spyOn(EntityActionPlayer.prototype, 'frame')
  await h.frame(1)
  await drain()
  const actions = observations.mock.contexts.find((value) => value instanceof EntityActionPlayer)
  if (!(actions instanceof EntityActionPlayer)) throw new Error('actual action player missing')
  await advance(h, () => state().sceneId === 'b')
  await advance(h, () => state().sceneId === 'a')
  const atReturn = actions.capture()
  expect(actions.hasOverride('target')).toBe(kind === 'hideEntity')
  expect(state().entities.find((entity) => entity.id === 'target')?.hidden).toBe(true)
  for (let i = 0; i < 3; i++) {
    await h.frame(100)
    await drain()
  }
  expect(actions.capture()).toEqual(atReturn)
  unchanged()
})

test('an open world menu suspends an automatic wait until control returns', async () => {
  const first = shellScene('a')
  first.entities = [
    automatic('target', [
      { kind: 'wait', ms: 400 },
      { kind: 'giveMoney', delta: 9 },
    ]),
  ]
  const { h } = await bootAutomaticScene(first)
  await h.frame(100)
  await key(h, 'Escape')
  expect(state().renderDebug.menuActive).toBe(true)
  for (let i = 0; i < 6; i++) await h.frame(100)
  expect(state().world.money).toBe(50)
  await key(h, 'Escape')
  expect(state().renderDebug.menuActive).toBe(false)
  await advance(h, () => state().world.money === 59)
})
