import type * as content from '@type-pal/content'
import { describe, expect, test, vi } from 'vitest'
import { deferred } from './__tests__/deferred.js'
import { instantiateMainBindings } from './__tests__/main-binding-fixture.js'
import { scenePreparationFixture } from './__tests__/scene-preparation-fixture.js'
import {
  digest,
  hero,
  hostOptions,
  sceneFixture,
  worldFixture,
} from './__tests__/script-world-fixture.js'
import { expectDefined } from './defined.js'
import { ScriptProjectRuntime } from './runtime-script-project.js'
import { ScenePreparer, type SceneSpriteOverride } from './scene-preparer.js'
import type { SceneSwitchDependencies } from './scene-switch-transaction.js'

type Plan = {
  def: content.SceneDef
  dependencies: SceneSwitchDependencies
  onEnterEntry?: content.SceneEntryPresentation
}
interface Api {
  prepareSceneSwitch(
    scene: string,
    world: content.WorldState,
    spawn?: undefined,
    useOverrides?: boolean,
    script?: content.WorldScriptState,
  ): Promise<Plan>
  assertSceneSwitchPlanCurrent(plan: Plan, world: content.WorldState): void
}

function harness() {
  const world = worldFixture(),
    definition = sceneFixture()
  const entered = deferred<void>(),
    assets = deferred<void>(),
    sceneEntered = deferred<void>(),
    sceneReady = deferred<void>()
  let pauseScene = false
  const reads: string[] = []
  const actorSpriteOverrides = new Map<string, SceneSpriteOverride>()
  const loadSprite = vi.fn(async (_asset: string) => ({ frames: [], anchorX: 0, anchorY: 0 }))
  const scenePreparation = new ScenePreparer(
    { hero },
    {
      actorOverrides: () => actorSpriteOverrides,
      canonicalScene: async () => {
        sceneEntered.resolve()
        if (pauseScene) await sceneReady.promise
        return definition
      },
      requireSprite: (id, where) => {
        if (!id) throw new Error(`${where}: missing test sprite`)
        return { id, label: id, asset: `${id}.asset`, layout: { kind: 'static' } }
      },
      map: async (id) => {
        reads.push(id)
        entered.resolve()
        await assets.promise
        return {
          map: { version: 4, width: 2, height: 2, layers: [], collision: [], tilesetRefs: [] },
          tilesets: new Map(),
        }
      },
      palette: async () => ({ colors: [], cycles: [] }),
      loadSprite,
      prepareSounds: async () => {},
      createRenderer: () => undefined,
    },
  )
  const api = instantiateMainBindings<Api>(
    ['prepareSceneSwitch', 'assertSceneSwitchPlanCurrent'],
    [],
    { scenePreparation },
  )
  const runtime = new ScriptProjectRuntime(
    { sharedScripts: {} },
    world,
    digest,
    hostOptions(definition),
  )
  return {
    actorSpriteOverrides,
    loadSprite,
    api,
    world,
    definition,
    runtime,
    entered,
    assets,
    reads,
    sceneEntered,
    sceneReady,
    pauseScene: () => {
      pauseScene = true
    },
  }
}

