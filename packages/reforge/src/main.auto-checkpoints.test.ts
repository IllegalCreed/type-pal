// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { automatic, bootAutomaticScene, target } from './__tests__/runtime-shell/automatic-scene.js'
import { chromePng } from './__tests__/runtime-shell/dom-host.js'
import { drain, key } from './__tests__/runtime-shell/driver.js'
import { sceneWithCommands, shellScene } from './__tests__/runtime-shell/project.js'
import { quickRestoreAfterStep, saveInFlight } from './__tests__/runtime-shell/quick-restore.js'
import { advance, state } from './__tests__/runtime-shell/scenarios.js'
import { interactiveWalker, sceneWithEntry } from './__tests__/runtime-shell/scene-entry.js'
import { assertCurrentSaveStructure } from './save/current-structure.js'
import { IndexedDbSaveStore } from './save/store.js'

test('debug scene teardown captures an unfinished automatic wait before clearing timers', async () => {
  const first = shellScene('a')
  first.entities = [
    automatic('target', [
      { kind: 'wait', ms: 1300 },
      { kind: 'giveMoney', delta: 7 },
    ]),
  ]
  const { h, unchanged } = await bootAutomaticScene(first, { second: shellScene('b') })
  await h.frame(100)
  await h.frame(100)
  await key(h, ']', 1)
  await vi.waitFor(() => expect(state().sceneId).toBe('b'))
  await key(h, '[', 1)
  await vi.waitFor(() => expect(state().sceneId).toBe('a'))
  for (let turn = 0; turn < 5; turn++) {
    await h.frame(100)
    await drain()
  }
  expect(state().world.money).toBe(50)
  await advance(h, () => state().world.money === 57)
  unchanged()
})

test('restoring the same scene invalidates the old held automatic activation before its pose can write', async () => {
  const first = shellScene('a')
  first.entities = [
    automatic('target', [
      { kind: 'wait', ms: 500 },
      { kind: 'giveMoney', delta: 7 },
      { kind: 'setEntityFrame', target, frame: 1 },
      { kind: 'giveMoney', delta: 9 },
    ]),
    interactiveWalker('switch', 2, [
      { kind: 'takeEntity', target },
      { kind: 'setFlag', flag: 'before-reload', value: true },
      { kind: 'wait', ms: 1000 },
      { kind: 'loadLastSave' },
    ]),
  ]
  const { h, unchanged } = await bootAutomaticScene(first)
  const { store, saved } = await saveInFlight(h)
  expect(saved.world.money).toBe(50)
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const frames = vi.spyOn(WorldScenePresentation.prototype, 'setEntityFrame')
  await key(h, 'Enter', 1)
  for (let turn = 0; turn < 6; turn++) {
    await h.frame(100)
    await drain()
  }
  expect(state().world.money).toBe(50)
  expect(state().script.running).toBe(true)
  expect(state().world.script?.flags['before-reload']).toBe(true)
  expect(frames).not.toHaveBeenCalled()
  await advance(h, () => !state().script.running && state().world.money === 66)
  expect(state().sceneId).toBe('a')
  expect(frames.mock.calls).toEqual([['target', 1]])
  expect(state().world.script?.flags['before-reload']).toBeUndefined()
  expect((await store.getPayload('quick'))?.world.money).toBe(50)
  unchanged()
})

test('F5/F9 preserves a completed NPC facing and fixed pose, including an NPC without automatic behavior', async () => {
  const first = sceneWithCommands('a', [
    { kind: 'setEntityFacing', target, facing: 'left' },
    { kind: 'setEntityFrame', target, frame: 2 },
  ])
  first.entities = [
    { id: 'target', sprite: 'walker', pos: { col: 4, row: 4, height: 0 }, facing: 'down' },
  ]
  const { h, unchanged } = await bootAutomaticScene(first)
  await advance(h, () => !state().script.running)
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const frames = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  await h.frame(1)
  await drain()
  const presentation = frames.mock.contexts.find((value) => value instanceof WorldScenePresentation)
  if (!(presentation instanceof WorldScenePresentation))
    throw new Error('actual presentation missing')
  expect(state().entities.find((entity) => entity.id === 'target')?.facing).toBe('left')
  expect(presentation.entityFrame('target')).toBe(2)
  const restored = await quickRestoreAfterStep(h)
  expect(restored.position.pos).toEqual(state().player.pos)
  expect(state().entities.find((entity) => entity.id === 'target')?.facing).toBe('left')
  expect(presentation.entityFrame('target')).toBe(2)
  unchanged()
})

