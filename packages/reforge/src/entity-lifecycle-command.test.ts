import {
  buildEntityLifecycleReferenceIndex,
  type EntityAddress,
  type EntityLifecycleTable,
  isSceneId,
  validateRuntimeScenes,
} from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import {
  digest,
  hostOptions,
  sceneFixture,
  worldFixture,
} from './__tests__/script-world-fixture.js'
import { expectDefined } from './defined.js'
import { commitWorldEntityEntityLifecycleCommand } from './entity-lifecycle-command.js'
import { ScriptProjectRuntime } from './runtime-script-project.js'

const source = sceneFixture('village')
const remote = sceneFixture('forest')
const definitions = [source, remote]
validateRuntimeScenes(definitions)
const references = buildEntityLifecycleReferenceIndex(definitions)

function lifecycleRuntime() {
  const world = worldFixture()
  const observed: { kind: string; table?: EntityLifecycleTable; resetFrame?: EntityAddress }[] = []
  const runtime = new ScriptProjectRuntime(
    { sharedScripts: {} },
    world,
    digest,
    hostOptions(source, {
      currentSceneId: () => source.id,
      lifecycleReferences: references,
      worldChanged: (command, _context, commit) => {
        observed.push({
          kind: command.kind,
          table: structuredClone(world.entityLifecycles),
          resetFrame: commit?.resetFrameTarget,
        })
      },
    }),
  )
  return { world, runtime, observed, signal: new AbortController().signal }
}

describe('current lifecycle command adapter', () => {
  test('a registered scene named constructor owns its lifecycle entries', async () => {
    const scene = {
      ...sceneFixture('constructor'),
      entities: [{ id: 'name', zone: true as const, pos: { col: 2, row: 3, height: 0 } }],
    }
    expect(isSceneId(scene.id)).toBe(true)
    validateRuntimeScenes([scene])
    const owner = { scene: scene.id, entity: 'name' }
    const world = worldFixture()
    const runtime = new ScriptProjectRuntime(
      { sharedScripts: {} },
      world,
      digest,
      hostOptions(scene, { currentSceneId: () => scene.id }),
    )

    await runtime.runCommands([{ kind: 'hideEntity', target: owner, ticks: 2 }], {
      signal: new AbortController().signal,
    })

    expect(Object.entries(expectDefined(world.entityLifecycles))).toStrictEqual([
      ['constructor', { name: { phase: 'despawned', remainingTicks: 2 } }],
    ])
  })

  test('an off-scene lifecycle change preserves the independent script state', async () => {
    const { world, runtime, observed, signal } = lifecycleRuntime()
    const script = expectDefined(world.script)
    script.entityState.village = { entity: 2 }
    const prior = structuredClone(script)

    await runtime.runCommands(
      [{ kind: 'suspendEntity', target: { scene: 'forest', entity: 'entity' }, ticks: 15 }],
      { signal },
    )

    expect(world.script).toBe(script)
    expect(world.script).toEqual(prior)
    expect(world.entityLifecycles).toEqual({
      forest: { entity: { phase: 'suspended', remainingTicks: 15 } },
    })
    expect(observed).toEqual([
      { kind: 'suspendEntity', table: world.entityLifecycles, resetFrame: undefined },
    ])
  })

  test('projection observes each lifecycle change and only restore requests a frame reset', async () => {
    const { runtime, observed, signal } = lifecycleRuntime()
    const owner = { scene: 'village', entity: 'entity' }
    await runtime.runCommands(
      [
        { kind: 'suspendEntity', target: owner, ticks: 4 },
        { kind: 'hideEntity', target: owner, ticks: 2 },
        { kind: 'restoreEntity', target: owner },
        { kind: 'removeEntity', target: owner },
      ],
      { signal },
    )

    expect(observed).toStrictEqual([
      {
        kind: 'suspendEntity',
        table: { village: { entity: { phase: 'suspended', remainingTicks: 4 } } },
        resetFrame: undefined,
      },
      {
        kind: 'hideEntity',
        table: { village: { entity: { phase: 'despawned', remainingTicks: 2 } } },
        resetFrame: undefined,
      },
      { kind: 'restoreEntity', table: {}, resetFrame: owner },
      {
        kind: 'removeEntity',
        table: { village: { entity: { phase: 'removed' } } },
        resetFrame: undefined,
      },
    ])
  })

  test.each([
    { target: { scene: 'missing', entity: 'entity' }, reason: '未知 scene "missing"' },
    { target: { scene: 'village', entity: 'missing' }, reason: '未知 entity "village/missing"' },
  ])('rejects $reason before writing or notifying the scene', async ({ target, reason }) => {
    const { world, runtime, observed, signal } = lifecycleRuntime()
    const before = structuredClone(world)
    await expect(
      runtime.runCommands([{ kind: 'removeEntity', target }], { signal }),
    ).rejects.toThrow(reason)
    expect(world).toEqual(before)
    expect(observed).toEqual([])
  })

  test('the exported world-copy adapter returns a separately mutable world', () => {
    const world = worldFixture()
    world.entityLifecycles = { forest: { entity: { phase: 'awaitingExit' } } }
    const before = structuredClone(world)
    const result = commitWorldEntityEntityLifecycleCommand(
      world,
      { kind: 'restoreEntity', target: { scene: 'forest', entity: 'entity' } },
      references,
    )
    expect(result.world.entityLifecycles).toEqual({})
    expect(result.resetFrameTarget).toEqual({ scene: 'forest', entity: 'entity' })
    expectDefined(result.world.script).flags.preview = true
    expect(world).toEqual(before)
  })
})
