/**
 * SAVE-PREFLIGHT-1 真实调用链回归（先红后绿）。
 *
 * 通过 AST 抽出 main.ts 的原函数体（doLoad/quickLoad/restorePayload/prepare/commit 等），
 * 只替换场景/资产 I/O、canvas 与自动脚本边界——与只读审计探针
 * docs/tasks/audits/pre-e2e/probe-reforge-restore.mjs 同一技术；探针保持历史证据不动，
 * 本文件断言修复后的正确行为，替代其发布门禁角色。
 *
 * 返工轮（R1–R4）新增：三阶段旧失败提示不覆盖新成功（读/normalize/prepare）、
 * 稀疏 inventory 在链路层被拒、toast 短文案限长。
 */

import * as content from '@type-pal/content'
import { describe, expect, test } from 'vitest'
// 生产 BDF 字形源（与 ENGINE_CHROME.fontBdf 同一文件），?raw 在 vitest/Vite 下同步可用。
import bdfSource from '../../../../data/raw/unifont-cn.bdf?raw'
import { instantiateMainBindings, mainSource } from '../__tests__/main-binding-fixture.js'
import { digest, hostOptions } from '../__tests__/script-world-fixture.js'
import { ActiveScene } from '../active-scene.js'
import { clearRestoredWorldActorConditions } from '../actor-condition-lifecycle.js'
import { AsyncIntentController, asyncIntentAbortError, isAbortError } from '../async-intent.js'
import { collectSceneSoundAssets } from '../audio/sfx-readiness.js'
import { expectDefined } from '../defined.js'
import { deriveEntityLifecycleGates } from '../entity-lifecycle.js'
import { seedFormationTrail } from '../follower.js'
import { ItemUseSession } from '../menu/item-use-session.js'
import { buildBlankProjectMap } from '../project-map.js'
import { Canvas2DRenderer } from '../render.js'
import { RuntimeFrameSession } from '../runtime-frame-session.js'
import {
  projectedWorldScriptScratch,
  refreshSceneViewBindings,
  runtimeSceneView,
} from '../runtime-project-view.js'
import { type ProjectScriptHostOptions, ScriptProjectRuntime } from '../runtime-script-project.js'
import { readOwnEntry, writeOwnEntry, writeSceneEntityValue } from '../scene-entity-values.js'
import { type PreparedScene, ScenePreparer } from '../scene-preparer.js'
import type { SceneRuntimeStates } from '../scene-runtime-state.js'
import {
  assertSceneSwitchDependenciesCurrent,
  captureSceneSwitchDependencies,
} from '../scene-switch-transaction.js'
import { resolveSceneSpawn } from '../scene-transition.js'
import { ScreenShakePresentation } from '../screen-shake-presentation.js'
import { executeScriptHostEffect, resolveEntityPoseTarget } from '../script-host-adapter.js'
import { ScriptWakeGate } from '../script-wake-gate.js'
import { scriptWorkIO, ScriptWorkQueue } from '../script-work-queue.js'
import { parseBdfGlyphs } from '../text/glyph.js'
import { measureSpans } from '../text/text-render.js'
import { WorldMotionRuntime } from '../world-motion-runtime.js'
import { normalizeCurrentSave, preflightCurrentSave } from './current-codec.js'
import { CurrentSaveStructureError, SAVE_STRUCTURE_TOAST_TEXT } from './current-structure.js'
import { buildCurrentSavePayload, resolveRestoredMusic } from './ops.js'
import { MemorySaveStore } from './store.js'
import type { StoredSavePayload } from './types.js'

interface ChainApi {
  doLoad: (slotId: string, signal?: AbortSignal) => Promise<'loaded' | 'absent' | 'rejected'>
  quickLoad: () => Promise<void>
  executeProjectScriptEffect: ProjectScriptHostOptions['executeEffect']
  captureCurrentSavePayload: () => StoredSavePayload
  switchScene: (sceneId: string) => Promise<void>
  applyWorldToScene: () => void
  prepareSceneSwitch: (
    sceneId: string,
    world: content.WorldState,
  ) => Promise<PreparedScene<Canvas2DRenderer>>
}