test('F9 resumes a slow automatic walk at its saved gait and consumes the saved rest before its next step', async () => {
  const first = shellScene('a')
  first.entities = [
    automatic('target', [
      { kind: 'moveEntity', target, to: { col: 7, row: 4, height: 0 }, speed: 'slow' },
      { kind: 'giveMoney', delta: 9 },
    ]),
  ]
  const { h, unchanged } = await bootAutomaticScene(first)
  const { WorldMotionRuntime } = await import('./world-motion-runtime.js')
  const marks = vi.spyOn(WorldMotionRuntime.prototype, 'markGait')
  await advance(h, () => state().entities.find((entity) => entity.id === 'target')?.pos.col === 4.5)
  const { saved } = await saveInFlight(h)
  expect(saved.world.script?.entityPos?.a?.target).toEqual({ col: 4.5, row: 4, height: 0 })
  const motion = marks.mock.contexts.find((value) => value instanceof WorldMotionRuntime)
  if (!(motion instanceof WorldMotionRuntime)) throw new Error('actual motion owner missing')
  const phase = motion.gaitPhase('target')
  expect(phase).toBe(2)
  await advance(h, () => state().world.money === 59)
  await key(h, 'F9', 1)
  await advance(h, () => state().world.money === 50)
  expect(state().entities.find((entity) => entity.id === 'target')?.pos.col).toBe(4.5)
  expect(motion.gaitPhase('target')).toBe(phase)
  await drain()
  await h.frame(100)
  await drain()
  expect(state().entities.find((entity) => entity.id === 'target')?.pos.col).toBe(4.5)
  expect(motion.gaitPhase('target')).toBe(phase)
  await h.frame(100)
  await drain()
  expect(state().entities.find((entity) => entity.id === 'target')?.pos.col).toBe(4.75)
  expect(motion.gaitPhase('target')).toBe(3)
  await advance(h, () => state().world.money === 59)
  unchanged()
})

test('F5/F9 resumes an awaited action at its exact timeline position, not its first frame', async () => {
  const first = shellScene('a')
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
  const { h, unchanged } = await bootAutomaticScene(first)
  const { EntityActionPlayer } = await import('./entity-action-player.js')
  const observations = vi.spyOn(EntityActionPlayer.prototype, 'frame')
  await h.frame(100)
  await drain()
  const actions = observations.mock.contexts.find((value) => value instanceof EntityActionPlayer)
  if (!(actions instanceof EntityActionPlayer)) throw new Error('actual action player missing')
  await advance(h, () => actions.frame('target') === 3)
  await saveInFlight(h)
  const atSave = actions.capture()
  expect(atSave[0]?.override?.stepIndex).toBe(1)
  await advance(h, () => state().world.money === 59)
  await key(h, 'F9', 1)
  await advance(h, () => state().world.money === 50)
  expect(actions.capture()).toEqual(atSave)
  await advance(h, () => state().world.money === 59)
  expect(actions.hasOverride('target')).toBe(false)
  unchanged()
})

test.each([
  'original',
  'reordered',
])('F9 consumes only the saved remainder of an automatic wait (%s cursor fields)', async (order) => {
  // An entity may legally be named __proto__. Its wait must be an own entry in the stored JSON.
  const id = '__proto__'
  const first = shellScene('a')
  first.entities = [
    automatic(id, [
      { kind: 'wait', ms: 1000 },
      { kind: 'giveMoney', delta: 9 },
    ]),
  ]
  const { h, unchanged } = await bootAutomaticScene(first)
  for (let i = 0; i < 4; i++) {
    await h.frame(100)
    await drain()
  }
  const { store, saved } = await saveInFlight(h)
  const automaticState = saved.sceneRuntime.a?.automatic
  expect(Object.keys(automaticState ?? {})).toEqual([id])
  const wait = automaticState?.[id]?.wait
  expect(wait?.kind).toBe('command')
  expect(wait?.durationMs).toBe(1000)
  if (!wait) throw new Error('wait was not captured')
  expect(wait.remainingMs).toBeLessThan(1000)
  expect(wait.remainingMs).toBeGreaterThan(1)
  if (order === 'reordered') {
    const meta = (await store.listMeta()).find((row) => row.slotId === 'quick')
    const thumbnail = await store.getThumb('quick')
    const restored = automaticState?.[id]
    if (!meta || !thumbnail || !restored) throw new Error('quick slot incomplete')
    const before = restored.cursor
    if (!before.resume) throw new Error('automatic wait should have a resume point')
    restored.cursor = { resume: before.resume, at: before.at, behavior: before.behavior }
    expect(JSON.stringify(restored.cursor)).not.toBe(JSON.stringify(before))
    expect(restored.cursor).toEqual(before)
    await store.putSlot(meta, saved, thumbnail)
  }
  await advance(h, () => state().world.money === 59)
  await key(h, 'F9', 1)
  await advance(h, () => state().world.money === 50)
  await drain()
  await h.settleIO()
  let remaining = wait.remainingMs
  while (remaining > 1) {
    const dt = Math.min(100, remaining - 1)
    await h.frame(dt)
    await drain()
    remaining -= dt
    expect(state().world.money).toBe(50)
  }
  await h.frame(1)
  await drain()
  await h.settleIO()
  await drain()
  expect(state().world.money).toBe(59)
  unchanged()
})

