import * as content from '@type-pal/content'
import { expect, test } from 'vitest'
import { makePayload, makeWorld, restoreFixture, sceneDef } from '../__tests__/restore-fixture.js'
import { digest, hostOptions } from '../__tests__/script-world-fixture.js'
import { ActiveScene } from '../active-scene.js'
import { expectDefined } from '../defined.js'
import { deriveEntityLifecycleGates } from '../entity-lifecycle.js'
import { runtimeSceneView } from '../runtime-project-view.js'
import { ScriptProjectRuntime } from '../runtime-script-project.js'
import { writeOwnEntry } from '../scene-entity-values.js'
import type { SceneRuntimeStates } from '../scene-runtime-state.js'
import { executeScriptHostEffect, resolveEntityPoseTarget } from '../script-host-adapter.js'
import { WorldMotionRuntime } from '../world-motion-runtime.js'
import { MemorySaveStore } from './store.js'

test('scripted remote pose survives saving and entering the target scene', async () => {
  const actor: content.RuntimeEntityDef = {
    id: 'guard',
    sprite: 'sprite.guard',
    pos: { col: 1, row: 1, height: 0 },
    facing: 'right',
  }
  const target = { scene: 'saved-scene', entity: actor.id }
  const unvisited = { scene: 'unvisited-scene', entity: actor.id }
  const source: content.RuntimeSceneDef = {
    ...sceneDef('live-scene'),
    entities: [
      {
        ...actor,
        initialPage: 'first',
        pages: [
          {
            id: 'first',
            label: '告知守卫',
            trigger: 'first',
            triggerActivation: { on: 'interact', range: 1 },
          },
        ],
        behaviors: {
          trigger: {
            first: {
              label: '通知隔壁守卫',
              order: 0,
              flow: {
                kind: 'stages',
                initial: 'initial',
                stages: [
                  {
                    id: 'initial',
                    body: [
                      { kind: 'setEntityFacing', target, facing: 'down' },
                      { kind: 'setEntityFrame', target, frame: 0 },
                      { kind: 'setEntityFrame', target: unvisited, frame: 1 },
                    ],
                  },
                ],
              },
            },
          },
        },
      },
    ],
  }
  const scenes = [
    source,
    { ...sceneDef(target.scene), entities: [actor] },
    { ...sceneDef('other-scene'), entities: [actor] },
    { ...sceneDef(unvisited.scene), entities: [actor] },
  ]
  content.validateRuntimeScenes(scenes)
  const sceneAt = (id: string) => expectDefined(scenes.find((scene) => scene.id === id))
  const lifecycleReferences = content.buildEntityLifecycleReferenceIndex(scenes)
  const world = makeWorld()
  const script = expectDefined(world.script)
  const activeScene = new ActiveScene(runtimeSceneView(source, script), () => {})
  const motion = new WorldMotionRuntime(100)
  motion.setExplicitAnimation(actor.id, 3)
  const frames = new Map([[actor.id, 3]])
  const otherScene = {
    entities: { guard: { facing: 'up', fixedFrame: 2, motion: { explicitAnimation: 2 } } },
    automatic: {},
    actions: [],
    chaseClaims: [],
  } satisfies SceneRuntimeStates[string]
  const sceneRuntimeStates: SceneRuntimeStates = {
    'saved-scene': {
      entities: { guard: { facing: 'left', motion: { gait: { phase: 2, source: 'script' } } } },
      automatic: {},
      actions: [],
      chaseClaims: [],
    },
    'other-scene': structuredClone(otherScene),
  }
  const spriteFrames = Array.from({ length: 12 }, () => ({
    width: 1,
    height: 1,
    pixels: Uint8Array.of(1),
  }))
  const loadedSprite = { frames: spriteFrames, anchorX: 0, anchorY: 1 }
  const oldPosition = { col: 2, row: 1, height: 0 }
  script.entityPos = {
    [target.scene]: { guard: oldPosition },
    'other-scene': { guard: actor.pos },
  }
  const saveStore = new MemorySaveStore({ kind: 'project', projectId: 'audit' })
  const h = restoreFixture(undefined, {
    activeScene,
    world,
    sceneRuntimeStates,
    saveStore,
    getCanonicalScene: async (id: string) => structuredClone(sceneAt(id)),
    getLifecycleReferences: async () => lifecycleReferences,
    sceneResources: { peek: sceneAt },
    spriteCache: {
      load: async () => loadedSprite,
      get: () => loadedSprite,
      prune: () => {},
    },
    motion,
    clearEntityGait: motion.clearGait.bind(motion),
    clearMotionStick: motion.clearStick.bind(motion),
    deriveEntityLifecycleGates,
    lifecycleEntryFor: () => undefined,
    pendingChaseTerminal: new Map(),
    worldPresentation: {
      clearEntityFrames: () => frames.clear(),
      clearPartyPoses: () => {},
      entityFrame: (id: string) => frames.get(id),
      setEntityFrame: (id: string, frame: number) => frames.set(id, frame),
    },
    executeScriptHostEffect,
    resolveEntityPoseTarget,
    writeOwnEntry,
    scriptHost: {},
    autoHost: {},
  })
  h.spritesById['sprite.guard'] = {
    id: 'sprite.guard',
    label: '守卫',
    asset: 'sprite.guard',
    layout: { kind: 'directional', framesPerDir: 3 },
  }
  const runtime = new ScriptProjectRuntime(
    { sharedScripts: {} },
    world,
    digest,
    hostOptions(source, {
      currentSceneId: () => activeScene.scene.id,
      scene: sceneAt,
      lifecycleReferences,
      executeEffect: h.api.executeProjectScriptEffect,
    }),
  )
  h.env.scriptRuntime = runtime
  await h.api.executeProjectScriptEffect(
    { kind: 'setEntityFacing', target: unvisited, facing: 'left' },
    { self: { scene: source.id, entity: actor.id }, timing: 'auto' },
    new AbortController().signal,
  )
  expect(sceneRuntimeStates[unvisited.scene]).toBeUndefined()
  expect(script.entityPos?.[unvisited.scene]).toBeUndefined()
  expect(
    await runtime.runEntityBehavior(source, actor.id, 'trigger', {
      signal: new AbortController().signal,
    }),
  ).toBe(true)
  const saved = h.api.captureCurrentSavePayload()
  expect(saved.sceneRuntime[source.id]?.entities.guard).toEqual({
    facing: 'right',
    fixedFrame: 3,
    motion: { explicitAnimation: 3 },
  })
  expect(saved.sceneRuntime[target.scene]?.entities.guard).toEqual({
    facing: 'down',
    fixedFrame: 0,
    motion: { explicitAnimation: 0 },
  })
  expect(saved.sceneRuntime['other-scene']).toEqual(otherScene)
  expect(saved.world.script?.entityPos?.[target.scene]?.guard).toEqual(oldPosition)
  expect(saved.world.script?.entityPos?.[unvisited.scene]?.guard).toEqual(actor.pos)
  await saveStore.putSlot(
    { slotId: 'quick', kind: 'quick', party: [], mapName: source.id, savedAt: 0 },
    saved,
    new Blob(),
  )
  expect(await h.api.doLoad('quick'), h.toasts.join(' | ')).toBe('loaded')
  expect(activeScene.scene.id).toBe(source.id)
  await h.api.switchScene(target.scene)
  h.api.applyWorldToScene()
  expect(activeScene.scene.entities[0]).toMatchObject({ facing: 'down', pos: oldPosition })
  expect(frames.get(actor.id)).toBe(0)
  expect(motion.explicitAnimation(actor.id)).toBe(0)
  await h.api.switchScene(unvisited.scene)
  h.api.applyWorldToScene()
  expect(activeScene.scene.entities[0]).toMatchObject({ facing: 'right', pos: actor.pos })
  expect(frames.get(actor.id)).toBe(1)
  expect(motion.explicitAnimation(actor.id)).toBe(1)
})