const restoreBindings = [
  'savedSceneRuntime',
  'assertRunnerActive',
  'awaitRunner',
  'replaceCanonicalScript',
  'syncRuntimeScriptScratch',
  'replaceWorld',
  'requireSpriteDef',
  'itemPrivateCommands',
  'prepareSceneSounds',
  'sceneScriptBinding',
  'scenePreparation',
  'prepareSceneSwitch',
  'assertSceneSwitchPlanCurrent',
  'commitSceneSwitch',
  'switchScene',
  'abortScript',
  'setSourceExitFadeOwner',
  'syncAutomaticWaits',
  'currentWorldSnapshot',
  'captureCurrentSavePayload',
  'captureSceneRuntime',
  'executeProjectScriptEffect',
  'beginsWithVisibleTouchTurn',
  'payloadBelongsToProject',
  'normalizeStoredPayload',
  'restorePayload',
  'prepareSceneActions',
  'doLoad',
  'quickLoad',
  'syncAmbience',
  'refreshCurrentCanonicalBindings',
  'refreshCurrentScriptBindings',
  'applyWorldEntityGatesToScene',
  'applyWorldEntityPositionToScene',
  'applyWorldToScene',
]

function extractApiFactory(source: string) {
  return (env: Record<string, unknown>): ChainApi =>
    instantiateMainBindings<ChainApi>(restoreBindings, [], env, source)
}

const factory = extractApiFactory(mainSource)

/**
 * 负控制用突变源（隔离源码注入，不改共享工作树）：仅移除 normalize catch 内的
 * isCurrent 收口，用于证明 normalize 竞态测试真的钉住该防护——移除后旧归一化
 * 失败提示会覆盖新成功提示（R2 返工要求，不得再用“读后提前退出”解释测试有效）。
 */
const NORMALIZE_GUARD_SNIPPET = "if (!loadIntent.isCurrent(token)) return 'rejected'"
function sourceWithoutNormalizeGuard(src: string): string {
  const anchor = src.indexOf('归一化拒绝')
  if (anchor < 0) throw new Error('mutant anchor 归一化拒绝 not found')
  const at = src.indexOf(NORMALIZE_GUARD_SNIPPET, anchor)
  if (at < 0) throw new Error('mutant normalize guard not found after anchor')
  return src.slice(0, at) + src.slice(at + NORMALIZE_GUARD_SNIPPET.length)
}
const mutantFactory = extractApiFactory(sourceWithoutNormalizeGuard(mainSource))

const actor = {
  id: 'hero',
  name: 'name.hero',
  spriteId: 'sprite.hero',
  battler: {
    baseStats: {
      level: 1,
      hp: 10,
      maxHP: 10,
      mp: 5,
      maxMP: 5,
      attack: 1,
      defense: 1,
      magicAttack: 1,
      speed: 1,
      luck: 1,
    },
    initialEquipment: {},
    initialMagic: [],
    battleSprite: 'battle.hero',
  },
}

const makeWorld = () =>
  content.buildWorld({ party: ['hero'], money: 100, inventory: [] }, { hero: actor })
type Payload = ReturnType<typeof makePayload>
const makePayload = () => ({
  sceneRuntime: {},
  version: 12 as const,
  contentVersion: 23 as const,
  projectId: 'audit',
  world: makeWorld(),
  position: { sceneId: 'saved-scene', pos: { col: 2, row: 3, height: 0 }, facing: 'down' as const },
})
const sceneDef = (id: string) => ({
  id,
  mapId: `map.${id}`,
  entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' as const },
  entities: [],
})