test('saving as a background action is installed records the next leaf, so restore never installs it twice', async () => {
  const first = shellScene('a')
  first.entities = [
    automatic('target', [
      { kind: 'wait', ms: 300 },
      {
        kind: 'playEntityAction',
        target,
        sprite: 'walker',
        action: 'gesture',
        loop: false,
        wait: false,
      },
      { kind: 'giveMoney', delta: 9 },
    ]),
  ]
  const { h, unchanged } = await bootAutomaticScene(first)
  const { EntityActionPlayer } = await import('./entity-action-player.js')
  const original = EntityActionPlayer.prototype.play
  let snapshot: Promise<unknown> | undefined
  // Observe installation by the real host and request the public save barrier at that exact
  // boundary. The original player/runner remain in control; no continuation is fabricated.
  const play = vi.spyOn(EntityActionPlayer.prototype, 'play').mockImplementation(function (
    this: InstanceType<typeof EntityActionPlayer>,
    ...args
  ) {
    const pending = original.apply(this, args)
    if (!snapshot) {
      const hooks: unknown = Reflect.get(window, '__tpE2e')
      if (
        !hooks ||
        typeof hooks !== 'object' ||
        !('dumpSave' in hooks) ||
        typeof hooks.dumpSave !== 'function'
      )
        throw new Error('public checkpoint export missing')
      snapshot = Promise.resolve(hooks.dumpSave())
    }
    return pending
  })
  await advance(h, () => snapshot !== undefined)
  const saved = await snapshot
  assertCurrentSaveStructure(saved)
  expect(saved.sceneRuntime.a?.actions[0]?.override?.awaited).toBe(false)
  expect(saved.world.script?.behaviors.entities?.a?.target?.auto?.cursor?.resume?.frames).toEqual([
    { index: 2 },
  ])
  expect(saved.world.money).toBe(50)
  const store = new IndexedDbSaveStore({ kind: 'project', projectId: 'shell-project' })
  await store.putSlot(
    { slotId: 'quick', kind: 'quick', party: [], mapName: 'a', savedAt: 0 },
    saved,
    new Blob([chromePng().slice().buffer], { type: 'image/png' }),
  )
  await advance(h, () => state().world.money === 59)
  const { ActiveScene } = await import('./active-scene.js')
  const commits = vi.spyOn(ActiveScene.prototype, 'commit')
  await key(h, 'F9', 1)
  await advance(h, () => commits.mock.calls.length === 1)
  await advance(h, () => state().world.money === 59)
  expect(play).toHaveBeenCalledTimes(1)
  unchanged()
})

test('a resumed patrol holds its current gait throughout a scripted entry and advances on the next scheduled step', async () => {
  const first = sceneWithEntry('a', { kind: 'fade', outMs: 200, inMs: 500 }, [])
  first.entities = [
    automatic('target', [
      { kind: 'moveEntity', target, to: { col: 10, row: 4, height: 0 }, speed: 'slow' },
      { kind: 'giveMoney', delta: 9 },
    ]),
    interactiveWalker('leave', 2, [{ kind: 'loadScene', scene: 'b' }]),
  ]
  const second = shellScene('b')
  second.entry = structuredClone(first.entry)
  second.entities = [interactiveWalker('return', 2, [{ kind: 'loadScene', scene: 'a' }])]
  const { h, unchanged } = await bootAutomaticScene(first, { second })
  const { WorldMotionRuntime } = await import('./world-motion-runtime.js')
  const marks = vi.spyOn(WorldMotionRuntime.prototype, 'markGait')
  const col = () => state().entities.find((e) => e.id === 'target')?.pos.col
  await advance(h, () => col() === 4.5)
  const motion = marks.mock.contexts.find((value) => value instanceof WorldMotionRuntime)
  if (!(motion instanceof WorldMotionRuntime)) throw new Error('missing patrol motion owner')
  await key(h, 'Enter', 1)
  await advance(h, () => state().sceneId === 'b' && !state().script.running)
  const saved = state().world.script?.entityPos?.a?.target
  if (!saved) throw new Error('missing inactive patrol position')
  await key(h, 'Enter', 1)
  await advance(h, () => state().sceneId === 'a')
  // The ordinary exit can include a further patrol step during the fade.
  // Each committed slow step is 1/4 of a tile, starting at column 4.
  const position = saved.col
  const phase = (position - 4) * 4
  expect(phase).toBeGreaterThanOrEqual(2)
  expect(col()).toBe(position)
  let revealed = false
  await advance(h, () => {
    if (col() !== position) return true
    const fade = state().renderDebug.fadeBlack
    if (fade > 0 && fade < 1) revealed = true
    expect(motion.gaitPhase('target')).toBe(phase)
    return false
  })
  expect(revealed).toBe(true)
  expect(col()).toBe(position + 0.25)
  expect(motion.gaitPhase('target')).toBe(phase + 1)
  await advance(h, () => state().world.money === 59)
  unchanged()
})