describe('scene preparation uses the source captured before resource reads', () => {
  test('main wrapper freezes inputs synchronously before yielding to any caller mutation', async () => {
    const f = await scenePreparationFixture()
    const api = instantiateMainBindings<{
      prepareSceneSwitch: typeof f.preparer.prepare
      assertSceneSwitchPlanCurrent: typeof f.preparer.assertCurrent
    }>(['prepareSceneSwitch', 'assertSceneSwitchPlanCurrent'], [], { scenePreparation: f.preparer })
    const pending = api.prepareSceneSwitch('a', f.world)
    try {
      f.world.script!.mapOverride = { a: 'map-extra-0' }
      f.world.script!.followers = ['other']
      const plan = await pending
      expect(f.readCalls).toContain('map:map-a')
      expect(f.readCalls).not.toContain('map:map-extra-0')
      expect(plan.dependencies.followers).toEqual([])
      expect(() => api.assertSceneSwitchPlanCurrent(plan, f.world)).toThrow(/预检依赖已变化/)
      f.assertInputs()
    } finally {
      await pending.catch(() => undefined)
    }
  })

  test.each([
    'use',
    'disabled',
  ] as const)('canonical onEnter %s during map await invalidates the actual main plan', async (kind) => {
    const h = harness()
    const preparing = h.api.prepareSceneSwitch('target', h.world)
    await h.entered.promise
    await h.runtime.runCommands(
      [
        {
          kind: 'selectSceneHooks',
          scene: 'target',
          selection: { onEnter: kind === 'use' ? { kind, value: 'after' } : { kind } },
        },
      ],
      { signal: new AbortController().signal },
    )
    h.assets.resolve()
    const plan = await preparing
    expect(plan.onEnterEntry?.reveal.kind).toBe('fade')
    expect(() => h.api.assertSceneSwitchPlanCurrent(plan, h.world)).toThrow(/预检依赖已变化/)
  })

  test('entity page selection invalidates the prepared page/trigger view', async () => {
    const h = harness()
    const preparing = h.api.prepareSceneSwitch('target', h.world)
    await h.entered.promise
    await h.runtime.runCommands(
      [
        {
          kind: 'selectEntityPage',
          target: { scene: 'target', entity: 'entity' },
          selection: { kind: 'use', value: 'second' },
        },
      ],
      { signal: new AbortController().signal },
    )
    h.assets.resolve()
    const plan = await preparing
    expect(plan.def.entities[0]?.pages?.[0]?.trigger?.on).toBe('interact')
    expect(() => h.api.assertSceneSwitchPlanCurrent(plan, h.world)).toThrow(/预检依赖已变化/)
  })

  test.each([
    'before',
    'after',
  ] as const)('%s hook step changes invalidate entry prepared at that cursor', async (kind) => {
    const h = harness()
    if (kind === 'after')
      await h.runtime.runCommands(
        [
          {
            kind: 'selectSceneHooks',
            scene: 'target',
            selection: { onEnter: { kind: 'use', value: 'after' } },
          },
        ],
        { signal: new AbortController().signal },
      )
    const preparing = h.api.prepareSceneSwitch('target', h.world)
    await h.entered.promise
    const hookScene: content.BaseSceneDef = {
      id: h.definition.id,
      mapId: h.definition.mapId,
      entry: h.definition.entry,
      entities: [],
      hooks: {
        onEnter: {
          initial: kind,
          variants: {
            [kind]: {
              label: kind,
              order: 0,
              flow: {
                kind: 'stages',
                initial: 'one',
                stages: [
                  { id: 'one', body: [] },
                  { id: 'two', body: [] },
                ],
              },
            },
          },
        },
      },
    }
    try {
      const script = expectDefined(h.world.script)
      const { lease } = expectDefined(
        h.runtime.coordinator.beginSceneHook(script, hookScene, 'onEnter'),
      )
      try {
        await lease.reachSafePoint({ kind: 'stage', stage: 'two' })
      } finally {
        lease.close()
      }
    } finally {
      h.assets.resolve()
    }
    const plan = await preparing
    expect(plan.onEnterEntry?.reveal.kind).toBe(kind === 'before' ? 'fade' : 'cut')
    expect(() => h.api.assertSceneSwitchPlanCurrent(plan, h.world)).toThrow(/预检依赖已变化/)
  })

  test('first scene IO await cannot mix later live hook/map/follower changes into the frozen plan', async () => {
    const h = harness()
    h.pauseScene()
    const preparing = h.api.prepareSceneSwitch('target', h.world)
    await h.sceneEntered.promise
    h.world.script!.mapOverride = { target: 'map.changed' }
    h.world.script!.followers = ['sprite.follower']
    await h.runtime.runCommands(
      [
        {
          kind: 'selectSceneHooks',
          scene: 'target',
          selection: { onEnter: { kind: 'use', value: 'after' } },
        },
      ],
      { signal: new AbortController().signal },
    )
    h.sceneReady.resolve()
    h.assets.resolve()
    const plan = await preparing
    expect(h.reads).toEqual(['map.old'])
    expect(plan.onEnterEntry?.reveal.kind).toBe('fade')
    expect(() => h.api.assertSceneSwitchPlanCurrent(plan, h.world)).toThrow(/预检依赖已变化/)
  })

  test('unrelated money/flags/other scene state and same effective selection do not invalidate', async () => {
    const h = harness()
    const preparing = h.api.prepareSceneSwitch('target', h.world)
    await h.entered.promise
    h.world.money++
    h.world.script!.flags.unrelated = true
    h.world.script!.behaviors.scenes = {
      elsewhere: { onEnter: { selection: { kind: 'disabled' } } },
    }
    await h.runtime.runCommands(
      [
        {
          kind: 'selectSceneHooks',
          scene: 'target',
          selection: { onEnter: { kind: 'use', value: 'before' } },
        },
      ],
      { signal: new AbortController().signal },
    )
    h.assets.resolve()
    const plan = await preparing
    expect(() => h.api.assertSceneSwitchPlanCurrent(plan, h.world)).not.toThrow()
  })

  test('an explicit candidate script is the source for preparation and its dependency footprint', async () => {
    const h = harness(),
      candidate = structuredClone(h.world)
    candidate.script!.mapOverride = { target: 'map.saved' }
    candidate.script!.behaviors.scenes = {
      target: { onEnter: { selection: { kind: 'disabled' } } },
    }
    const preparing = h.api.prepareSceneSwitch(
      'target',
      h.world,
      undefined,
      false,
      candidate.script,
    )
    h.assets.resolve()
    const plan = await preparing
    expect(h.reads).toEqual(['map.saved'])
    expect(plan.onEnterEntry).toBeUndefined()
    expect(() => h.api.assertSceneSwitchPlanCurrent(plan, candidate)).not.toThrow()
    expect(h.world.script?.mapOverride).toBeUndefined()
  })

  test('actor override definitions are frozen before the first scene await', async () => {
    const h = harness()
    const override: SceneSpriteOverride = {
      def: {
        id: 'sprite.old',
        label: 'Old sprite',
        asset: 'asset.old',
        layout: { kind: 'static' },
      },
      frames: { frames: [], anchorX: 0, anchorY: 0 },
    }
    h.actorSpriteOverrides.set('hero', override)
    h.pauseScene()
    const preparing = h.api.prepareSceneSwitch('target', h.world)
    await h.sceneEntered.promise
    override.def.asset = 'asset.changed'
    h.sceneReady.resolve()
    h.assets.resolve()
    const plan = await preparing
    expect(h.loadSprite.mock.calls.map(([asset]) => asset)).toEqual(['asset.old'])
    expect(() => h.api.assertSceneSwitchPlanCurrent(plan, h.world)).toThrow(/预检依赖已变化/)
  })

  test('world without a script prepares inherited bindings without mutating that world', async () => {
    const h = harness()
    delete h.world.script
    const worldBefore = structuredClone(h.world)
    h.assets.resolve()
    const plan = await h.api.prepareSceneSwitch('target', h.world)
    expect(plan.onEnterEntry?.reveal.kind).toBe('fade')
    expect(() => h.api.assertSceneSwitchPlanCurrent(plan, h.world)).not.toThrow()
    expect(h.world).toStrictEqual(worldBefore)
  })
})