function harness(
  raw: unknown,
  overrides: Record<string, unknown> = {},
  apiFactory: (env: Record<string, unknown>) => ChainApi = factory,
) {
  const events: string[] = []
  const toasts: string[] = []
  const oldAbort = new AbortController()
  const world = makeWorld()
  ;(world.script as { flags: Record<string, unknown> }).flags.live = true
  const canonicalScript = world.script
  const spritesById: Record<string, content.SpriteDef> = {
    'sprite.hero': {
      id: 'sprite.hero',
      asset: 'sprite.asset',
      label: '队员',
      layout: { kind: 'static' },
    },
  }
  const project = {
    manifest: { id: 'audit', name: 'audit', contentVersion: 23, minimumSaveVersion: 12 },
    actorsById: { hero: actor },
    spritesById,
    items: {},
    ambiences: [],
    assetResolver: {},
    sharedScripts: {},
    sceneIds: ['saved-scene'],
  }
  const cache = new Map([
    ['saved-scene', sceneDef('saved-scene')],
    ['new-scene', sceneDef('new-scene')],
    ['old-save', sceneDef('old-save')],
    ['new-save', sceneDef('new-save')],
  ])
  const empty = () => {}
  const activeScene = new ActiveScene(sceneDef('live-scene'), empty)
  const env: Record<string, unknown> = {
    ...content,
    scriptWorkIO,
    normalizeCurrentSave,
    preflightCurrentSave,
    CurrentSaveStructureError,
    buildCurrentSavePayload,
    resolveRestoredMusic,
    AsyncIntentController,
    asyncIntentAbortError,
    isAbortError,
    readOwnEntry,
    writeSceneEntityValue,
    captureSceneSwitchDependencies,
    assertSceneSwitchDependenciesCurrent,
    resolveSceneSpawn,
    clearRestoredWorldActorConditions,
    projectedWorldScriptScratch,
    runtimeSceneView,
    refreshSceneViewBindings,
    seedFormationTrail,
    Canvas2DRenderer,
    ScenePreparer,
    collectSceneSoundAssets,
    expectDefined,
    project,
    inputProject: project,
    canonicalProject: project,
    world,
    sceneRuntimeStates: {},
    restoredWaits: new Map(),
    canonicalScript,
    scriptRuntime: new ScriptProjectRuntime(
      { sharedScripts: {} },
      world,
      digest,
      hostOptions(sceneDef('live-scene')),
    ),
    activeScene,
    get scene() {
      return activeScene.scene
    },
    runtimeScript: projectedWorldScriptScratch(canonicalScript!, 'live-scene'),
    actorSpriteOverrides: new Map(),
    worldMutationIntent: new AsyncIntentController(),
    sceneSwitchIntent: new AsyncIntentController(),
    sourceExitFadeOwner: undefined,
    autoActivations: new Map(),
    autoActivationBySignal: new WeakMap(),
    autoWakeGate: new ScriptWakeGate(),
    loadIntent: new AsyncIntentController(),
    battleHost: { cancel: empty },
    hostileEncounter: undefined,
    hostileBusy: false,
    victoryFrame: undefined,
    saveStore: { getPayload: async () => structuredClone(raw) },
    getLifecycleReferences: async () =>
      content.buildEntityLifecycleReferenceIndex([{ id: 'saved-scene', entities: [] }]),
    getCanonicalScene: async (id: string) => {
      events.push(`scene-definition:${id}`)
      if (!cache.has(id)) cache.set(id, sceneDef(id))
      return structuredClone(cache.get(id))
    },
    sceneResources: { peek: (id: string) => cache.get(id) },
    getMapAssets: async () => ({ map: buildBlankProjectMap(10, 10, 'tiles'), tilesets: new Map() }),
    getStandardPalette: async () => ({ colors: [], cycles: [] }),
    spriteCache: {
      load: async () => ({ frames: [] }),
      get: () => ({ frames: [] }),
      prune: () => events.push('prune'),
    },
    sfx: { prepare: async () => {} },
    bgm: { stop: () => events.push('bgm-stop'), play: () => events.push('bgm-play') },
    ctx: {},
    console: { warn: () => {} },
    showToast: (text: string) => toasts.push(text),
    entityStaticBaseline: activeScene.entityStaticBaseline,
    entityActions: activeScene.actions,
    player: { pos: { col: 0, row: 0, height: 0 } },
    facing: 'down',
    partyLayer: 0,
    walking: false,
    stepFrame: 0,
    trail: [],
    followerFrozen: [],
    followerPos: [],
    followerAuth: new Map(),
    motion: {
      resetCadence: empty,
      resolvePartyMove: empty,
      discardRestoredMove: empty,
      restoreEntity: empty,
    },
    updateCamera: () => events.push('camera'),
    resetFrameAnimationPresentation: empty,
    ambienceShown: null,
    ambienceFx: null,
    invalidatePendingScriptMutations: () => events.push('invalidate-script'),
    scriptAbort: oldAbort,
    itemUseSession: new ItemUseSession(),
    runner: { running: true },
    runnerTriggerOwnerId: null,
    inlineTriggerOwners: new Map(),
    pendingOnEnter: null,
    pendingTouchTrigger: { clear: empty },
    preserveClosedDialogFrame: false,
    scriptConfirmModal: { cancelAll: empty },
    resumeScriptExecutionGates: empty,
    presentation: { cancelAll: empty },
    dismountParty: empty,
    releaseAllAuthority: empty,
    frames: new RuntimeFrameSession(100),
    screenShake: new ScreenShakePresentation(),
    screenHold: { cancel: empty },
    ditherTransition: { cancel: empty },
    sceneEntrySession: { cancel: empty },
    worldPresentation: { clearEntityFrames: empty, clearPartyPoses: empty },
    stopAutoRunners: () => events.push('stop-auto'),
    startAutoRunners: () => events.push('start-auto'),
    ...overrides,
  }
  return { env, api: apiFactory(env), oldAbort, events, toasts, spritesById }
}