test('scene preflight prepares the restored page cue and the canonical command sound', async () => {
  const actor = {
    id: 'guard',
    sprite: 'sprite.guard',
    pos: { col: 1, row: 1, height: 0 },
    initialPage: 'initial',
    pages: [
      {
        id: 'first',
        label: '首次',
        animation: { sprite: 'sprite.guard', action: 'first', loop: true },
      },
      {
        id: 'initial',
        label: '初始',
        animation: { sprite: 'sprite.guard', action: 'initial', loop: true },
      },
      {
        id: 'restored',
        label: '存档',
        animation: { sprite: 'sprite.guard', action: 'restored', loop: true },
      },
    ],
  } satisfies content.RuntimeEntityDef
  const canonical = {
    ...sceneDef('saved-scene'),
    entities: [actor],
    hooks: {
      onEnter: {
        initial: 'arrival',
        variants: {
          arrival: {
            label: '到达',
            order: 0,
            flow: {
              kind: 'stages',
              initial: 'begin',
              stages: [
                {
                  id: 'begin',
                  entry: { prepare: [], reveal: { kind: 'cut' } },
                  body: [{ kind: 'playSound', asset: 'sound.arrival' }],
                },
              ],
            },
          },
        },
      },
    },
  } satisfies content.RuntimeSceneDef
  content.validateRuntimeScenes([canonical])
  const step = (asset: string): content.SpriteActionDef => ({
    label: asset,
    steps: [{ frame: 0, durationMs: 100, cues: [{ kind: 'sound', asset }] }],
  })
  const [sprite] = content.validateSprites([
    {
      id: 'sprite.guard',
      label: '守卫',
      asset: 'sprite.guard',
      layout: { kind: 'static' },
      poses: {
        first: step('sound.first'),
        initial: step('sound.initial'),
        restored: step('sound.restored'),
      },
    },
  ])
  const payload = makePayload()
  payload.world.script = content.emptyWorldScriptState()
  payload.world.script.behaviors.entities = { 'saved-scene': { guard: { page: 'restored' } } }
  const prepared: string[][] = []
  const frames = [{ width: 1, height: 1, pixels: Uint8Array.of(1) }]
  const h = restoreFixture(payload, {
    getCanonicalScene: async () => structuredClone(canonical),
    sceneResources: { peek: () => canonical },
    spriteCache: {
      load: async () => ({ frames, anchorX: 0, anchorY: 1 }),
      get: () => ({ frames, anchorX: 0, anchorY: 1 }),
      prune: () => {},
    },
    sfx: {
      prepare: async (assets: Iterable<string>) => {
        prepared.push([...assets].sort())
      },
    },
  })
  h.spritesById['sprite.guard'] = expectDefined(sprite)

  const plan = await h.api.prepareSceneSwitch('saved-scene', payload.world)
  expect(plan.pageActions).toMatchObject([{ entity: 'guard', binding: { action: 'restored' } }])
  expect(prepared).toEqual([['sound.arrival', 'sound.restored']])
})