function corrupted(mutate: (p: Payload) => void): unknown {
  const raw = makePayload()
  ;(raw.world.script as { flags: Record<string, unknown> }).flags.saved = true
  mutate(raw)
  return raw
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => {
    resolve = r
  })
  return { promise, resolve }
}

function savedFlag(env: Record<string, unknown>): unknown {
  return (env.world as { script?: { flags: Record<string, unknown> } }).script?.flags.saved
}

describe('SAVE-PREFLIGHT-1 真实调用链（AST 抽取 main.ts 原函数体）', () => {
  test('合法载荷：loaded、世界替换、完整提交事件序列', async () => {
    const encounter = new AbortController()
    const h = harness(
      corrupted(() => {}),
      {
        hostileEncounter: { abort: () => encounter.abort() },
        hostileBusy: true,
        victoryFrame: { signal: encounter.signal },
        sourceExitFadeOwner: {},
      },
    )
    const result = await h.api.doLoad('quick')
    expect(result).toBe('loaded')
    expect(savedFlag(h.env)).toBe(true)
    expect(encounter.signal.aborted).toBe(true)
    expect(h.env.hostileEncounter).toBeUndefined()
    expect(h.env.hostileBusy).toBe(false)
    expect(h.env.victoryFrame).toBeUndefined()
    expect(h.env.sourceExitFadeOwner).toBeUndefined()
    expect(h.events).toEqual([
      // restore's target validation and prepare both read the canonical definition (cached in main).
      'scene-definition:saved-scene',
      'scene-definition:saved-scene',
      'stop-auto',
      'invalidate-script',
      'prune',
      'camera',
      'bgm-stop',
      'start-auto',
    ])
  })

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
    const h = harness(undefined, {
      activeScene,
      entityStaticBaseline: activeScene.entityStaticBaseline,
      entityActions: activeScene.actions,
      world,
      canonicalScript: script,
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
                stages: [{ id: 'begin', body: [{ kind: 'playSound', asset: 'sound.arrival' }] }],
              },
            },
          },
        },
      },
    } satisfies content.RuntimeSceneDef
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
    const h = harness(payload, {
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

  test.each([
    [
      'money=字符串',
      (p: Payload) => {
        p.world.money = 'not-money' as unknown as number
      },
    ],
    [
      'party=null',
      (p: Payload) => {
        p.world.party = null as unknown as Payload['world']['party']
      },
    ],
    [
      'position=null',
      (p: Payload) => {
        p.position = null as unknown as Payload['position']
      },
    ],
    [
      'facing=sideways',
      (p: Payload) => {
        p.position.facing = 'sideways' as unknown as 'down'
      },
    ],
    [
      'R3：inventory 稀疏空洞（new Array(1)）',
      (p: Payload) => {
        p.world.inventory = new Array(1) as unknown as Payload['world']['inventory']
      },
    ],
  ])('坏载荷 %s：提交前拒绝、稳定文案、零活动态污染', async (_name, mutate) => {
    const h = harness(corrupted(mutate))
    const result = await h.api.doLoad('quick')
    expect(result).toBe('rejected')
    expect(h.toasts.length).toBeGreaterThan(0)
    // R4 返工：画布提示为固定短中文文案（字段路径按字形宽度可超限，只进 message/console.warn）。
    expect(h.toasts[h.toasts.length - 1]).toBe(SAVE_STRUCTURE_TOAST_TEXT)
    expect(h.oldAbort.signal.aborted).toBe(false)
    expect(savedFlag(h.env)).toBeUndefined()
    expect((h.env.scene as { id: string }).id).toBe('live-scene')
    expect(h.events).not.toContain('stop-auto')
    expect(h.events).not.toContain('invalidate-script')
  })

  test('R3 链路层：稀疏 inventory 拒绝后世界保持旧态，合法 shopBuy 仍正常', async () => {
    const h = harness(
      corrupted((p) => {
        p.world.inventory = new Array(1) as unknown as Payload['world']['inventory']
      }),
    )
    expect(await h.api.doLoad('quick')).toBe('rejected')
    expect(savedFlag(h.env)).toBeUndefined()
    const bought = content.shopBuy(h.env.world as never, 'herb', {
      herb: { id: 'herb', name: 'herb', desc: [], buyPrice: 10, sellPrice: 5, sellable: true },
    } as never)
    expect(bought && Number.isFinite(bought.money)).toBe(true)
  })

  test('R4：结构错误的 toast 为固定短中文文案（完整路径只进 message/console）', async () => {
    const h = harness(
      corrupted((p) => {
        p.world.party[0]!.hiddenExp = { luck: { exp: Number.NaN, level: 1 } } as never
      }),
    )
    expect(await h.api.doLoad('quick')).toBe('rejected')
    const toast = h.toasts[h.toasts.length - 1]!
    expect(toast).toBe(SAVE_STRUCTURE_TOAST_TEXT)
    expect(toast).not.toContain('hiddenExp')
    expect(toast).not.toContain('party[0]')
  })

  test('R4：toast 文案按真实字形宽度可完整显示（200px 可用；上一版动态文案实测超限）', () => {
    // main.ts 快读提示 renderSpans(ctx, ..., 120, 6) 单行绘制，画布逻辑宽 320 → 可用 200px。
    // 用生产 BDF（data/raw/unifont-cn.bdf，与 loadGlyphs 同源）的真实字宽测量，不用字符数近似。
    const glyphs = parseBdfGlyphs(bdfSource)
    const available = 320 - 120
    expect(measureSpans([{ text: SAVE_STRUCTURE_TOAST_TEXT }], glyphs)).toBeLessThanOrEqual(
      available,
    )
    // 方法论对照（先红证据）：上一版动态短文案（末两段路径 + 前缀）同一字形表实测超出可用宽，
    // 证明本测量能检出原缺陷——字符数 ≤30 不能证明像素可见（Codex 浏览器实测 232/248px）。
    expect(measureSpans([{ text: '存档损坏：appearance.portrait' }], glyphs)).toBeGreaterThan(
      available,
    )
    expect(measureSpans([{ text: '存档损坏：hiddenExp["luck"].exp' }], glyphs)).toBeGreaterThan(
      available,
    )
  })

  test('position=null 不再暴露裸 TypeError 文案（探针历史记录的稳定化）', async () => {
    const h = harness(
      corrupted((p) => {
        p.position = null as unknown as Payload['position']
      }),
    )
    expect(await h.api.doLoad('quick')).toBe('rejected')
    expect(h.toasts[h.toasts.length - 1]).not.toMatch(/reading 'sceneId'/)
  })

  test('空数组队伍：保留「队伍为空」具体提示，quickLoad 不得用「无快速存档」覆盖', async () => {
    const h = harness(
      corrupted((p) => {
        p.world.party = []
      }),
    )
    await h.api.quickLoad()
    // 现行文案带槽前缀（restorePayload 的 `${where}: 存档队伍为空`）；关键是不被「无快速存档」覆盖。
    expect(h.toasts).toEqual(['存档槽 quick: 存档队伍为空'])
  })

  test('F9 形态（void quickLoad()）坏槽：quickLoad 不 reject、稳定提示可见', async () => {
    const h = harness(
      corrupted((p) => {
        p.world.party = null as unknown as Payload['world']['party']
      }),
    )
    // 若 doLoad/quickLoad 抛错，此处 await 会 reject——等价于 F9 dispatch 的 unhandledRejection。
    await expect(h.api.quickLoad()).resolves.toBeUndefined()
    expect(h.toasts.length).toBeGreaterThan(0)
    expect(h.toasts[h.toasts.length - 1]).not.toMatch(/Cannot read properties/)
  })

  test('较新读档胜出：旧请求静默让位，最终世界/场景为新载荷', async () => {
    const h = harness(null)
    const entered = deferred<void>()
    const gate = deferred<void>()
    ;(h.env.saveStore as { getPayload: (slot: string) => Promise<unknown> }).getPayload = async (
      slot,
    ) => {
      const p = makePayload()
      ;(p.world.script as { flags: Record<string, unknown> }).flags.saved = true
      p.position.sceneId = slot === 'old' ? 'old-save' : 'new-save'
      p.world.money = slot === 'old' ? 111 : 222
      return p
    }
    ;(h.env.getMapAssets as (id: string) => Promise<unknown>) = async (id) => {
      if (id === 'map.old-save') {
        entered.resolve()
        await gate.promise
      }
      return { map: { width: 10, height: 10 }, tilesets: new Map() }
    }
    const old = h.api.doLoad('old')
    await entered.promise
    const newer = await h.api.doLoad('new')
    gate.resolve()
    expect(await old).toBe('rejected')
    expect(newer).toBe('loaded')
    expect((h.env.world as { money: number }).money).toBe(222)
    expect((h.env.scene as { id: string }).id).toBe('new-save')
  })

  describe('R2：旧失败提示不覆盖新成功（读 / normalize / prepare 三阶段）', () => {
    async function lateFailureHarness(
      phase: 'read' | 'normalize' | 'prepare',
      apiFactory: (env: Record<string, unknown>) => ChainApi = factory,
    ): Promise<{ toasts: string[]; newResult: unknown; oldResult: unknown }> {
      const h = harness(null, {}, apiFactory)
      const gate = deferred<void>()
      const entered = deferred<void>()
      // 新请求走 quickLoad（只有它对 loaded 显示「已读取快速存档」成功提示），槽位固定为 'quick'。
      const goodPayload = (slot: string, sceneId?: string) => {
        const p = makePayload()
        ;(p.world.script as { flags: Record<string, unknown> }).flags.saved = true
        if (sceneId) p.position.sceneId = sceneId
        p.world.money = slot === 'old' ? 111 : 222
        return p
      }
      if (phase === 'read') {
        // 读阶段：old 的 getPayload 挂起，等 new 完成后读取失败（失败发生在 doLoad 读 try 内）。
        ;(h.env.saveStore as { getPayload: (slot: string) => Promise<unknown> }).getPayload =
          async (slot) => {
            if (slot === 'old') {
              await gate.promise
              throw new Error('late-read-failure')
            }
            return goodPayload(slot)
          }
      } else if (phase === 'normalize') {
        // normalize 阶段（R2 返工）：gate 必须放在归一化内部的 await（getLifecycleReferences），
        // 旧请求读过 isCurrent 后已真正进入 normalize；gate 在 getPayload 会被读后 isCurrent 提前拦下，
        // 根本到不了 normalize catch——那不是该分支的回归钉。
        ;(h.env.saveStore as { getPayload: (slot: string) => Promise<unknown> }).getPayload =
          async (slot) => goodPayload(slot)
        let firstCall = true
        ;(h.env as { getLifecycleReferences: () => Promise<unknown> }).getLifecycleReferences =
          async () => {
            if (firstCall) {
              firstCall = false
              entered.resolve()
              await gate.promise
              throw new Error('late-normalize-failure')
            }
            return content.buildEntityLifecycleReferenceIndex([{ id: 'saved-scene', entities: [] }])
          }
      } else {
        // prepare 阶段：old 进入 prepare（getMapAssets 被调用）后挂起，等 new 完成再抛场景错误。
        ;(h.env.saveStore as { getPayload: (slot: string) => Promise<unknown> }).getPayload =
          async (slot) => goodPayload(slot, slot === 'old' ? 'old-save' : 'new-save')
        ;(h.env.getMapAssets as (id: string) => Promise<unknown>) = async (id) => {
          if (id === 'map.old-save') {
            entered.resolve()
            await gate.promise
            throw new Error('late-prepare-failure')
          }
          return { map: { width: 10, height: 10 }, tilesets: new Map() }
        }
      }
      const old = h.api.doLoad('old')
      if (phase !== 'read') {
        // 等 old 真正到达对应阶段（normalize 内部 await / prepare 的地图加载）再启动 new，
        // 不用固定 sleep 猜阶段。
        await entered.promise
      }
      const newer = await h.api.quickLoad()
      gate.resolve()
      const oldResult = await old
      return { toasts: h.toasts, newResult: newer, oldResult }
    }

    test('旧读取失败（晚到）不覆盖新成功提示', async () => {
      const { toasts, newResult, oldResult } = await lateFailureHarness('read')
      expect(newResult).toBeUndefined()
      expect(oldResult).toBe('rejected')
      expect(toasts).toEqual(['已读取快速存档'])
    })

    test('旧 normalize 失败（晚到）不覆盖新成功提示（gate 在 getLifecycleReferences 内部 await）', async () => {
      const { toasts, newResult, oldResult } = await lateFailureHarness('normalize')
      expect(newResult).toBeUndefined()
      expect(oldResult).toBe('rejected')
      expect(toasts).toEqual(['已读取快速存档'])
    })

    test('负控制：仅移除 normalize catch 的 isCurrent 后，旧归一化失败覆盖新成功（防护为必需）', async () => {
      // R2 返工的先红证据（隔离源码注入，不动共享工作树）：同一场景跑在移除该防护的突变源上，
      // 旧归一化失败提示必须覆盖新成功——证明上一条测试真的钉住 normalize catch 的 isCurrent。
      const { toasts, oldResult } = await lateFailureHarness('normalize', mutantFactory)
      expect(oldResult).toBe('rejected')
      expect(toasts).toEqual(['已读取快速存档', 'late-normalize-failure'])
    })

    test('旧 prepare 失败（晚到）不覆盖新成功提示（entered 信号，不用 sleep 猜阶段）', async () => {
      const { toasts, newResult, oldResult } = await lateFailureHarness('prepare')
      expect(newResult).toBeUndefined()
      expect(oldResult).toBe('rejected')
      expect(toasts).toEqual(['已读取快速存档'])
    })
  })

  test('调用脚本在读档归一化时取消，原请求不报存档损坏也不提交', async () => {
    const entered = deferred<void>()
    const gate = deferred<void>()
    const owner = new AbortController()
    const finish = new ScriptWorkQueue().begin(owner.signal)
    const h = harness(makePayload(), {
      getLifecycleReferences: async () => {
        entered.resolve()
        await gate.promise
        return content.buildEntityLifecycleReferenceIndex([{ id: 'saved-scene', entities: [] }])
      },
    })
    try {
      const loading = h.api.doLoad('quick', owner.signal)
      await entered.promise
      owner.abort()
      gate.resolve()
      const outcome = await loading.catch((error: Error) => error.name)
      expect({ outcome, toasts: h.toasts }).toEqual({ outcome: 'AbortError', toasts: [] })
      expect(h.events).toEqual([])
      expect(h.oldAbort.signal.aborted).toBe(false)
    } finally {
      gate.resolve()
      finish()
    }
  })

  test('prepare 中调用方取消：AbortError 上抛、live 世界与旧脚本保留', async () => {
    const exitOwner = {}
    const h = harness(
      corrupted(() => {}),
      { sourceExitFadeOwner: exitOwner },
    )
    const entered = deferred<void>()
    const gate = deferred<void>()
    const controller = new AbortController()
    ;(h.env.getMapAssets as (id: string) => Promise<unknown>) = async () => {
      entered.resolve()
      await gate.promise
      return { map: { width: 10, height: 10 }, tilesets: new Map() }
    }
    const loading = h.api.doLoad('quick', controller.signal).then(
      (value: unknown) => ({ value }),
      (error: Error) => ({ name: error.name }),
    )
    await entered.promise
    controller.abort()
    gate.resolve()
    const result = await loading
    expect(result).toEqual({ name: 'AbortError' })
    const liveWorld = h.env.world as { script?: { flags: Record<string, unknown> } }
    expect(liveWorld.script?.flags.live).toBe(true)
    expect(h.oldAbort.signal.aborted).toBe(false)
    expect(h.env.sourceExitFadeOwner).toBe(exitOwner)
  })

  test('合法载荷带有限分数坐标：guard 不取整、不移动输入坐标', async () => {
    const raw = corrupted(() => {}) as Payload
    raw.position.pos = { col: 3.25, row: -1.5, height: 0 }
    const h = harness(raw)
    expect(await h.api.doLoad('quick')).toBe('loaded')
    const player = h.env.player as { pos: { col: number } }
    expect(player.pos.col).toBe(3.25)
  })

  test('读档后真实 shopBuy 不再得到 NaN（B-04 money 污染链闭合）', async () => {
    const h = harness(corrupted(() => {}))
    expect(await h.api.doLoad('quick')).toBe('loaded')
    const bought = content.shopBuy(h.env.world as never, 'herb', {
      herb: {
        id: 'herb',
        name: 'herb',
        desc: [],
        buyPrice: 10,
        sellPrice: 5,
        sellable: true,
      },
    } as never)
    expect(bought && Number.isFinite(bought.money)).toBe(true)
  })
})

// 与探针一致的边界集合引用（保持 harness 环境完整性）。
void MemorySaveStore
void buildCurrentSavePayload
