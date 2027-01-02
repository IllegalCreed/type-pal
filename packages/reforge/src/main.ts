import type { TeleportOutPresentation } from '@type-pal/content'
import {
  type AssetId,
  applySetParty,
  buildWorld,
  checkEntityLifecycleTable,
  collectCommandAssetReferences,
  type EntityDef,
  type EntityLifecycleEntry,
  type EntityLifecycleReferenceIndex,
  type EntityLifecycleTable,
  type EquipDescribeCtx,
  emptyWorldScriptState,
  type Facing,
  type FadeColor,
  type GridPos,
  gridToPixel,
  lerpTint,
  lookupText,
  ownedItemCount,
  pixelDeltaToGridDelta,
  pixelToGrid,
  type RuntimeHostileBehavior,
  recoverBattleParty,
  removeOwnedItems,
  resolveAmbienceTint,
  resolveEntitySpriteId,
  type SceneDef,
  type SceneReveal,
  type SceneSpawn,
  type SpriteActionBinding,
  type SpriteDef,
  spriteScreenY,
  usableItems,
  type WalkSpeed,
  type WorldScriptState,
  type WorldState,
} from '@type-pal/content'
import type { Palette } from '@type-pal/shared'
import { ActiveScene } from './active-scene.js'
import { clearRestoredWorldActorConditions } from './actor-condition-lifecycle.js'
import { applyWorldActorCondition, clearWorldActorCondition } from './actor-condition-runtime.js'
import { type AmbienceTint, compositeAmbienceTint } from './ambience-compositor.js'
import {
  type LoadedSprite,
  loadBattleSpriteDefinition,
  loadEffectSprite,
  loadStandardPalette,
  SpriteAssetCache,
} from './assets.js'
import { AsyncIntentController, asyncIntentAbortError, isAbortError } from './async-intent.js'
import { type GamePageAudio, startWithGameAudio } from './audio/game-page.js'
import { collectSceneSoundAssets, collectScriptSoundAssets } from './audio/sfx-readiness.js'
import { executeAutomaticTargetCommand } from './automatic-target-command.js'
import { curePoisons } from './battle/battle-core.js'
import { BattleEntryPresentation } from './battle/battle-entry-presentation.js'
import { BattleHost } from './battle/battle-host.js'
import { BattleLaunchPreparation } from './battle/battle-launch-preparation.js'
import type { BattleResult } from './battle/battle-result.js'
import type { BattleSession } from './battle/battle-session.js'
import { finishBattleWorldState, settleBattleVictory } from './battle/battle-world-result.js'
import {
  type EnterCheckpoint,
  projectProgramDigest,
  verifyCheckpointSource,
} from './checkpoint-content.js'
import { isBlockedAt } from './collision.js'
import { CutsceneController, type CutsceneExecutor } from './cutscene-controller.js'
import { DeferredTouchTrigger, watchTouchReplacement } from './deferred-trigger.js'
import { expectDefined } from './defined.js'
import { type WorldPreset, withWorldPreset } from './dev-preset.js'
import { loadCursorFrames } from './dialog/dialog-assets.js'
import { DialogBox } from './dialog/dialog-box.js'
import { startDialogue } from './dialogue.js'
import {
  applyDitherPaletteTransition,
  buildDitherPalettePlan,
  DITHER_TOTAL_STEPS,
  DitherTransitionController,
  ditherStepForDraw,
} from './dither-transition.js'
import { assertEngineChromeComplete, loadEngineChromeImage } from './engine-chrome/registry.js'
import { type EntityActionSeed, resolveSpriteActionBinding } from './entity-action-player.js'
import {
  advanceEntityLifecycleWorldStep,
  applyEntityLifecycleMutation,
  deriveEntityLifecycleGates,
} from './entity-lifecycle.js'
import {
  type MotionActor,
  type MotionIntent,
  type MotionOutcome,
  type MotionSnapshotActor,
  type MotionSource,
  motionActorKey,
} from './entity-motion.js'
import { areEntityPositionsNear, interactionRank, scriptFacingToward } from './entity-proximity.js'
import {
  consumeScheduledMoveRest,
  facingToward,
  hostileStride,
  interactionFacingToward,
  partyWalkTick,
  patrolTick,
  restAfterMoveAttempt,
  SPEED_GRID,
  stepEntityPos,
  WALK_STEP,
  walkTick,
} from './entity-walk.js'
import { drawScriptFade, type FadeOwner, SupersedingFadeDriver } from './fade-driver.js'
import {
  computeFollowerPos,
  type FollowerFrozen,
  guestTrailEntry,
  pushTrail,
  recordDeparture,
  seedFormationTrail,
  type TrailEntry,
} from './follower.js'
import {
  type FrameAnimationFrameSnapshot,
  FrameSequenceReader,
  playFrameAnimation as playFrameAnimationOverlay,
} from './frame-animation-player.js'
import { FrameAnimationPresentationState } from './frame-animation-presentation.js'
import { createGameOverDialogueCue } from './game-over-dialog.js'
import { GAME_OVER_FADE_MS, GameOverPresentation } from './game-over-presentation.js'
import { invalidateInactiveEntity } from './inactive-scene.js'
import { Keyboard } from './input.js'
import { executeWorldItemUse, runWorldItemScript } from './item-use-executor.js'
import { commitItemEntityPlacement, planItemEntityPlacement } from './item-use-placement.js'
import { commitLatestPreparedSnapshot } from './latest-snapshot-transaction.js'
import { drawEquipMenu } from './menu/equip-box.js'
import { type ItemUseResultEntry, itemUseResultText } from './menu/item-use-result.js'
import { ItemUseSession } from './menu/item-use-session.js'
import { drawMagicMenu } from './menu/magic-box.js'
import { drawConfirmBox, loadMenuAssets, MenuBox } from './menu/menu-box.js'
import { MenuSession } from './menu/menu-session.js'
import { drawRewardGainLine } from './menu/reward-gain.js'
import { handleRewardGainInput, RewardGainQueue } from './menu/reward-gain-queue.js'
import { drawSaveBrowser } from './menu/save-browser-box.js'
import { drawShop, openShopUi, type ShopUiState, sellGrid, shopInput } from './menu/shop-box.js'
import { drawSystemMenu } from './menu/system-box.js'
import { drawUseMenu } from './menu/use-box.js'
import { commitMotionBatch } from './motion-batch.js'
import {
  autoActivationSafePointOpen,
  commitDurableMotionEndpoint,
  partyBodyOverlaps,
  runtimeMotionCollision,
  settleDeferredOneShotMotion,
  terminateLifecycleMotion,
  waitForAutoTargetContinuation,
} from './motion-runtime-wiring.js'
import {
  type OpeningMenuObservation,
  runOpeningMenu,
  runOpeningMenuWithMusic,
} from './opening-menu.js'
import { ORIGINAL_ROLE_TEMPLATES } from './original-role-templates.js'
import { type LoadedCurrentProject, loadAllScenes, loadScene } from './project-loader.js'
import { Canvas2DRenderer, eventObjectInViewport, spriteBlitRect } from './render.js'
import {
  type RuntimeFramePorts,
  RuntimeFrameSession,
  type RuntimeWait,
} from './runtime-frame-session.js'
import { type RuntimeInputPorts, routeRuntimeInput } from './runtime-input-router.js'
import type { RuntimeProjectView } from './runtime-project-view.js'
import {
  projectedWorldScriptScratch,
  refreshSceneViewBindings,
  runtimeProjectView,
  runtimeSceneView,
} from './runtime-project-view.js'
import { validatedBaseScene } from './runtime-scene-bindings.js'
import type { RuntimeLeafCommand } from './runtime-script-compiler.js'
import { ScriptProjectRuntime } from './runtime-script-project.js'
import {
  normalizeCurrentSave,
  preflightCurrentSave,
  sameCursorSnapshot,
} from './save/current-codec.js'
import { CurrentSaveStructureError } from './save/current-structure.js'
import {
  buildCurrentSavePayload,
  buildMeta,
  captureThumbnail,
  resolveRestoredMusic,
} from './save/ops.js'
import { assertSaveScopeProject, type SaveScope } from './save/scope.js'
import { IndexedDbSaveStore, MemorySaveStore, type SaveStore } from './save/store.js'
import type {
  SaveMeta,
  SlotId,
  StoredAutomaticChaseClaim,
  StoredSavePayload,
} from './save/types.js'
import { readOwnEntry, writeOwnEntry, writeSceneEntityValue } from './scene-entity-values.js'
import { type SceneEntryRevealHandle, SceneEntrySession } from './scene-entry-session.js'
import type { SceneMapAssets } from './scene-map.js'
import { loadSceneMap } from './scene-map.js'
import { type PreparedScene, ScenePreparer } from './scene-preparer.js'
import { SceneResources } from './scene-resources.js'
import type {
  AutomaticWaitKind,
  AutomaticWaitSnapshot,
  SceneRuntimeState,
  SceneRuntimeStates,
} from './scene-runtime-state.js'
import { prepareAndCommitSceneSwitch } from './scene-switch-transaction.js'
import type { RuntimeSceneSpawn } from './scene-transition.js'
import { runWithPresentationFinalizer, ScreenHoldTransaction } from './screen-hold-transaction.js'
import { ScreenShakePresentation } from './screen-shake-presentation.js'
import {
  registeredScriptActivityLease,
  withRegisteredScriptActivityLineage,
} from './script-activity-lineage.js'
import type { BaseRuntimeLeafCommand } from './script-compiler-core.js'
import { ScriptConfirmModalQueue } from './script-confirm-modal.js'
import { atScriptExecutionGate } from './script-execution-gate.js'
import { resolveBaseEntityPage } from './script-flow-bindings.js'
import type { ScriptHost } from './script-host.js'
import { executeScriptHostEffect, resolveEntityPoseTarget } from './script-host-adapter.js'
import type { MoveEntityCommitControl, ScriptEffectCommitControl } from './script-project-core.js'
import type { ScriptGateBoundary, ScriptRuntimeContext } from './script-runner-core.js'
import { ScriptWakeGate } from './script-wake-gate.js'
import {
  inheritScriptWork,
  ScriptWorkQueue,
  scriptWorkIO,
  scriptWorkWait,
} from './script-work-queue.js'
import { parseShopTrialParameters, runShopTrial } from './shop-trial.js'
import { idleFrameIndex, settleWalkAnimation, walkFrameIndex } from './sprite-anim.js'
import {
  resolveInitialSceneId,
  resolveStartupEntry,
  shouldShowOpeningMenu,
} from './startup-entry.js'
import { renderBattlePreview, renderSpriteGallery } from './static-previews.js'
import { loadGlyphs } from './text/glyph.js'
import { renderSpans } from './text/text-render.js'
import type { UseExecutionRequest } from './use-menu-state.js'
import { playVideo as playVideoOverlay } from './video-player.js'
import { inFormationRange, WorldCamera } from './world-camera.js'
import {
  type AutoOneShotAck,
  type AutoStepAck,
  type EntityChaseSlot,
  type EntityMotionSlot,
  type EntityMoveSlot,
  type EntityMoveSource,
  ForegroundPoseCadence,
  type MotionAuthority,
  type PartyMoveSlot,
  WorldMotionRuntime,
} from './world-motion-runtime.js'
import { chaseWaitMs, WORLD_STEP_MS as STEP_MS } from './world-motion-timing.js'
import { WorldScenePresentation } from './world-scene-presentation.js'
import { installWorldSnapshot } from './world-snapshot.js'

// Collision and trigger overlays use the same logical tile dimensions.
const TILE_W = 32
const TILE_H = 16

function get2dContext(
  c: HTMLCanvasElement,
  options?: CanvasRenderingContext2DSettings,
): CanvasRenderingContext2D {
  const context = c.getContext('2d', options)
  if (!context) throw new Error('reforge: 2d context 不可用')
  return context
}

/** Both boot.ts and the editor play page supply a loaded project. Importing the package needs no DOM. */
export async function bootGame(
  inputProject: LoadedCurrentProject,
  saveScope: SaveScope,
): Promise<void> {
  const boundSaveScope = assertSaveScopeProject(saveScope, inputProject.manifest.id)
  const params = new URLSearchParams(location.search)
  if (params.has('battle-trial') || params.has('skill'))
    throw new Error('旧试放链接或未授权独立试打请求；请从编辑器的战斗模拟器重新开始')
  const trial = parseShopTrialParameters(params)
  if (trial) {
    await runShopTrial(inputProject, trial)
    return
  }
  const canvas = document.getElementById('screen')
  if (!(canvas instanceof HTMLCanvasElement))
    throw new Error('bootGame: 页面缺 <canvas id="screen">')
  // Canvas settings apply only on first acquisition. Fades repeatedly read the screen.
  const ctx = get2dContext(canvas, { willReadFrequently: true })
  assertEngineChromeComplete()
  document.title = `${inputProject.manifest.name} · reforge`

  const canonicalScript = emptyWorldScriptState()
  const project = runtimeProjectView(inputProject, canonicalScript)
  if (params.has('gallery') || params.has('battle-preview')) {
    await loadPageImages(project)
    if (params.has('gallery'))
      await renderSpriteGallery(ctx, project, await loadStandardPalette(project.assetBase))
    else await renderBattlePreview(ctx, project, params)
    return
  }
  await startWithGameAudio(project.assetResolver, (audio, failed) =>
    bootWorld(
      { inputProject, canonicalScript, project, boundSaveScope, params, ctx },
      audio,
      failed,
    ),
  )
}

async function loadPageImages(project: RuntimeProjectView) {
  // ── 引擎 chrome(跨场景不变)──
  const [glyphs, cursorFrames] = await Promise.all([loadGlyphs(), loadCursorFrames()])
  // face 只有角色显式声明的少量资源；菜单与战斗同步绘制，启动时一次预载并 fail-loud。
  const faceImages = new Map<AssetId, ImageBitmap>()
  await Promise.all(
    Object.values(project.actorsById).map(async (actor) => {
      if (actor.face) faceImages.set(actor.face, await project.imageCache.load(actor.face, 'face'))
    }),
  )
  return { glyphs, cursorFrames, faceImages }
}

interface GamePage {
  inputProject: LoadedCurrentProject
  canonicalScript: WorldScriptState
  project: RuntimeProjectView
  boundSaveScope: SaveScope
  params: URLSearchParams
  ctx: CanvasRenderingContext2D
}

async function bootWorld(
  { inputProject, canonicalScript, project, boundSaveScope, params, ctx }: GamePage,
  audio: GamePageAudio,
  failed: AbortSignal,
): Promise<void> {
  const { bgm, sfx } = audio
  const { canvas } = ctx
  // The flattened view serves renderers. Scripts and saves always use the canonical project.
  const canonicalProject = inputProject
  const debugLayers = { collision: params.has('collision'), triggers: false }
  const motionProbeEntityId = import.meta.env.DEV ? params.get('motion-entity') : null
  const itemEquipDescribeCtx = {
    skillName: (id) => project.skills[id]?.name,
    actorName: (id) => {
      const actor = project.actorsById[id]
      return actor ? lookupText(actor.name, project.locale) : undefined
    },
    battleSpriteName: (id) => project.battleSpritesById[id]?.label,
  } satisfies EquipDescribeCtx
  // M4d-2:命中特效精灵 + 特效帧基表(跨战斗不变,懒载一次;demo 无此资产 → undefined 跳过 overlay)
  let effectSpriteP: Promise<import('./assets.js').LoadedSprite | undefined> | null = null
  const loadEffectOnce = () => {
    effectSpriteP ??= loadEffectSprite(project.assetBase).catch(() => undefined)
    return effectSpriteP
  }

  const { glyphs, cursorFrames, faceImages } = await loadPageImages(project)
  // DialogBox observes this cache as portraits load on demand.
  const portraits = new Map<AssetId, ImageBitmap>()

  const sceneResources = new SceneResources(canonicalProject.entryScene, {
    loadScene: (id) => loadScene(canonicalProject, id),
    loadAllScenes: () => loadAllScenes(canonicalProject),
    loadMap: (id) => loadSceneMap(project.assetBase, id, project.tilesets, project.mapIndex),
    loadPalette: () => loadStandardPalette(project.assetBase),
  })
  function getMapAssets(id: string): Promise<SceneMapAssets> {
    return sceneResources.map(id)
  }
  function getStandardPalette(): Promise<Palette> {
    return sceneResources.palette()
  }
  function getCanonicalScene(id: string): Promise<import('@type-pal/content').RuntimeSceneDef> {
    return sceneResources.canonical(id)
  }
  function getLifecycleReferences(): Promise<EntityLifecycleReferenceIndex> {
    return sceneResources.references()
  }
  /** RLE 索引帧组缓存；AssetId 共享解码，record 签名变化自动失效。 */
  const spriteCache = new SpriteAssetCache(96)

  const WORLD_SCALE = 4 // 逻辑 320×200 → 物理 1280×800;整数倍 + pixelated 保点阵锐利

  // Active scene owns prepared resources and page-action lifetime; host owns world/party commit.
  const activeScene = new ActiveScene<Canvas2DRenderer>(project.entryScene, (_entity, cue) => {
    if (cue.kind === 'sound') sfx.play(cue.asset)
  })
  const entityStaticBaseline = activeScene.entityStaticBaseline
  const entityActions = activeScene.actions
  type ActiveScriptRunner = { running: boolean }
  const player: { pos: GridPos } = { pos: { ...project.entryScene.entry.pos } }
  let facing: Facing = project.entryScene.entry.facing
  let authoredPartyFacing: { owner: ActiveScriptRunner; facing: Facing } | null = null
  // Small displacements animate the walk cycle, but unlike a new player
  // step they do not replace the leader pose the same script set at departure.
  let displacedParty: { owner: ActiveScriptRunner; facing: Facing; gesture: number | null } | null =
    null
  function clearArrivalPose(): void {
    displacedParty = null
    delete canonicalScript.vars['sys:arrivalGesture']
  }
  function presentArrivalPose(gesture: number): void {
    canonicalScript.vars['sys:arrivalGesture'] = gesture
    worldPresentation.setPartyGesture(gesture)
  }
  let walking = false
  let playerInputStride = false
  let stepFrame = 0 // 0..3 走帧相位(步进节拍 = advanceMoves 的全局世界拍)
  // Followers normally retrace the leader's trail. Only riders use a fixed carrier offset.
  let trail: TrailEntry[] = []
  const followerFrozen: (FollowerFrozen | null)[] = []
  const followerAuth = new Map<number, Extract<MotionAuthority, { kind: 'mount' }>>()
  const followerPos: ({ pos: GridPos; facing: Facing } | undefined)[] = [] // 派生(idx 0 空=队长)
  // 世界拍与 locomotion 注册必须早于 switchScene 首调；活动 scene/world 坐标仍由各自 owner 持有。
  const motion = new WorldMotionRuntime(STEP_MS)
  const poseCadence = new ForegroundPoseCadence()
  const screenShake = new ScreenShakePresentation()
  const worldPresentation = new WorldScenePresentation({
    canvas,
    context: ctx,
    worldScale: WORLD_SCALE,
    createCanvas: () => document.createElement('canvas'),
    contextFor: get2dContext,
    createRenderer: (context, scene) => new Canvas2DRenderer(context, scene.palette, scene.tiles),
  })
  /** D13-1 帧步进(K5):active=冻结墙钟推进,stepRequested=本帧强制一拍(STEP_MS)。 */
  const frames = new RuntimeFrameSession(STEP_MS)
  const scriptWork = new ScriptWorkQueue()
  const motionContinuations: (() => void)[] = []

  const cameraSession = new WorldCamera(
    () => player.pos,
    () => activeScene.bounds,
  )
  const camera = cameraSession.position
  function updateCamera(): void {
    cameraSession.update()
  }

  // 精灵解析(C0):实体 → actor/prop → sprites 注册表;玩家 = party[0] 的 ActorDef.spriteId。
  const requireSpriteDef = (spriteId: string | undefined, what: string): SpriteDef => {
    const def = spriteId ? project.spritesById[spriteId] : undefined
    if (!def)
      throw new Error(`reforge: ${what} 的精灵 "${spriteId ?? '(未解析)'}" 不在 sprites 注册表`)
    return def
  }
  // 入口点(开局档):每条入口完整拥有 startWorld；defaultEntryId 只选择直接启动项。
  const entryPoints = project.manifest.entryPoints
  const entryParam = params.get('entry')
  const sceneParam = params.get('scene')
  const entryResolution = resolveStartupEntry(project.manifest, entryParam)
  let bootEntry = entryResolution.selectedEntry
  if (entryResolution.invalidRequestedId)
    console.warn(`[boot] 入口点 "${entryResolution.invalidRequestedId}" 不存在,走直接启动项`)
  // 主菜单「读取进度」选定的存档槽:非空 → boot 尾走 doLoad 还原(跳过 onEnter 开场演出)。
  let bootLoadSlot: SlotId | undefined
  let openingObservation: OpeningMenuObservation | null = null
  let checkpointLoad: 'none' | 'loading' | 'loaded' | 'failed' = 'none'
  let runtimeObservationReady = false
  const readBootObservation = () =>
    Object.freeze({
      projectId: inputProject.manifest.id,
      entryId: bootEntry.id,
      opening: openingObservation,
      checkpointLoad,
    })
  if (import.meta.env.DEV) {
    const observation = Object.freeze({
      readBoot: readBootObservation,
      readRuntime: () => (runtimeObservationReady ? captureRuntimeObservation() : null),
    })
    Reflect.set(window, '__tpObserve', observation)
    failed.addEventListener('abort', () => {
      if (Reflect.get(window, '__tpObserve') === observation)
        Reflect.deleteProperty(window, '__tpObserve')
    })
  }
  // 存档存储 + 菜单 UI 资产提前建(菜单读档界面即用;总加载量与原先一致,仅提前到菜单前)。
  const saveStore: SaveStore =
    typeof indexedDB !== 'undefined'
      ? new IndexedDbSaveStore(boundSaveScope)
      : new MemorySaveStore(boundSaveScope)
  const defaultPortrait =
    project.actorsById['li-xiaoyao']?.portraits?.default ??
    Object.values(project.actorsById).find((actor) => actor.portraits)?.portraits?.default
  const menuAssets = await loadMenuAssets(project.items, project.imageCache, defaultPortrait)
  const playVideoAsset = async (asset: string | undefined, signal?: AbortSignal): Promise<void> => {
    if (!asset) return
    if (signal?.aborted) throw asyncIntentAbortError(`视频 ${asset} 所属 runner 已取消`)
    const src = await scriptWorkIO(project.assetResolver.urlFor(asset, 'video'), signal)
    if (signal?.aborted) throw asyncIntentAbortError(`视频 ${asset} 所属 runner 已取消`)
    if (signal) await atScriptMutation(signal, () => playVideoOverlay({ src, signal }))
    else await playVideoOverlay({ src }) // Startup runs before the gameplay gate exists.
    if (signal?.aborted) throw asyncIntentAbortError(`视频 ${asset} 所属 runner 已取消`)
  }
  const playVideoSequence = async (
    assets: readonly (string | undefined)[] | undefined,
    signal?: AbortSignal,
  ): Promise<void> => {
    for (const asset of assets ?? []) await playVideoAsset(asset, signal)
  }
  // 主菜单标题屏(?menu;dev 用 ?scene/?entry 直达跳过):照原版 FBP 2(盘0)+ 竖排 entryPoints + 读取进度。
  // 选开局项 → bootEntry(其 startWorld + 场景开局);选读档 → bootLoadSlot。(正式发布可翻默认走菜单,现 ?menu opt-in。)
  if (
    shouldShowOpeningMenu({
      menuRequested: params.has('menu'),
      explicitEntryMatch: entryResolution.explicitMatch,
      requestedSceneId: sceneParam,
      sceneIds: project.sceneIds,
    })
  ) {
    if (!params.has('skip-startup')) {
      await playVideoSequence([
        project.manifest.assets.roles['video.startupTrademark'],
        project.manifest.assets.roles['video.startupSplash'],
      ])
    }
    const menuBg = await loadEngineChromeImage('opening.default-title')
    const decision = await runOpeningMenuWithMusic(
      bgm,
      project.manifest.assets.roles['audio.openingMenuMusic'],
      () =>
        runOpeningMenu({
          ctx,
          glyphs,
          bg: menuBg,
          worldScale: WORLD_SCALE,
          items: entryPoints.map((e) => ({ id: e.id, label: e.label })),
          locale: project.locale,
          menuAssets,
          saveStore,
          ...(import.meta.env.DEV
            ? {
                observe: (snapshot: OpeningMenuObservation) => {
                  openingObservation = snapshot
                },
              }
            : {}),
        }),
    )
    openingObservation = null
    if (decision.kind === 'load') bootLoadSlot = decision.slotId
    else {
      const chosen = entryPoints.find((entry) => entry.id === decision.entryId)
      if (!chosen) throw new Error(`标题菜单返回未知入口 "${decision.entryId}"`)
      bootEntry = chosen
      await playVideoAsset(bootEntry.introVideo)
    }
  }
  // ?party=<id,id,…> dev 覆写开局队伍(验合击等多队员功能;满血在 buildWorld 后统一拉);首位应为世界队长
  const partyParam = params.get('party')
  const baseStartWorld = bootEntry.startWorld
  const bootStartWorld = partyParam
    ? {
        ...baseStartWorld,
        party: partyParam
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      }
    : baseStartWorld
  // world 是唯一 canonical 当前世界。旧渲染壳需要的平面脚本状态只存在于
  // runtimeScript 投影中，绝不回填 world、保存或脚本运行时。
  const world = buildWorld(
    bootStartWorld,
    canonicalProject.actorsById,
    canonicalProject.worldVariables,
    canonicalProject.poisonsById,
  )
  let sceneRuntimeStates: SceneRuntimeStates = {}
  const savedSceneRuntime = (sceneId: string): SceneRuntimeState | undefined =>
    Object.hasOwn(sceneRuntimeStates, sceneId) ? sceneRuntimeStates[sceneId] : undefined
  const automaticWaits = new Map<
    AbortSignal,
    { kind: AutomaticWaitKind; durationMs: number; timer: RuntimeWait }
  >()
  const restoredWaits = new Map<string, AutomaticWaitSnapshot>()
  const automaticActions = new Map<
    AbortSignal,
    { target: string; binding: SpriteActionBinding; awaited: boolean }
  >()
  const initialScript = world.script ?? emptyWorldScriptState()
  Object.assign(canonicalScript, structuredClone(initialScript))
  world.script = canonicalScript
  let runtimeScript = projectedWorldScriptScratch(canonicalScript, project.entryScene.id)
  if (!world.party[0]) throw new Error('reforge: 开局队伍不能为空')
  const worldMutationIntent = new AsyncIntentController()
  const loadIntent = new AsyncIntentController()
  const sceneSwitchIntent = new AsyncIntentController()
  let sourceExitFadeOwner: FadeOwner | undefined
  const scriptMutationIntent = new AsyncIntentController()
  const partyMutationIntent = new AsyncIntentController()
  const actorSpriteMutationIntents = new Map<string, AsyncIntentController>()
  const actorAppearanceMutationIntents = new Map<string, AsyncIntentController>()
  const actorSpriteOverrides = new Map<string, { def: SpriteDef; frames: LoadedSprite }>()
  const assertRunnerActive = (signal: AbortSignal | undefined, message: string): void => {
    if (signal?.aborted) throw asyncIntentAbortError(message)
  }
  const awaitRunner = <T>(
    promise: Promise<T>,
    signal: AbortSignal | undefined,
    message: string,
    io = true,
  ): Promise<T> => {
    if (!signal) return promise
    assertRunnerActive(signal, message)
    const pending = new Promise<T>((resolve, reject) => {
      let settled = false
      const finish = (result: { value: T } | { error: unknown }): void => {
        if (settled) return
        settled = true
        signal.removeEventListener('abort', abort)
        if ('error' in result) reject(result.error)
        else resolve(result.value)
      }
      const abort = (): void => finish({ error: asyncIntentAbortError(message) })
      signal.addEventListener('abort', abort, { once: true })
      if (signal.aborted) abort()
      void promise.then(
        (value) => finish({ value }),
        (error: unknown) => finish({ error }),
      )
    })
    return io ? scriptWorkIO(pending, signal) : pending
  }
  const syncRuntimeScriptScratch = (sceneId: string): void => {
    runtimeScript = projectedWorldScriptScratch(canonicalScript, sceneId)
  }
  const replaceWorld = (next: WorldState): void => {
    worldMutationIntent.invalidate()
    const replacement = structuredClone(next)
    replacement.script ??= emptyWorldScriptState()
    installWorldSnapshot(world, replacement, canonicalScript)
    syncRuntimeScriptScratch(activeScene.scene.id)
  }
  const actorMutationIntent = (
    intents: Map<string, AsyncIntentController>,
    actorId: string,
  ): AsyncIntentController => {
    const current = intents.get(actorId) ?? new AsyncIntentController()
    intents.set(actorId, current)
    return current
  }
  const invalidatePendingScriptMutations = (): void => {
    scriptMutationIntent.invalidate()
    partyMutationIntent.invalidate()
    for (const intent of actorSpriteMutationIntents.values()) intent.invalidate()
    for (const intent of actorAppearanceMutationIntents.values()) intent.invalidate()
  }
  const partySpriteDef = (character: (typeof world.party)[number]): SpriteDef => {
    const override = actorSpriteOverrides.get(character.template)
    if (override) return override.def
    const actor = project.actorsById[character.template]
    return requireSpriteDef(
      character.appearance?.spriteId ?? actor?.spriteId,
      `队员 ${character.template}`,
    )
  }
  const partyVisual = (
    character: (typeof world.party)[number],
  ): { def: SpriteDef; frames: LoadedSprite } | undefined => {
    const override = actorSpriteOverrides.get(character.template)
    if (override) return override
    const def = partySpriteDef(character)
    const frames = spriteCache.get(project.assetResolver, def.asset)
    return frames ? { def, frames } : undefined
  }
  const itemSoundAssets = (itemId: string): string[] => {
    const item = project.items[itemId]
    return [
      item?.use?.sound,
      item?.throw?.sound,
      item?.throw?.presentation?.kind === 'magic'
        ? item.throw.presentation.animation.sound
        : undefined,
    ].filter((asset): asset is string => !!asset)
  }
  const itemPrivateCommands = (itemId: string) =>
    (canonicalProject.items[itemId]?.use?.effects ?? []).flatMap((effect) =>
      effect.kind === 'itemPrivateScript' ? [effect.script.body] : [],
    )
  const prepareItemSounds = async (
    itemId: string,
    signal = new AbortController().signal,
  ): Promise<void> => {
    const scripted = await collectScriptSoundAssets(
      itemPrivateCommands(itemId),
      canonicalProject.sharedScripts,
      signal,
      project.spritesById,
    )
    await sfx.prepare([...itemSoundAssets(itemId), ...scripted])
  }
  const prepareSceneSounds = async (def: SceneDef, worldView: WorldState): Promise<void> => {
    const canonicalScene = await getCanonicalScene(def.id)
    // Warm scene-local portraits alongside sound preparation. Only a live
    // dialogue may publish a bitmap. Failed speculative reads are retried there.
    const faces = new Set(
      collectCommandAssetReferences(canonicalScene)
        .filter((ref) => ref.expectedKind === 'portrait')
        .map((ref) => ref.asset),
    )
    void Promise.allSettled(
      [...faces].map(async (asset) => project.imageCache.load(asset, 'portrait')),
    )
    const currentItems = new Map(
      worldView.inventory.flatMap((entry) => {
        const item = project.items[entry.itemId]
        return entry.count > 0 && item ? [[item.id, item] as const] : []
      }),
    )
    for (const item of usableItems(worldView, project.items)) currentItems.set(item.id, item)
    const sounds = await collectSceneSoundAssets({
      scene: canonicalScene,
      activeEntities: def.entities,
      inventoryItems: [...currentItems.values()],
      additionalRoots: [...currentItems.keys()].flatMap(itemPrivateCommands),
      sharedScripts: canonicalProject.sharedScripts,
      spritesById: project.spritesById,
      signal: new AbortController().signal,
    })
    await sfx.prepare(sounds)
  }
  const ditherTransition = new DitherTransitionController<ImageData>()
  const sceneEntrySession = new SceneEntrySession<ImageData>()
  let lastRevealedEntry = 0
  const frameSequenceReader = new FrameSequenceReader(project.assetResolver)
  const frameAnimationPresentation = new FrameAnimationPresentationState()
  let frameAnimationPlaybackAbort: AbortController | null = null
  let frameAnimationAbortCleanup: (() => void) | null = null
  let frameAnimationLayerCanvas: HTMLCanvasElement | null = null
  const writeFrameAnimationLayer = (frame: FrameAnimationFrameSnapshot): void => {
    if (!frameAnimationLayerCanvas) frameAnimationLayerCanvas = document.createElement('canvas')
    const layer = frameAnimationLayerCanvas
    layer.width = frame.width
    layer.height = frame.height
    const layerCtx = get2dContext(layer)
    const image = layerCtx.createImageData(frame.width, frame.height)
    image.data.set(frame.rgba)
    layerCtx.putImageData(image, 0, 0)
  }
  /** 帧动画播放器只更新 Cinematic Layer，不直接操作主画布或 DOM 层级。 */
  const presentFrameAnimationFrame = (frame: FrameAnimationFrameSnapshot, owner: number): void => {
    if (!frameAnimationPresentation.present(frame, owner))
      throw asyncIntentAbortError('frame animation presentation owner changed')
    writeFrameAnimationLayer(frame)
    screenShake.advance()
  }
  /** 首段资源加载期间冻结当前完整输出；连续段已有上一张末帧，不再另取世界帧。 */
  const beginFrameAnimationPlayback = (): number => {
    let fallback: FrameAnimationFrameSnapshot | undefined
    if (!frameAnimationPresentation.hasBufferedFrame) {
      const current = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const captured: FrameAnimationFrameSnapshot = {
        width: current.width,
        height: current.height,
        rgba: new Uint8ClampedArray(current.data),
      }
      fallback = captured
      writeFrameAnimationLayer(captured)
    }
    return frameAnimationPresentation.beginPlayback(fallback)
  }
  const resetFrameAnimationPresentation = (): void => {
    frameAnimationPresentation.reset()
    const controller = frameAnimationPlaybackAbort
    frameAnimationPlaybackAbort = null
    const cleanup = frameAnimationAbortCleanup
    frameAnimationAbortCleanup = null
    cleanup?.()
    controller?.abort()
    frameAnimationLayerCanvas = null
  }
  /** Presentation Pass 2：在 World Layer 之上合成 Cinematic Layer。 */
  const drawCinematicLayer = (): boolean => {
    if (!frameAnimationPresentation.visibleFrame || !frameAnimationLayerCanvas) return false
    ctx.save()
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(frameAnimationLayerCanvas, 0, 0, canvas.width, canvas.height)
    ctx.restore()
    return true
  }
  let ditherZeroFrameMatchesBackup: boolean | null = null
  let ditherZeroFrameDiffersFromTarget: boolean | null = null
  const ditherDebugState = () => {
    const active = ditherTransition.active
    const zeroFrame = {
      zeroFrameMatchesBackup: ditherZeroFrameMatchesBackup,
      zeroFrameDiffersFromTarget: ditherZeroFrameDiffersFromTarget,
    }
    if (active) {
      const pr =
        active.startedAt === null
          ? 0
          : active.durationMs <= 0
            ? 1
            : Math.max(0, Math.min(1, (performance.now() - active.startedAt) / active.durationMs))
      return {
        active: true,
        pending: false,
        pr,
        step: active.lastStep,
        hasTarget: !!active.target,
        hasPlan: !!active.plan,
        prepareMs: active.prepareMs,
        source: active.source,
        algorithm: 'source-level-target-band',
        ...zeroFrame,
      }
    }
    const entry = sceneEntrySession.active
    return entry?.phase === 'preparing' && entry.reveal.kind === 'dither'
      ? {
          active: false,
          pending: true,
          pr: 0,
          step: -1,
          hasTarget: false,
          targetSceneId: entry.targetSceneId,
          source: 'entry',
          algorithm: 'source-level-target-band',
          ...zeroFrame,
        }
      : {
          active: false,
          pending: false,
          pr: 0,
          step: -1,
          hasTarget: false,
          algorithm: 'source-level-target-band',
          ...zeroFrame,
        }
  }
  const sceneEntryDebugState = () => {
    const active = sceneEntrySession.active
    return active
      ? {
          active: true,
          token: active.token,
          sourceSceneId: active.sourceSceneId,
          targetSceneId: active.targetSceneId,
          phase: active.phase,
          reveal: active.reveal,
          hasSourceFrame: true,
        }
      : { active: false }
  }
  const syncDitherDebugDataset = (): void => {
    if (!import.meta.env.DEV) return
    canvas.dataset.rfScene = activeScene.scene.id
    canvas.dataset.rfDither = JSON.stringify(ditherDebugState())
    canvas.dataset.rfSceneEntry = JSON.stringify(sceneEntryDebugState())
    canvas.dataset.rfRender = JSON.stringify({
      fadeBlack: fadeDriver.value,
      position: player.pos,
      facing,
      scriptRunning: !!runner,
      dialogActive: dialogBox.active,
      frameAnimationLayerMode: frameAnimationPresentation.mode,
      frameAnimationLayerVisible: frameAnimationPresentation.visibleFrame !== undefined,
    })
    if (motionProbeEntityId) {
      const entity = activeScene.scene.entities.find(
        (candidate) => candidate.id === motionProbeEntityId,
      )
      canvas.dataset.rfMotionEntity = JSON.stringify({
        scene: activeScene.scene.id,
        worldTick: motion.worldTick,
        id: motionProbeEntityId,
        present: entity !== undefined,
        ...(entity
          ? {
              pos: entity.pos,
              facing: entity.facing ?? 'down',
              gait: motion.gaitPhase(entity.id) ?? null,
            }
          : {}),
      })
    } else delete canvas.dataset.rfMotionEntity
  }
  const markSceneLoad = (from: string, to: string, step: string): void => {
    if (import.meta.env.DEV) canvas.dataset.rfSceneLoad = JSON.stringify({ from, to, step })
  }
  // dev ?party:强制的队员拉满 HP/MP,确保 healthy(否则如赵灵儿初始 28/240 = 濒死,合击项灰)
  if (partyParam)
    for (const c of world.party) {
      c.hp = c.maxHP
      c.mp = c.maxMP
    }
  if (import.meta.env.DEV) {
    // A late startup failure can only withdraw the getters it installed.
    const probes = {
      __rfWorld: () => world,
      __rfScene: () => activeScene.scene,
      __rfDither: ditherDebugState,
      __rfSceneEntry: sceneEntryDebugState,
    }
    failed.addEventListener('abort', () => {
      for (const [name, get] of Object.entries(probes))
        if (Object.getOwnPropertyDescriptor(window, name)?.get === get)
          Reflect.deleteProperty(window, name)
    })
    for (const [name, get] of Object.entries(probes))
      Object.defineProperty(window, name, { get, configurable: true })
  }
  const currentWorldSnapshot = (): WorldState => structuredClone(world)
  syncRuntimeScriptScratch(project.entryScene.id)

  type SceneSwitchPlan = PreparedScene<Canvas2DRenderer>
  type SceneFollowState = NonNullable<StoredSavePayload['formation']>
  const scenePreparation = new ScenePreparer(project.actorsById, {
    actorOverrides: () => actorSpriteOverrides,
    canonicalScene: (id) => getCanonicalScene(id),
    map: (id) => getMapAssets(id),
    palette: () => getStandardPalette(),
    requireSprite: (id, where) => requireSpriteDef(id, where),
    loadSprite: (asset) => spriteCache.load(project.assetResolver, asset),
    prepareSounds: (def, candidate) => prepareSceneSounds(def, candidate),
    createRenderer: (pal, assets) => new Canvas2DRenderer(ctx, pal, assets.tilesets),
  })
  /** No additional await: preparation freezes its inputs synchronously on entry. */
  function prepareSceneSwitch(
    sceneId: string,
    worldView: WorldState,
    spawn?: RuntimeSceneSpawn,
    useActorOverrides = true,
    scriptState?: WorldScriptState,
  ): Promise<SceneSwitchPlan> {
    return scenePreparation.prepare(sceneId, worldView, spawn, useActorOverrides, scriptState)
  }
  function assertSceneSwitchPlanCurrent(plan: SceneSwitchPlan, worldView: WorldState): void {
    scenePreparation.assertCurrent(plan, worldView)
  }

  function prepareSceneActions(
    scene: SceneDef,
    sprites: ReadonlyMap<string, SpriteDef>,
    saved: SceneRuntimeState | undefined,
  ): (() => void) | undefined {
    if (!saved) return undefined
    return entityActions.prepareRestore(saved.actions, (id, binding, slot) => {
      const entity = scene.entities.find((value) => value.id === id)
      const sprite = sprites.get(id)
      if (!entity || !sprite) throw new Error(`scene runtime action: ${scene.id}/${id} 没有精灵`)
      if (slot === 'base') {
        const base = entity.pages?.[0]?.animation
        if (
          !base ||
          base.sprite !== binding.sprite ||
          base.action !== binding.action ||
          base.loop !== binding.loop ||
          (base.startAtMs ?? 0) !== (binding.startAtMs ?? 0)
        )
          throw new Error(`scene runtime action: ${scene.id}/${id} 页动作不匹配`)
      }
      const loaded = spriteCache.get(project.assetResolver, sprite.asset)
      if (!loaded) throw new Error(`scene runtime action: ${scene.id}/${id} 精灵未预检`)
      return resolveSpriteActionBinding(
        sprite,
        binding,
        loaded.frames.length,
        `scene runtime ${scene.id}/${id}`,
      )
    })
  }

  /** 所有 await 已结束后的同步提交点；失败预检不会留下新 world + 旧 scene。 */
  function commitSceneSwitch(
    plan: SceneSwitchPlan,
    worldView: typeof world,
    applySceneMusic = true,
    restoreActions?: () => void,
    followState?: SceneFollowState,
    inheritedStride = 0,
  ): void {
    spriteCache.prune(plan.neededSprites)
    resetFrameAnimationPresentation()
    activeScene.commit(plan, restoreActions)
    player.pos = plan.spawn.pos
    facing = plan.spawn.facing
    authoredPartyFacing = null
    clearArrivalPose()
    worldPresentation.clearPartyPoses()
    delete canonicalScript.vars['sys:partyLayer']
    // 常驻屏幕波仅属于当前场景。目标入场脚本可重设，读档则恢复原场景的值。
    delete canonicalScript.vars['sys:screenWave']
    delete canonicalScript.vars['sys:waveProgression']
    walking = false
    stepFrame = inheritedStride
    // 定点落位按朝向铺满新轨迹。原地切场沿用来源队形和之前的脚迹。
    trail = followState?.trail ?? seedFormationTrail(player.pos, facing)
    followerFrozen.length = 0
    if (followState) followerFrozen.push(...followState.frozen)
    followerPos.length = 0
    followerAuth.clear() // 跨场景回 follow(骑乘/站位权威是演出期瞬时态,不跨场景)
    motion.resetCadence() // 世界拍相位随场景重置
    updateCamera()
    // 场景 BGM:字段缺省 = 延续；AssetId = 切曲；null = 显式停曲。
    if (applySceneMusic && plan.def.music !== undefined) {
      worldView.audio ??= {}
      worldView.audio.currentMusic = plan.def.music
      if (plan.def.music === null) bgm.stop()
      else bgm.play(plan.def.music)
    }
  }

  /**
   * 切场景(M2c):先准备全部 map/palette/sprite/sound，再在一个同步点提交。boot 也走此路径。
   */
  async function switchScene(
    sceneId: string,
    spawn?: RuntimeSceneSpawn,
    beforeCommit?: () => void,
    useActorOverrides = true,
  ): Promise<void> {
    const sceneToken = sceneSwitchIntent.begin()
    setSourceExitFadeOwner(undefined)
    const worldToken = worldMutationIntent.capture()
    const plan = await prepareSceneSwitch(sceneId, world, spawn, useActorOverrides)
    sceneSwitchIntent.assertCurrent(sceneToken, `切场景 ${sceneId} 已被更新请求取代`)
    worldMutationIntent.assertCurrent(worldToken, `切场景 ${sceneId} 时所属世界已失效`)
    assertSceneSwitchPlanCurrent(plan, world)
    const saved =
      beforeCommit && sceneId === activeScene.scene.id
        ? captureSceneRuntime(currentWorldSnapshot())
        : savedSceneRuntime(sceneId)
    const restoreActions = prepareSceneActions(plan.def, plan.entityDefs, saved)
    beforeCommit?.()
    commitSceneSwitch(plan, world, true, restoreActions)
  }

  // 初始场景:?scene=<id> dev 直达(须在 index),否则 manifest 入口。
  // ?pos=col,row(&facing=)覆盖落点 —— X5 跳转预览:编辑器「引擎试玩」跳到事件现场。
  // 场景优先级:?scene dev 直达 > 选中入口点；只覆盖场景，不更换入口世界。
  const initialSceneId = resolveInitialSceneId(sceneParam, project.sceneIds, bootEntry)
  const posParam = params.get('pos')?.split(',').map(Number)
  const spawnPos =
    posParam?.length === 2 && posParam.every(Number.isFinite)
      ? { col: expectDefined(posParam[0]), row: expectDefined(posParam[1]), height: 0 }
      : undefined
  const facingParam = params.get('facing')
  const initialFacing =
    facingParam === 'up' ||
    facingParam === 'down' ||
    facingParam === 'left' ||
    facingParam === 'right'
      ? facingParam
      : undefined
  const initialSpawn: SceneSpawn = spawnPos
    ? { pos: spawnPos, ...(initialFacing ? { facing: initialFacing } : {}) }
    : initialFacing
      ? { facing: initialFacing }
      : {}
  await switchScene(initialSceneId, initialSpawn)
  const dialogBox = new DialogBox(
    ctx,
    glyphs,
    cursorFrames,
    portraits,
    project.locale,
    menuAssets.scroll,
  )

  // ══ M3a 脚本运行时(设计 §4:driver Promise + AbortSignal;tick 驱动计时/淡入淡出)══
  let runner: ActiveScriptRunner | null = null
  // Only the outer interactive runner owns this marker. Inline trigger children keep their own
  // stack below so chasePlayer(self) can recognise that the trigger is already executing instead
  // of trying to acquire the same coordinator lease recursively.
  let runnerTriggerOwnerId: string | null = null
  const inlineTriggerOwners = new Set<string>()
  const pendingTouchTrigger = new DeferredTouchTrigger()
  const entityTriggerRevision = new Map<string, number>()
  const bumpEntityTriggerRevision = (entityId: string): void => {
    entityTriggerRevision.set(entityId, (entityTriggerRevision.get(entityId) ?? 0) + 1)
    pendingTouchTrigger.clearEntity(entityId)
  }
  let scriptRuntime: ScriptProjectRuntime | null = null
  /** X1 自动存档:本次演出链切过场景 → 整链(含排队 onEnter)收尾后静默写 auto 槽。 */
  let sceneChangedByScript: false | 'arrival' | 'settling' = false
  let scriptAbort: AbortController | null = null
  const itemUseSession = new ItemUseSession()
  // 预检确认有入场脚本后只排队场景 ID。当前脚本结束时须仍在该场景，再从场景定义执行 onEnter。
  let pendingOnEnter: string | null = null
  // A scene-entry script owns the first visible setup. Do not let background auto runners
  // mutate the freshly materialized scene before that entry has completed.
  let autoRunnersPendingForEntry = false
  // Retain restored auto poses while the authored no-entry fade is pending.
  // A restored auto gait is already a valid projected pose during that interval.
  let autoRunnersGatePending: 'source' | 'modern' | undefined
  const fadeDriver = new SupersedingFadeDriver(0) // 0 透明 → 1 全黑；新事务连续接管并兑现旧 Promise
  let fadeCurtain: FadeColor = 'black'
  let fadeDirection: 'in' | 'out' = 'out'
  const gameOverPresentation = new GameOverPresentation()
  let ordinaryDefeatSignal: AbortSignal | undefined
  const paletteFadeMs = 600 // PAL_FadeOut(1) and PAL_FadeIn(1), 60 palette steps at 10ms.
  type VictoryReturn = {
    fade: SupersedingFadeDriver
    revealingWorld: boolean
    worldStartedAt?: number
    finishFrame?: () => void
  }
  // Retain the clean battle layer so the loot dialogue and its backdrop receive one tint together.
  const victoryBackdrops = new WeakMap<BattleSession, ImageData>()
  let victoryFrame:
    | { frame: ImageData; tint: AmbienceTint; signal: AbortSignal; returning?: VictoryReturn }
    | undefined
  let worldBattleEntry: BattleEntryPresentation | undefined
  let hostileEncounter:
    | {
        signal: AbortSignal
        entry?: BattleEntryPresentation
        abort(): void
        commitVictory?: () => void
        commitEnemyFlight(): void
      }
    | undefined
  /** 0x76/ShowFBP 的黑屏保持事务；只存在呈现层，不能进入 WorldState/SAVE。 */
  const screenHold = new ScreenHoldTransaction()
  const ownedBlackMatte = (): boolean => {
    const hold = screenHold.active
    return hold !== null && fadeDriver.value === 1 && fadeDriver.ownsValue(hold.owner)
  }
  // ── W6 氛围(昼夜):全帧 multiply 滤镜(docs/phase2/archive/designs/ambience-design.md)──
  // world.ambience 是权威(随存档);此处只是显示态:当前乘色 + 300ms 切换过渡。
  // 纯视觉、无输入门、自终止 —— 不属于「需要收尾人的 time-based 状态」。
  const AMBIENCE_FADE_MS = 300
  let ambienceShown = resolveAmbienceTint(world.ambience, project.ambiences)
  let ambienceFx: { from: [number, number, number]; start: number; durMs?: number } | null = null
  /** 世界态氛围变化后瞬时同步显示(读档/新档;不播过渡)。 */
  const syncAmbience = (): void => {
    ambienceShown = resolveAmbienceTint(world.ambience, project.ambiences)
    ambienceFx = null
  }
  /** 帧滤镜:两条出帧路径(大世界 render() 尾 + 战斗分支)都调;恒等色零开销跳过。 */
  const applyAmbienceTint = (): void => {
    if (ambienceFx) {
      const t = (frames.now - ambienceFx.start) / (ambienceFx.durMs ?? AMBIENCE_FADE_MS)
      ambienceShown = lerpTint(
        ambienceFx.from,
        resolveAmbienceTint(world.ambience, project.ambiences),
        t,
      )
      if (t >= 1) ambienceFx = null
    }
    compositeAmbienceTint(ctx, ambienceShown, canvas.width, canvas.height)
  }
  let scriptDialogResolve: (() => void) | null = null
  // ~NN 自动收尾时保留最后已呈现帧一拍。若下一条立即 loadScene，它会在重画前取走该帧。
  let preserveClosedDialogFrame = false
  let fadingSourceFrame: ImageData | undefined
  let presentedBattleFrame = false
  let presentedWorldDialogue = false
  let touchLandingSceneSession: string | undefined
  let touchLandingStep:
    | { pos: GridPos; facing: Facing; stepFrame: number; firstEffect: boolean }
    | undefined
  let automaticContactPose: AbortSignal | undefined
  let visibleTouchTurn:
    | {
        sceneSession: string
        signal: AbortSignal
        step: typeof touchLandingStep
      }
    | undefined
  let worldOutputComposed = false
  let scriptedPartyLandingNeedsPaint = false
  // A foreground walk can finish inside another touch zone. Give control back for
  // one field step, then resolve the live trigger again from the actual position.
  let lastScriptedFoot: { signal: AbortSignal; pos: GridPos } | undefined
  let releasedTouch:
    | { target: EntityDef; hadInputStep: boolean; replacement?: () => boolean; faceParty?: boolean }
    | undefined
  let nativeTouchLaunch:
    | {
        tick: number
        position: GridPos
        facing: Facing
        stepFrame: number
        walking: boolean
        needsVisiblePaint: boolean
        presented: boolean
        resume(): void
      }
    | undefined
  // A conversation or battle can outlive the contact's presentation tick.
  // Its departure history belongs to that trigger until the party moves or changes scene.
  const contactOrigins = new WeakMap<
    AbortSignal,
    { session: string; position: GridPos; stride: number }
  >()
  function contactStride(signal: AbortSignal | undefined) {
    if (!signal || signal !== scriptAbort?.signal) return
    const origin = contactOrigins.get(signal)
    if (origin?.session === currentMotionSceneSessionId() && origin.position === player.pos)
      return origin.stride
  }
  let nativeTouchBody:
    | {
        signal: AbortSignal
        tick: number
        sceneSession: string
        step: typeof touchLandingStep
        presented: boolean
      }
    | undefined
  const touchOwnsAutoSafePoint = (): boolean =>
    nativeTouchLaunch !== undefined || pendingTouchTrigger.blocksAutoSafePoint
  // ── 商店/当铺(openShop 阻塞脚本至关店;UI 态 + 关店 resolve)──
  let shop: { ui: ShopUiState; resolve: () => void } | null = null
  // ── R13-4 脚本二选一：独立于系统菜单业务的中央 FIFO + dedicated held-frame。──
  const scriptConfirmModal = new ScriptConfirmModalQueue<ImageData>()
  const scriptExecutionGateWaiters: {
    signal: AbortSignal
    resolve: () => void
    reject: (error: Error) => void
    abort: () => void
  }[] = []
  interface AutoActivation {
    entityId: string
    controller: AbortController
    epoch: number
    sceneSessionId: string
    firstWorldTick: number
    stepBeat?: { now: number; elapsedMs: number }
    poseBeat?: { now: number; elapsedMs: number }
  }
  // A timer and a foreground contact may become ready together. The trigger
  // gets its first uninterrupted turn before its previous routine may write.
  // Identity matters: its replacement is eligible immediately.
  const yieldingToTrigger = new Set<AutoActivation>()
  const autoWakeGate = new ScriptWakeGate()
  const touchBeatGate = new ScriptWakeGate()
  const autoActivations = new Map<string, AutoActivation>()
  // A background action can outlive its owner's command stream. Its cancellation lifetime
  // still ends when that selected behavior is replaced, hidden, removed or leaves the scene.
  const automaticActionOwners = new Map<string, AbortController>()
  const autoActivationBySignal = new WeakMap<AbortSignal, AutoActivation>()
  let nextAutoActivationEpoch = 1
  const canActivateScriptConfirm = (): boolean =>
    !shop && !menus.active && !rewardGainQueue.active && !battleHost.active
  const activateScriptConfirm = (): void => {
    scriptConfirmModal.activateIfPossible(canActivateScriptConfirm(), () =>
      ctx.getImageData(0, 0, canvas.width, canvas.height),
    )
  }
  const resumeScriptExecutionGates = (): void => {
    autoWakeGate.notify()
    if (scriptConfirmModal.active) return
    for (const waiter of scriptExecutionGateWaiters.splice(0)) {
      waiter.signal.removeEventListener('abort', waiter.abort)
      waiter.resolve()
    }
  }
  const waitForScriptModal = (signal: AbortSignal): Promise<void> | void => {
    if (!scriptConfirmModal.active) return
    return scriptWorkWait<void>(signal, (resolve, reject) => {
      const waiter = {
        signal,
        resolve,
        reject,
        abort: () => {},
      }
      waiter.abort = () => {
        const index = scriptExecutionGateWaiters.indexOf(waiter)
        if (index >= 0) scriptExecutionGateWaiters.splice(index, 1)
        signal.removeEventListener('abort', waiter.abort)
        reject(asyncIntentAbortError('脚本确认框冻结期间 runner 已取消'))
      }
      scriptExecutionGateWaiters.push(waiter)
      signal.addEventListener('abort', waiter.abort, { once: true })
      if (signal.aborted) waiter.abort()
    })
  }
  const scriptExecutionGateOpen = (signal: AbortSignal, boundary?: ScriptGateBoundary): boolean => {
    signal.throwIfAborted()
    if (scriptConfirmModal.active) return false
    const activation = autoActivationBySignal.get(signal)
    if (!activation) return true
    const ownerId = activation.entityId
    if (autoActivations.get(ownerId) !== activation)
      throw asyncIntentAbortError(`auto 实体 ${ownerId} activation 已被替换`)
    if (motion.worldTick < activation.firstWorldTick) return false
    if (yieldingToTrigger.has(activation) && !boundary?.committed) return false
    if (sourceExitFadeOwner !== undefined || battleOwnsScene()) return false
    const entity = activeScene.scene.entities.find((candidate) => candidate.id === ownerId)
    if (!entity) throw asyncIntentAbortError(`auto 实体 ${ownerId} 已离场`)
    return (
      (boundary?.committed === true || authority.get(ownerId)?.kind !== 'script') &&
      (boundary?.kind === 'settlement' ||
        autoActivationSafePointOpen(
          entityLifecycleGates(entity, { hasAuto: true }).autoAllowed,
          touchOwnsAutoSafePoint(),
        ))
    )
  }
  const waitForScriptGameplay = (
    signal: AbortSignal,
    boundary?: ScriptGateBoundary,
  ): Promise<void> | void => {
    if (!autoActivationBySignal.has(signal)) return waitForScriptModal(signal)
    return autoWakeGate.wait(signal, () => scriptExecutionGateOpen(signal, boundary))
  }
  const atScriptMutation = <T>(signal: AbortSignal | undefined, action: () => T): Promise<T> =>
    signal
      ? atScriptExecutionGate(
          { gate: waitForScriptGameplay, gateOpen: scriptExecutionGateOpen },
          signal,
          undefined,
          action,
        )
      : Promise.resolve(action())
  // WorldScenePresentation owns 0x87 frame overrides, party gesture, shake and wave draw state.
  const battlePreparation = new BattleLaunchPreparation(
    {
      actorsById: project.actorsById,
      skills: project.skills,
      items: project.items,
      locale: project.locale,
      enemiesById: project.enemiesById,
      enemyTeamsById: project.enemyTeamsById,
      battleSpritesById: project.battleSpritesById,
      battleFields: project.battleFields,
      poisonsById: project.poisonsById,
      sharedScripts: canonicalProject.sharedScripts,
    },
    {
      assetBase: project.assetBase,
      reader: project.assetResolver,
      imageCache: project.imageCache,
      spriteCache: project.battleSpriteCache,
      soundRoles: project.manifest.assets.roles,
      portraits,
      faces: faceImages,
      palette: () => activeScene.palette,
      chrome: { glyphs, ui: menuAssets, battleIcons: menuAssets.battleIcons, dialogBox },
      sfx,
      loadEffect: loadEffectOnce,
    },
    {
      readWorld: () => world,
      readScene: () => activeScene.scene,
      debugLeaders: () => {
        const params = new URLSearchParams(location.search)
        return {
          dualLeader: params.has('dualattack') ? (world.party[0]?.id ?? null) : null,
          allLeader: params.has('attackall') ? (world.party[0]?.id ?? null) : null,
        }
      },
    },
  )
  const battleHost = new BattleHost(
    battlePreparation,
    {
      readWorld: () => world,
      exitFrameStep: () => frames.resetStep(),
      captureScriptOwner: (team) => {
        const token = scriptMutationIntent.capture()
        return () => scriptMutationIntent.assertCurrent(token, `${team} 战斗启动脚本已失效`)
      },
      settleVictory: (session, playVictory) =>
        settleBattleVictory(session, world, canonicalProject, playVictory, undefined, {
          deferRecovery: true,
        }),
      finishWorld: (session, result) =>
        finishBattleWorldState(session, result, world, canonicalProject),
      commitEnemyFlight: (owner) => {
        const encounter = hostileEncounter
        if (encounter?.signal === owner) encounter.commitEnemyFlight()
      },
      worldDefeatFrameCapture: (signal) =>
        ordinaryDefeatSignal === signal ? () => gameOverPresentation.hold(ctx, signal) : undefined,
      worldPresentation: (signal, scripted, opening) => {
        const encounter = hostileEncounter?.signal === signal ? hostileEncounter : undefined
        const entry =
          encounter?.entry ??
          (scripted
            ? new BattleEntryPresentation(
                ctx.getImageData(0, 0, canvas.width, canvas.height),
                WORLD_SCALE,
                frames.now,
                signal,
              )
            : undefined)
        if (!entry) return undefined
        const releasePage = scripted && dialogBox.retainBattleEntry(opening)
        if (scripted && !dialogBox.active && dialogBox.visible && !releasePage) {
          dialogBox.close()
        }
        worldBattleEntry = entry
        syncAutomaticWaits()
        const clearEntry = () => {
          releasePage?.()
          signal.removeEventListener('abort', clearEntry)
          if (worldBattleEntry === entry) {
            worldBattleEntry = undefined
            if (!battleHost.active) syncAutomaticWaits()
          }
        }
        signal.addEventListener('abort', clearEntry, { once: true })
        return {
          abortEntry: () => {
            clearEntry()
            encounter?.abort()
            entry.cancel()
          },
          fadeOnVictory: encounter?.commitVictory !== undefined,
          showEntry: async (session) => {
            try {
              await entry.show(() => {
                session.render(ctx, WORLD_SCALE)
                applyAmbienceTint()
              })
            } finally {
              clearEntry()
            }
          },
        }
      },
      presentVictory: async (owner, signal, finish, session) => {
        const runtime = expectDefined(scriptRuntime)
        const held: NonNullable<typeof victoryFrame> = {
          frame: expectDefined(victoryBackdrops.get(session)),
          tint: ambienceShown,
          signal,
        }
        victoryBackdrops.delete(session)
        victoryFrame = held
        const releaseWork = inheritScriptWork(owner, signal)
        try {
          const lease = registeredScriptActivityLease(runtime.host, runtime.coordinator, owner)
          if (lease)
            await withRegisteredScriptActivityLineage(
              runtime.host,
              runtime.coordinator,
              signal,
              lease,
              finish,
            )
          else await finish()
          assertRunnerActive(signal, '战斗胜利呈现已取消')
          const encounter = hostileEncounter
          if (encounter?.signal === owner && encounter.commitVictory) {
            encounter.commitVictory()
            await fadeFromVictory(held)
          }
        } finally {
          releaseWork()
          if (victoryFrame === held) {
            dialogBox.releaseBattleVictory(signal)
            victoryFrame = undefined
          }
        }
      },
      runDefeated: async (definitions, signal, assertCurrent) => {
        const scripted = definitions.filter((def) => def.onDefeated?.length)
        if (scripted.length && !scriptRuntime)
          throw new Error('enemy onDefeated 需要 canonical script runtime')
        for (const def of scripted) {
          await expectDefined(scriptRuntime).runCommands(expectDefined(def.onDefeated), {
            signal,
            timing: 'interactive',
          })
          assertCurrent()
        }
      },
      recoverVictory: () => recoverBattleParty(world.party),
      restoreSceneSounds: () => prepareSceneSounds(activeScene.scene, world),
      publishDebug: (session) => {
        syncAutomaticWaits()
        if (import.meta.env.DEV) (window as { __rfBattle?: unknown }).__rfBattle = session
      },
      reportReadiness: (team, stage, error, fatal) =>
        console.error(`[sfx readiness] ${team} ${stage}${fatal ? ' fatal' : ' degraded'}`, error),
      reportRestoreFailure: (error) =>
        console.error('[sfx readiness] fatal 后恢复场景工作集失败', error),
    },
    {
      bgm,
      locale: project.locale,
      victory: (boss) =>
        project.assetResolver.assetForRole(
          boss ? 'audio.bossVictoryMusic' : 'audio.normalVictoryMusic',
        ),
    },
  )
  const loadBlackMs = 50
  let loadReveal: { fadeAt?: number } | undefined
  // ── M3b 走位/动画驱动(abort 全兑现)。**全局 100ms 世界拍**:玩家步进与脚本走位共拍
  //    推进 —— 曾各自累加(玩家 100ms / NPC 130ms)错相,高频渲染把错拍中间帧全画出来,
  //    同屏对走 NPC 呈「退 16 进 8」锯齿(2026-07-05 作者报抖动/速度怪;原版全世界一 tick 同拍)。
  //    速度 = 原版速度码 px/拍(scene.c:887-888 NPCWalkOneStep x±2s,y±1s;本 grid 1 格
  //    = 16/8px → s/8 格/拍)。迁移器 SPEED 表 2/3/4/8 → slow/normal/fast/run 1:1。
  //    ! 曾「半格/SPEED_MS」:0.5 格=8/4px 量子≠原版 6/3px,注释还把半格错标成 16/8px。
  const runInlineEntityTrigger = async (
    entityId: string,
    signal: AbortSignal,
  ): Promise<boolean> => {
    if (inlineTriggerOwners.has(entityId)) return true
    inlineTriggerOwners.add(entityId)
    try {
      const canonical = sceneResources.peek(activeScene.scene.id)
      if (!canonical || !scriptRuntime) return false
      return await scriptRuntime.runEntityBehavior(canonical, entityId, 'trigger', { signal })
    } finally {
      inlineTriggerOwners.delete(entityId)
    }
  }
  // auto 巡逻:每实体独立 runner,与主脚本**并行**(2026-07-03 拍板:不复刻对话冻结 NPC);
  // E6a:仅被主脚本接管(authority)的实体其位移暂停,release 恢复。切场景全停。
  function lifecycleTableForWorld(): EntityLifecycleTable | undefined {
    const table = world.entityLifecycles
    if (table === undefined) return undefined
    checkEntityLifecycleTable(table)
    return table
  }

  function lifecycleEntryFor(entityId: string): EntityLifecycleEntry | undefined {
    const scene = readOwnEntry(lifecycleTableForWorld(), activeScene.scene.id)
    return readOwnEntry(scene, entityId)
  }

  function setLifecycleTableForWorld(table: EntityLifecycleTable): void {
    checkEntityLifecycleTable(table)
    world.entityLifecycles = table
  }

  function lifecycleFootAnchors(): Record<string, { x: number; y: number }> {
    return Object.fromEntries(
      activeScene.scene.entities.map((entity) => {
        const foot = gridToPixel(entity.pos)
        return [entity.id, { x: foot.x - camera.x, y: foot.y - camera.y }]
      }),
    )
  }

  /**
   * W9 world clock bridge. It intentionally consumes the already-issued single 100ms world step;
   * no wall clock/timer is introduced. Worlds without lifecycle entries take the unchanged
   * entity-state path. Blocking presentation, dialogue, menu, confirmation and script execution
   * all freeze this table even though source-faithful NPC movement keeps its independent cadence.
   */
  function advanceLifecycleWorldStepIfEligible(gameplayFrozen: boolean, stepActive: boolean): void {
    if (
      !motion.worldTicksThisFrame ||
      gameplayFrozen ||
      stepActive ||
      hostileBusy ||
      battleHost.active ||
      menus.active
    )
      return
    if (dialogBox.active || presentation.busy() || scriptConfirmModal.active || runner || shop)
      return
    const table = lifecycleTableForWorld()
    if (!table) return
    const stepped = advanceEntityLifecycleWorldStep(table, {
      currentScene: activeScene.scene.id,
      eligible: true,
      footAnchors: lifecycleFootAnchors(),
    })
    if (!stepped.changed) return
    setLifecycleTableForWorld(stepped.table)
    applyWorldEntityGatesToScene()
    const naturallyReappeared = new Set(stepped.reappearedEntities)
    const resumeCandidates = new Set([
      ...naturallyReappeared,
      ...motionRuntime.pendingLifecycleRestartTargetIds(),
    ])
    for (const entityId of resumeCandidates) {
      if (naturallyReappeared.has(entityId)) {
        // The contact pose is stored both as a fixed draw and as an explicit
        // frame. Leaving the latter behind blocks stationary chase strides
        // after a defeated hostile returns outside the viewport.
        worldPresentation.clearEntityFrame(entityId)
        motion.clearExplicitAnimation(entityId)
      }
      maybeResumeLifecycleHiddenMotion(entityId)
    }
  }

  function entityLifecycleGates(
    entity: EntityDef,
    options: {
      triggerKind?: 'manual' | 'touch'
      hasTrigger?: boolean
      hasAuto?: boolean
      hasHostile?: boolean
    } = {},
  ) {
    const baseline = entityStaticBaseline.get(`${activeScene.scene.id}/${entity.id}`) ?? {
      hidden: entity.hidden === true,
      collide: entity.collide === true,
    }
    return deriveEntityLifecycleGates({
      staticHidden: baseline.hidden,
      staticCollide: baseline.collide,
      entityState: readOwnEntry(runtimeScript.entityState, entity.id),
      lifecycle: lifecycleEntryFor(entity.id),
      ...options,
    })
  }

  /** 仅投影显隐/碰撞。lifecycle tick 不得顺带重放旧 endpoint、拉回半途 mover。 */
  function applyWorldEntityGatesToScene(): void {
    syncRuntimeScriptScratch(activeScene.scene.id)
    for (const e of activeScene.scene.entities) {
      const gates = entityLifecycleGates(e)
      // Renderer projection only: consumers below use the same gates, while these fields remain
      // a render-shell cache rather than a second persisted authority.
      e.hidden = !gates.visible
      e.collide = gates.collidable
      // setEntityState and lifecycle commands share this projection. A carrier that
      // becomes non-visible must release every rider here; otherwise the retained scene object can
      // keep dragging the party and can be resurrected as a compound collision body.
      if (!gates.visible) {
        detachMountChildrenOf(e.id)
        // Hide/remove is a terminal replacement for an already landed deferred touch. A later
        // restore must not resurrect that historical event; suspend remains visible and is held.
        pendingTouchTrigger.clearEntity(e.id)
      }
    }
  }

  /** 显式定位或进场/读档才重放 canonical entityPos；普通 lifecycle 投影禁止调用。 */
  function applyWorldEntityPositionToScene(id: string): void {
    syncRuntimeScriptScratch(activeScene.scene.id)
    const entity = activeScene.scene.entities.find((candidate) => candidate.id === id)
    const pos = readOwnEntry(runtimeScript.entityPos, id)
    if (!entity || !pos) return
    entity.pos = { ...pos }
    clearEntityGait(id)
    motion.discardRestoredMove(id)
    clearMotionStick({ kind: 'entity', id })
  }

  function matchesCurrentAutoCursor(id: string, saved: SceneRuntimeState): boolean {
    const entities = readOwnEntry(canonicalScript.behaviors.entities, activeScene.scene.id)
    const current = readOwnEntry(entities, id)?.auto?.cursor
    return sameCursorSnapshot(current, readOwnEntry(saved.automatic, id)?.cursor)
  }

  /** 进场/读档的完整世界投影。 */
  function applyWorldToScene(): void {
    applyWorldEntityGatesToScene()
    for (const entity of activeScene.scene.entities) applyWorldEntityPositionToScene(entity.id)
    worldPresentation.clearEntityFrames()
    restoredWaits.clear()
    const saved = savedSceneRuntime(activeScene.scene.id)
    if (!saved) return
    const matchingOwner = (id: string) => matchesCurrentAutoCursor(id, saved)
    for (const entity of activeScene.scene.entities) {
      if (!Object.hasOwn(saved.entities, entity.id)) continue
      const pose = saved.entities[entity.id]
      if (!pose) continue
      if (pose.facing !== undefined) entity.facing = pose.facing
      if (pose.fixedFrame !== undefined)
        worldPresentation.setEntityFrame(entity.id, pose.fixedFrame)
      const motionPose = structuredClone(pose.motion)
      if (motionPose.gait?.owner && !matchingOwner(motionPose.gait.owner)) delete motionPose.gait
      if (motionPose.move && !matchingOwner(motionPose.move.owner)) {
        delete motionPose.move
        delete motionPose.gait
      }
      motion.restoreEntity(entity.id, motionPose)
    }
    for (const [id, automatic] of Object.entries(saved.automatic))
      if (automatic.wait && matchingOwner(id))
        restoredWaits.set(id, structuredClone(automatic.wait))
  }

  function hostFade(
    dir: 'in' | 'out',
    ms: number,
    color: FadeColor = 'black',
    signal?: AbortSignal,
    owner?: FadeOwner,
  ): Promise<void> {
    fadeCurtain = color
    fadeDirection = dir
    return fadeDriver.begin(dir === 'out' ? 1 : 0, frames.now, ms, signal, owner)
  }

  async function fadeFromVictory(held: NonNullable<typeof victoryFrame>): Promise<void> {
    const { signal } = held
    const returning: VictoryReturn = { fade: new SupersedingFadeDriver(), revealingWorld: false }
    // The actual last canvas can still contain a timed reward that closed on its draw.
    held.frame = ctx.getImageData(0, 0, canvas.width, canvas.height)
    held.returning = returning
    dialogBox.releaseBattleVictory(signal)
    try {
      await returning.fade.begin(1, frames.now, paletteFadeMs, signal, signal)
      assertRunnerActive(signal, '战斗胜利淡出已取消')
      returning.revealingWorld = true
      await scriptWorkWait<void>(signal, (resolve, reject) => {
        const abort = () => reject(asyncIntentAbortError('战斗胜利淡入已取消'))
        returning.finishFrame = () => {
          signal.removeEventListener('abort', abort)
          resolve()
        }
        signal.addEventListener('abort', abort, { once: true })
        if (signal.aborted) abort()
      })
    } finally {
      returning.fade.cancelOwned(signal, 0)
    }
  }

  async function hostHoldScreen(
    color: 'black',
    token: string,
    signal?: AbortSignal,
  ): Promise<void> {
    assertRunnerActive(signal, '黑屏保持所属 runner 已取消')
    const handle = screenHold.begin(token)
    fadeCurtain = color
    fadeDirection = 'out'
    try {
      await fadeDriver.begin(1, frames.now, 0, signal, handle.owner)
      assertRunnerActive(signal, '黑屏保持所属 runner 已取消')
    } catch (error) {
      screenHold.cancelOwned(handle)
      throw error
    }
  }

  async function hostRevealScreen(
    token: string,
    signal?: AbortSignal,
    ditherMs?: number,
  ): Promise<void> {
    assertRunnerActive(signal, '黑屏恢复所属 runner 已取消')
    const hold = screenHold.takeForReveal(token)
    if (ditherMs === undefined) {
      await hostFade('in', 260, 'black', signal)
    } else {
      // Prepare from the last submitted black frame before the curtain releases its owner.
      // Setting up the dither synchronously keeps the first new world paint covered.
      const source = ctx.getImageData(0, 0, canvas.width, canvas.height)
      dialogBox.close()
      preserveClosedDialogFrame = false
      if (!fadeDriver.cancelOwned(hold.owner, 0)) throw new Error(`黑屏恢复幕布已被接管: ${token}`)
      ditherZeroFrameMatchesBackup = null
      ditherZeroFrameDiffersFromTarget = null
      await awaitOwnedDither(
        () => ditherTransition.beginEntry(source, ditherMs, hold.owner, signal),
        signal,
        '黑屏逐像素恢复所属 runner 已取消',
      )
    }
    assertRunnerActive(signal, '黑屏恢复所属 runner 已取消')
  }

  async function awaitOwnedDither(
    begin: () => Promise<void>,
    signal: AbortSignal | undefined,
    message: string,
  ): Promise<void> {
    const pending = begin()
    const owned = ditherTransition.active
    try {
      await awaitRunner(pending, signal, message, false)
    } catch (error) {
      if (ditherTransition.active === owned) ditherTransition.cancel()
      throw error
    }
  }

  function hostSceneEntryReveal(reveal: SceneReveal, signal?: AbortSignal): Promise<void> {
    assertRunnerActive(signal, '场景入场呈现所属 runner 已取消')
    const entry = sceneEntrySession.startReveal(activeScene.scene.id, reveal)
    // boot、读档直达或 dev ?scene 没有 previous presented frame：prepare 照跑，呈现直接提交。
    return entry ? finishSceneEntryReveal(entry, signal) : Promise.resolve()
  }

  async function finishSceneEntryReveal(
    entry: SceneEntryRevealHandle<ImageData>,
    signal?: AbortSignal,
  ): Promise<void> {
    const { reveal } = entry
    try {
      switch (reveal.kind) {
        case 'dither':
          ditherZeroFrameMatchesBackup = null
          ditherZeroFrameDiffersFromTarget = null
          await awaitOwnedDither(
            () => ditherTransition.beginEntry(entry.sourceFrame, reveal.ms, {}, signal),
            signal,
            '场景入场抖动呈现所属 runner 已取消',
          )
          break
        case 'fade':
          fadeCurtain = 'black'
          fadeDirection = 'in'
          await fadeDriver.begin(
            0,
            entry.fadeFromFirstFrame ? undefined : frames.now,
            reveal.inMs,
            signal,
          )
          break
        case 'cut':
          if (screenShake.beginCut()) motion.resetCadence()
          sceneEntrySession.complete(entry.token)
          break
      }
      assertRunnerActive(signal, '场景入场呈现所属 runner 已取消')
      markSceneLoad(entry.sourceSceneId, entry.targetSceneId, 'done')
    } finally {
      sceneEntrySession.complete(entry.token)
    }
    // A parallel reveal commits while the foreground script is still playing.
    // Release the ambient clock here. Script-owned actors keep their authority.
    if (reveal.kind === 'fade' && reveal.withBody) finishEntryAutoActivation(entry.targetSceneId)
  }

  // ══ E6a 实体定位权威(设计:docs/phase2/archive/designs/e6-position-authority-design.md)══
  // 缺省不在表 = world(输入/auto/hostile 可写);'script' = 主脚本演出接管。
  // 拍板(2026-07-05):①仅被接管的实体暂停 auto;②位移指令才隐式接管。
  // 不进存档 —— 权威是演出期瞬时态,读档/切场景随脚本收尾清空。mount 形态 E7 落。
  const clearMotionStick = (actor: MotionActor): void => {
    motion.clearStick(actor)
  }
  const clearEntityGait = (
    id: string,
    expected?: { source: MotionSource; epoch: number },
  ): void => {
    motion.clearGait(id, expected)
  }
  const markEntityGait = (id: string, source: MotionSource, epoch: number): void => {
    worldPresentation.clearEntityFrame(id)
    motion.markGait(id, source, epoch)
  }
  const motionRuntime = motion.coordinator
  // Script 与 auto 各有独立 owner slot：主脚本 abort/replace 不能再误杀暂停中的 auto endpoint。
  const authority = motionRuntime.authority
  const authorityEpoch = motionRuntime.authorityEpoch
  const scriptMotionSlots = motionRuntime.scriptSlots
  const autoMotionSlots = motionRuntime.autoSlots
  const setAuthority = (id: string, value: MotionAuthority): void => {
    motionRuntime.setAuthority(id, value)
    syncAutomaticWait(id)
    autoWakeGate.notify()
  }
  const releaseAuthority = (id: string): void => {
    motionRuntime.releaseAuthority(id)
    syncAutomaticWait(id)
    autoWakeGate.notify()
  }
  const releaseAllAuthority = (): void => {
    if (authority.get('party')?.kind === 'mount') dismountParty()
    motionRuntime.releaseAllAuthority()
    for (const id of autoActivations.keys()) syncAutomaticWait(id)
    autoWakeGate.notify()
  }
  const takeByScript = (id: string): void => {
    if (id === 'party') {
      playerInputStride = false
      if (authority.get('party')?.kind === 'mount') dismountParty()
    }
    setAuthority(id, { kind: 'script' })
  }
  function battlePresentationOwnsScene(): boolean {
    return worldBattleEntry !== undefined || battleHost.active !== null
  }
  function battleOwnsScene(): boolean {
    return hostileBusy || battlePresentationOwnsScene()
  }
  function automaticWaitPaused(id: string): boolean {
    return (
      menus.active ||
      sourceExitFadeOwner !== undefined ||
      battleOwnsScene() ||
      authority.get(id)?.kind === 'script'
    )
  }
  function syncAutomaticWait(id: string): void {
    const activation = autoActivations.get(id)
    if (activation)
      automaticWaits.get(activation.controller.signal)?.timer.setPaused(automaticWaitPaused(id))
  }

  // Motion lifetime follows scene/world replacement, not unrelated same-world mutations (dialogue,
  // inventory, lifecycle counters). A dedicated epoch prevents those writes from invalidating a
  // canonical endpoint while still distinguishing a reload of the same scene id.
  const currentMotionSceneSessionId = (): string =>
    motionRuntime.currentSceneSessionId(activeScene.scene.id)
  const entityMotionPermanentlyRemoved = (id: string): boolean =>
    lifecycleEntryFor(id)?.phase === 'removed'
  const autoMotionTargetHidden = (id: string): boolean => {
    const phase = lifecycleEntryFor(id)?.phase
    return phase === 'despawned' || phase === 'awaitingExit'
  }
  const abortAutoActivationForHiddenTarget = (
    targetId: string,
    activation: AutoActivation,
  ): Error | undefined => {
    if (!autoMotionTargetHidden(targetId)) return undefined
    if (activation.entityId !== targetId)
      motionRuntime.rememberHiddenTargetOwner(targetId, activation.entityId)
    if (autoActivations.get(activation.entityId) === activation) {
      activation.controller.abort()
      autoActivations.delete(activation.entityId)
    }
    return asyncIntentAbortError(
      `auto 实体 ${activation.entityId} 的走位目标 ${targetId} 已隐藏，等待重现后从 canonical cursor 重启`,
    )
  }

  function scheduleEntityMove(
    source: EntityMoveSource,
    id: string,
    to: GridPos,
    speed: WalkSpeed,
    signal?: AbortSignal,
    commitControl?: MoveEntityCommitControl,
    policy: { slowCadence?: boolean; preserveFacing?: boolean } = {},
  ): Promise<number> {
    try {
      signal?.throwIfAborted()
    } catch (error) {
      return Promise.reject(error)
    }
    if (!activeScene.scene.entities.some((candidate) => candidate.id === id))
      return Promise.reject(asyncIntentAbortError(`实体 ${id} 不在场，走位未执行`))
    if (entityMotionPermanentlyRemoved(id))
      return Promise.reject(asyncIntentAbortError(`实体 ${id} 已永久移除，走位未执行`))
    const activation =
      source === 'auto'
        ? ((signal ? autoActivationBySignal.get(signal) : undefined) ?? autoActivations.get(id))
        : undefined
    if (source === 'auto' && !activation)
      return Promise.reject(asyncIntentAbortError(`实体 ${id} 的 auto activation 已失效`))
    if (activation) {
      const hiddenTarget = abortAutoActivationForHiddenTarget(id, activation)
      if (hiddenTarget) return Promise.reject(hiddenTarget)
    }
    const pending = motion.registerMove({
      source,
      id,
      to,
      speed,
      sceneId: activeScene.scene.id,
      ...(signal ? { signal } : {}),
      ...(activation
        ? { activation: { ownerId: activation.entityId, epoch: activation.epoch } }
        : {}),
      ...(commitControl ? { commitControl } : {}),
      slowCadence: policy.slowCadence ?? true,
      preserveFacing: policy.preserveFacing ?? false,
    })
    const entity = activeScene.scene.entities.find((candidate) => candidate.id === id)
    const slot = autoMotionSlots.get(id)
    if (source === 'auto' && entity && slot?.kind === 'move')
      motion.adoptScriptGaitHandoff(id, entity.pos, slot)
    return pending
  }

  function scheduleAutoStep(
    id: string,
    dir: Facing,
    signal: AbortSignal,
    checkpoint?: ScriptRuntimeContext['autoMotionCheckpoint'],
  ): Promise<AutoStepAck> {
    try {
      signal.throwIfAborted()
    } catch (error) {
      return Promise.reject(error)
    }
    if (!activeScene.scene.entities.some((candidate) => candidate.id === id))
      return Promise.reject(asyncIntentAbortError(`auto stepEntity: 实体 ${id} 不在场`))
    if (entityMotionPermanentlyRemoved(id))
      return Promise.reject(asyncIntentAbortError(`auto stepEntity: 实体 ${id} 已永久移除`))
    const activation = autoActivationBySignal.get(signal)
    if (!activation || autoActivations.get(activation.entityId) !== activation)
      return Promise.reject(asyncIntentAbortError(`auto stepEntity: 实体 ${id} activation 已失效`))
    const hiddenTarget = abortAutoActivationForHiddenTarget(id, activation)
    if (hiddenTarget) return Promise.reject(hiddenTarget)
    return motion.registerAutoStep({
      id,
      dir,
      sceneId: activeScene.scene.id,
      signal,
      activation: { ownerId: activation.entityId, epoch: activation.epoch },
      ...(checkpoint
        ? { onCommitted: (phase: 'continuation' | 'done') => checkpoint.settle(phase) }
        : {}),
    })
  }

  async function runAutoStepThroughContinuation(
    id: string,
    dir: Facing,
    signal: AbortSignal,
    checkpoint?: ScriptRuntimeContext['autoMotionCheckpoint'],
  ): Promise<AutoStepAck> {
    const continuationSceneToken = currentMotionSceneSessionId()
    if (checkpoint?.phase !== undefined) {
      if (checkpoint.phase === 'continuation')
        await waitForAutoMotionContinuation(id, continuationSceneToken, signal)
      return { outcome: 'droppedByAuthority' }
    }
    const ack = await scheduleAutoStep(id, dir, signal, checkpoint)
    if (ack.outcome === 'attempted') {
      try {
        await waitForAutoMotionContinuation(id, continuationSceneToken, signal)
      } finally {
        motionRuntime.forgetCommittedAutoContinuation(id, ack.commandEpoch)
      }
    }
    return ack
  }

  function scheduleChaseMotion(
    source: EntityMoveSource,
    id: string,
    range: number,
    floating: boolean,
    signal: AbortSignal,
    worldStride?: number,
    checkpoint?: ScriptRuntimeContext['autoMotionCheckpoint'],
  ): Promise<AutoOneShotAck> {
    try {
      signal.throwIfAborted()
    } catch (error) {
      return Promise.reject(error)
    }
    if (!activeScene.scene.entities.some((candidate) => candidate.id === id))
      return Promise.reject(asyncIntentAbortError(`追逐实体 ${id} 已离场`))
    if (entityMotionPermanentlyRemoved(id))
      return Promise.reject(asyncIntentAbortError(`追逐实体 ${id} 已永久移除`))
    const activation = source === 'auto' ? autoActivationBySignal.get(signal) : undefined
    if (
      source === 'auto' &&
      (!activation || autoActivations.get(activation.entityId) !== activation)
    )
      return Promise.reject(asyncIntentAbortError(`追逐实体 ${id} 的 auto activation 已失效`))
    let registered: EntityChaseSlot | undefined
    return motion.registerChase({
      source,
      id,
      range,
      floating,
      sceneId: activeScene.scene.id,
      signal,
      ...(worldStride === undefined ? {} : { worldStride }),
      ...(activation
        ? { activation: { ownerId: activation.entityId, epoch: activation.epoch } }
        : {}),
      onRegistered: (entry) => {
        registered = entry
        // The behavior leaf, not the generic hostile scanner, owns contact semantics from
        // registration through its pacing window.
        pendingChaseTerminal.set(id, {
          sceneSessionId: entry.sceneSessionId,
          source,
          commandEpoch: entry.commandEpoch,
          ...(entry.activationOwnerId ? { activationOwnerId: entry.activationOwnerId } : {}),
          ...(entry.activationEpoch !== undefined
            ? { activationEpoch: entry.activationEpoch }
            : {}),
        })
      },
      onDropped: () => {
        if (registered) clearPendingChaseTerminal(id, { commandEpoch: registered.commandEpoch })
        else
          clearPendingChaseTerminal(id, {
            source,
            ...(activation
              ? { activationOwnerId: activation.entityId, activationEpoch: activation.epoch }
              : {}),
          })
      },
      onCancelled: (entry) => clearPendingChaseTerminal(id, { commandEpoch: entry.commandEpoch }),
      ...(checkpoint
        ? { onCommitted: (phase: 'continuation' | 'done') => checkpoint.settle(phase) }
        : {}),
    })
  }

  function chaseContactRange(entity: EntityDef, worldStep: boolean): number {
    const trigger = entity.pages?.[0]?.trigger
    return worldStep && trigger?.on === 'touch' ? (trigger.range ?? 0) : 1
  }

  async function runChaseStep(
    source: EntityMoveSource,
    entityId: string,
    range: number,
    speed: number,
    floating: boolean,
    signal: AbortSignal,
    worldStep?: true,
    checkpoint?: ScriptRuntimeContext['autoMotionCheckpoint'],
  ): Promise<void> {
    const continuationSceneToken = currentMotionSceneSessionId()
    assertRunnerActive(signal, `追逐 ${entityId} 所属 runner 已取消`)
    const e = activeScene.scene.entities.find((candidate) => candidate.id === entityId)
    if (entityMotionPermanentlyRemoved(entityId))
      throw asyncIntentAbortError(`追逐实体 ${entityId} 已永久移除`)
    const activation = source === 'auto' ? autoActivationBySignal.get(signal) : undefined
    const wait = (kind: Exclude<AutomaticWaitKind, 'command'>): Promise<void> => {
      const ms = chaseWaitMs(kind, speed, worldStep)
      return source === 'auto' ? waitAutomaticDelay(ms, kind, signal) : host.wait(ms, signal)
    }
    if (checkpoint?.phase === 'done') {
      const restored = activation ? restoredWaits.get(activation.entityId) : undefined
      if (restored) await waitAutomaticDelay(restored.durationMs, restored.kind, signal)
      return
    }
    if (checkpoint?.phase === 'continuation') {
      if (source === 'auto') {
        if (!activation || autoActivations.get(activation.entityId) !== activation)
          throw asyncIntentAbortError(`追逐 ${entityId} 的 auto activation 已失效`)
        // A cursor can survive despawn, but its contact claim cannot.
        const hiddenTarget = abortAutoActivationForHiddenTarget(entityId, activation)
        if (hiddenTarget) throw hiddenTarget
        const pending = pendingChaseTerminal.get(entityId)
        if (
          pending?.sceneSessionId !== continuationSceneToken ||
          pending.activationOwnerId !== activation.entityId ||
          pending.activationEpoch !== activation.epoch
        )
          pendingChaseTerminal.set(entityId, {
            sceneSessionId: continuationSceneToken,
            source: 'auto',
            commandEpoch: motion.nextCommandEpoch(),
            activationOwnerId: activation.entityId,
            activationEpoch: activation.epoch,
          })
      }
      await waitForAutoMotionContinuation(entityId, continuationSceneToken, signal)
      if (!worldStep) await wait('chase-pacing')
      return
    }
    if (source === 'auto') {
      if (!activation || autoActivations.get(activation.entityId) !== activation)
        throw asyncIntentAbortError(`追逐 ${entityId} 的 auto activation 已失效`)
      // The host gate can open immediately before an interactive lifecycle command suspends this
      // entity. Re-check at the effect boundary and retain the same leaf until restore.
      while (e && !entityLifecycleGates(e, { hasAuto: true }).autoAllowed) {
        signal.throwIfAborted()
        if (
          currentMotionSceneSessionId() !== continuationSceneToken ||
          autoActivations.get(activation.entityId) !== activation
        )
          throw asyncIntentAbortError(`追逐 ${entityId} 的 auto lifecycle gate 已失效`)
        await host.wait(120, signal)
      }
    }
    if (!e || !entityLifecycleGates(e).visible) {
      checkpoint?.settle('done')
      await wait('chase-hidden')
      return
    }
    if (source === 'auto' && authority.has(entityId)) {
      checkpoint?.settle('done')
      clearPendingChaseTerminal(entityId, {
        source: 'auto',
        activationOwnerId: activation?.entityId,
        activationEpoch: activation?.epoch,
      })
      if (worldStep) await wait('chase-pacing')
      return
    }
    const dc = player.pos.col - e.pos.col
    const dr = player.pos.row - e.pos.row
    const dist = Math.max(Math.abs(dc), Math.abs(dr))
    if (dist <= chaseContactRange(e, Boolean(worldStep))) {
      assertRunnerActive(signal, `追逐 ${entityId} 所属 runner 已取消`)
      const terminalAuthorityEpoch = authorityEpoch.get(entityId) ?? 0
      const existing = pendingChaseTerminal.get(entityId)
      const claim =
        existing?.sceneSessionId === continuationSceneToken && existing.source === source
          ? existing
          : {
              sceneSessionId: continuationSceneToken,
              source,
              commandEpoch: motion.nextCommandEpoch(),
              ...(activation
                ? {
                    activationOwnerId: activation.entityId,
                    activationEpoch: activation.epoch,
                  }
                : {}),
            }
      pendingChaseTerminal.set(entityId, claim)
      if (source === 'script') {
        // If this chase command is already inside self's trigger, that trigger is the terminal
        // delivery. A scene hook / another entity may still execute self's trigger inline in the
        // same activity lineage, preserving command order without consuming the global runner slot.
        if (
          runnerTriggerOwnerId !== entityId &&
          !inlineTriggerOwners.has(entityId) &&
          !scriptRuntime?.isEntityTriggerActive({ scene: activeScene.scene.id, entity: entityId })
        )
          await runInlineEntityTrigger(entityId, signal)
        if (currentMotionSceneSessionId() !== continuationSceneToken)
          throw asyncIntentAbortError(`追逐 ${entityId} 的 inline trigger 已切换场景`)
        clearPendingChaseTerminal(entityId, { commandEpoch: claim.commandEpoch })
      } else {
        try {
          // Dialogue does not freeze unrelated auto motion, but the one global trigger runner is
          // still exclusive. Hold this exact terminal claim (and hostile exclusion) until it can
          // really start rather than dropping or replaying it.
          while (true) {
            while (
              pendingTouchTrigger.pending ||
              worldTriggerDeliveryBusy() ||
              !entityLifecycleGates(e, { hasAuto: true }).autoAllowed
            ) {
              signal.throwIfAborted()
              if (
                authority.has(entityId) ||
                (authorityEpoch.get(entityId) ?? 0) !== terminalAuthorityEpoch
              ) {
                clearPendingChaseTerminal(entityId, { commandEpoch: claim.commandEpoch })
                checkpoint?.settle('done')
                return
              }
              if (
                currentMotionSceneSessionId() !== continuationSceneToken ||
                !activation ||
                autoActivations.get(activation.entityId) !== activation
              )
                throw asyncIntentAbortError(`追逐 ${entityId} 的 terminal claim 已失效`)
              await host.wait(120, signal)
            }
            await checkpoint?.beginMutation()
            // The async acquisition must not dispatch a trigger through a newly closed gate.
            if (
              pendingTouchTrigger.pending ||
              worldTriggerDeliveryBusy() ||
              !entityLifecycleGates(e, { hasAuto: true }).autoAllowed
            ) {
              checkpoint?.ready()
              continue
            }
            break
          }
          if (
            authority.has(entityId) ||
            (authorityEpoch.get(entityId) ?? 0) !== terminalAuthorityEpoch
          ) {
            clearPendingChaseTerminal(entityId, { commandEpoch: claim.commandEpoch })
            checkpoint?.settle('done')
            return
          }
          if (!fireTrigger(e)) {
            clearPendingChaseTerminal(entityId, { commandEpoch: claim.commandEpoch })
          } else {
            // A looping auto behavior must not enqueue the same contact again while its self trigger
            // is still active. Other auto entities remain independent.
            while (runnerTriggerOwnerId === entityId) {
              signal.throwIfAborted()
              if (
                currentMotionSceneSessionId() !== continuationSceneToken ||
                !activation ||
                autoActivations.get(activation.entityId) !== activation
              )
                throw asyncIntentAbortError(`追逐 ${entityId} 的 terminal trigger 已失效`)
              await host.wait(120, signal)
            }
            clearPendingChaseTerminal(entityId, { commandEpoch: claim.commandEpoch })
          }
          checkpoint?.settle('done')
        } catch (error) {
          clearPendingChaseTerminal(entityId, { commandEpoch: claim.commandEpoch })
          throw error
        }
      }
      await wait('chase-terminal')
      if (currentMotionSceneSessionId() !== continuationSceneToken)
        throw asyncIntentAbortError(`追逐 ${entityId} 的 terminal wait 已切换场景`)
      return
    }
    if (dist > range) {
      checkpoint?.settle('done')
      pendingChaseTerminal.delete(entityId)
      await wait('chase-range')
      return
    }
    pendingChaseTerminal.delete(entityId)
    const worldStride = worldStep ? Math.min((speed || 4) / 8, 1) : undefined
    const outcome = await scheduleChaseMotion(
      source,
      entityId,
      range,
      floating,
      signal,
      worldStride,
      checkpoint,
    )
    if (source === 'auto' && outcome === 'attempted')
      await waitForAutoMotionContinuation(entityId, continuationSceneToken, signal)
    if (!worldStep || outcome === 'droppedByAuthority') await wait('chase-pacing')
  }

  function waitAutomaticDelay(
    ms: number,
    kind: AutomaticWaitKind,
    signal: AbortSignal,
    stepElapsedMs = 0,
    poseElapsedMs = 0,
  ): Promise<void> {
    const activation = autoActivationBySignal.get(signal)
    if (!activation) throw asyncIntentAbortError('automatic wait has no live activation')
    const resumed = restoredWaits.get(activation.entityId)
    if (resumed && (resumed.kind !== kind || resumed.durationMs !== ms))
      throw new Error('automatic wait does not match restored continuation')
    restoredWaits.delete(activation.entityId)
    const remainingMs = resumed?.remainingMs ?? ms - stepElapsedMs - poseElapsedMs
    const timer: RuntimeWait =
      remainingMs === 0
        ? { done: Promise.resolve(), remainingMs: 0, overrunMs: 0, setPaused: () => {} }
        : frames.scheduleWait(remainingMs, signal)
    automaticWaits.set(signal, { kind, durationMs: ms, timer })
    timer.setPaused(automaticWaitPaused(activation.entityId))
    // Keep a zero-remaining receipt until the leaf closes its save checkpoint. Otherwise a
    // snapshot between Promise completion and cursor advancement would restart the full wait.
    return timer.done
  }

  async function waitForAutoMotionContinuation(
    entityId: string,
    sceneSessionId: string,
    signal: AbortSignal,
  ): Promise<void> {
    const activation = autoActivationBySignal.get(signal)
    await waitForAutoTargetContinuation({
      signal,
      read: () => {
        const target = activeScene.scene.entities.find((candidate) => candidate.id === entityId)
        const owner = activation
          ? activeScene.scene.entities.find((candidate) => candidate.id === activation.entityId)
          : undefined
        return {
          sceneCurrent: currentMotionSceneSessionId() === sceneSessionId,
          activationCurrent:
            !!activation && autoActivations.get(activation.entityId) === activation,
          targetPresent: !!target,
          targetRemoved: entityMotionPermanentlyRemoved(entityId),
          targetLifecycleAllowed:
            !!target && entityLifecycleGates(target, { hasAuto: true }).autoAllowed,
          ownerLifecycleAllowed:
            !!owner && entityLifecycleGates(owner, { hasAuto: true }).autoAllowed,
          authorityHeld:
            authority.has(entityId) ||
            (!!activation && authority.get(activation.entityId)?.kind === 'script'),
          deferredTouchBarrier: touchOwnsAutoSafePoint(),
        }
      },
      wait: () => presentation.waitPassive(120, signal),
      invalid: () => asyncIntentAbortError(`auto 实体 ${entityId} 的 continuation 已失效`),
    })
  }

  // ── D14-2 演出意图协议:presentationOps(执行器) + CutsceneController ──
  // 行为真值 = 原 host 方法体原样搬移;host 方法改为经 controller.run 委托,统一
  // busy()(K1:intent 在途 ∪ runner 活跃)与取消收口(K3:abortScript → cancelAll)。
  const presentationOps: CutsceneExecutor = {
    dialog: async (cue, signal) => {
      assertRunnerActive(signal, '对话所属 runner 已取消')
      const scriptMutationToken = scriptMutationIntent.capture()
      if (cue.portrait && !portraits.has(cue.portrait.asset))
        portraits.set(
          cue.portrait.asset,
          await awaitRunner(
            project.imageCache.load(cue.portrait.asset, 'portrait'),
            signal,
            '对话肖像加载所属 runner 已取消',
          ),
        )
      return atScriptMutation(signal, () => {
        assertRunnerActive(signal, '对话所属 runner 已取消')
        scriptMutationIntent.assertCurrent(scriptMutationToken, '旧场景对话加载已失效')
        scriptDialogResolve?.()
        scriptDialogResolve = null
        return scriptWorkWait<void>(signal, (resolve, reject) => {
          let settled = false
          const finish = (error?: Error): void => {
            if (settled) return
            settled = true
            signal.removeEventListener('abort', abort)
            if (error) reject(error)
            else resolve()
          }
          const settleDialog = (): void => finish()
          const abort = (): void => {
            if (scriptDialogResolve === settleDialog) {
              scriptDialogResolve = null
              dialogBox.close()
            }
            finish(asyncIntentAbortError('对话所属 runner 已取消'))
          }
          preserveClosedDialogFrame = false
          frameAnimationPresentation.enterDialogue()
          dialogBox.open(
            startDialogue({ id: '__script', cues: [cue] }),
            performance.now(),
            victoryFrame?.signal === signal ? { battleVictory: signal } : 'script',
          )
          scriptDialogResolve = settleDialog // tick 检测 dialogBox 关闭时兑现
          signal.addEventListener('abort', abort, { once: true })
          if (signal.aborted) abort()
        })
      })
    },
    clearDialog: () => {
      preserveClosedDialogFrame = false
      dialogBox.close()
    },
    fade: async (dir, ms, color, signal) => {
      if (dir !== 'out') return hostFade(dir, ms, color, signal)
      assertRunnerActive(signal, '淡出所属 runner 已取消')
      // A center box closes on confirmation, but its last rendered pixels still belong
      // to the outgoing frame when the very next command fades it.
      const source =
        preserveClosedDialogFrame || dialogBox.visible || presentedBattleFrame
          ? ctx.getImageData(0, 0, canvas.width, canvas.height)
          : undefined
      if (source) {
        fadingSourceFrame = source
        preserveClosedDialogFrame = false
        dialogBox.close()
      }
      try {
        await hostFade(dir, ms, color, signal)
        // Fade completion runs before rendering. Present the opaque curtain before resuming.
        if (signal) await frames.wait(0, signal)
      } finally {
        if (source && fadingSourceFrame === source) fadingSourceFrame = undefined
      }
    },
    cameraPan: async ({ dx, dy, frames: steps, startImmediately, carryParty }, signal) => {
      // Commit the visual displacement on the camera's actual step, including
      // the immediate boarding frame. Hostiles still observe the logical foot.
      await cameraSession.pan(dx, dy, steps, signal, startImmediately, () => {
        if (carryParty) cameraSession.partyPan.step(dx, dy)
        if (signal === scriptAbort?.signal) advanceStationaryHostileFrames('pan')
      })
      if (steps > 0) await frames.waitForWorldPaint(signal)
    },
    cameraSnap: (to) => cameraSession.snap(to),
    frameAnimation: async (opts, signal) => {
      assertRunnerActive(signal, `帧动画 ${opts.asset} 所属 runner 已取消`)
      frameAnimationAbortCleanup?.()
      frameAnimationAbortCleanup = null
      frameAnimationPlaybackAbort?.abort()
      const controller = new AbortController()
      const detachWork = inheritScriptWork(signal, controller.signal)
      frameAnimationPlaybackAbort = controller
      const owner = beginFrameAnimationPlayback()
      const fadeOwner = {}
      const abort = (): void => {
        controller.abort()
        if (frameAnimationPresentation.isCurrent(owner)) resetFrameAnimationPresentation()
      }
      const detachAbort = (): void => {
        detachWork()
        signal.removeEventListener('abort', abort)
        fadeDriver.cancelOwned(fadeOwner, 0)
      }
      frameAnimationAbortCleanup = detachAbort
      signal.addEventListener('abort', abort, { once: true })
      if (signal.aborted) abort()
      const assertCurrent = (): void => {
        assertRunnerActive(controller.signal, `帧动画 ${opts.asset} 所属请求已取消`)
        if (!frameAnimationPresentation.isCurrent(owner))
          throw asyncIntentAbortError('frame animation superseded')
      }
      let succeeded = false
      const initialFadeInMs = opts.initialFadeInMs
      try {
        if (initialFadeInMs !== undefined) {
          assertCurrent()
          const black = hostFade('out', 0, 'black', controller.signal, fadeOwner)
          // The explicit first-frame reveal owns black immediately, including slow decoding.
          // Settle this zero-duration setup at the same gameplay time, without inventing a tick.
          fadeDriver.advance(frames.now)
          await black
          assertCurrent()
        }
        const last = await playFrameAnimationOverlay({
          reader: frameSequenceReader,
          asset: opts.asset,
          frameRate: opts.frameRate,
          startFrame: opts.startFrame,
          endFrame: opts.endFrame,
          onFrame: (frame) => {
            assertCurrent()
            presentFrameAnimationFrame(frame, owner)
          },
          ...(initialFadeInMs !== undefined
            ? {
                onFirstFrameReady: async () => {
                  assertCurrent()
                  await hostFade('in', initialFadeInMs, 'black', controller.signal, fadeOwner)
                  assertCurrent()
                },
              }
            : {}),
          signal: controller.signal,
        })
        assertCurrent()
        if (!last && initialFadeInMs !== undefined) fadeDriver.cancelOwned(fadeOwner, 0)
        succeeded = true
      } finally {
        frameAnimationPresentation.finishPlayback(owner, {
          succeeded,
          holdLastFrame: opts.holdLastFrame,
        })
        if (!succeeded) {
          detachAbort()
          if (frameAnimationPlaybackAbort === controller) {
            frameAnimationPlaybackAbort = null
            frameAnimationAbortCleanup = null
          }
        }
      }
    },
    clearFrameAnimation: resetFrameAnimationPresentation,
    video: (asset, signal) => playVideoAsset(asset, signal),
    wait: (ms, signal) => frames.wait(ms, signal),
    resetPresentation: () => {
      // K3 复位语义逐项等价:fade→cancel(0) 回透明 / camera→(0,0) / dialog→close / 动画→reset。
      dialogBox.close()
      const r = scriptDialogResolve
      scriptDialogResolve = null
      r?.()
      fadeDriver.cancel(0)
      resetFrameAnimationPresentation()
      cameraSession.reset()
    },
  }
  const presentation = new CutsceneController(presentationOps, {
    isRunnerActive: () => runner !== null || victoryFrame !== undefined || loadReveal !== undefined,
  })

  const teleportArrivals = new WeakMap<
    AbortSignal,
    TeleportOutPresentation & { source?: ImageData }
  >()
  const gatherPartyFormation = (): void => {
    // 0xA1 seeds every trail slot at the leader. The stationary followers are one pixel above it.
    walking = false
    stepFrame = 0
    trail = Array.from({ length: 6 }, () => ({ pos: { ...player.pos }, dir: facing }))
    followerFrozen.length = world.party.length
    followerFrozen.fill({ dcol: -1 / 16, drow: -1 / 16, dir: facing }, 1)
    worldPresentation.clearFollowerPoses()
  }
  const applyTeleportArrival = (arrival: TeleportOutPresentation): void => {
    if (arrival.gatherParty) gatherPartyFormation()
    if (arrival.arrivalSound) {
      sfx.play(arrival.arrivalSound)
      delete arrival.arrivalSound
    }
  }

  const host: ScriptHost = {
    dialog: async (cue, signal) =>
      presentation.run([{ kind: 'dialog', cue }], signal ?? new AbortController().signal),
    clearDialog: (settleParty) => {
      if (settleParty) {
        if (walking) deriveFollowers()
        const idle = settleWalkAnimation({ walking, stepFrame })
        walking = idle.walking
        stepFrame = idle.stepFrame
      }
      void presentation.run([{ kind: 'clearDialog' }], new AbortController().signal)
    },
    fade: (dir, ms, color, signal) =>
      presentation.run([{ kind: 'fade', dir, ms, color }], signal ?? new AbortController().signal),
    revealSceneEntry: hostSceneEntryReveal,
    // ── B8 野外遇敌 ──
    chaseStep: (entityId, range, speed, floating, signal, worldStep) =>
      runChaseStep(
        'script',
        entityId,
        range,
        speed,
        floating,
        signal ?? new AbortController().signal,
        worldStep,
      ),
    vanishEntity: (entityId, seconds) => {
      const e = activeScene.scene.entities.find((x) => x.id === entityId)
      if (!e) return
      e.hidden = true
      const atScene = activeScene.scene
      void (async () => {
        await host.wait(Math.max(200, seconds * 1000))
        if (activeScene.scene === atScene) e.hidden = false // 重生(临时态;换场景后由场景重载自然恢复)
      })()
    },
    loadLastSave: async (signal) => {
      const metas = await awaitRunner(
        saveStore.listMeta(),
        signal,
        '读取最近存档所属 runner 已取消',
      )
      assertRunnerActive(signal, '读取最近存档所属 runner 已取消')
      const latest = [...metas].sort((a, b) => b.savedAt - a.savedAt)[0]
      // 只有列表本身为空才重开。已选槽的加载结果与反馈都归 doLoad。
      if (!latest) {
        location.reload()
        return
      }
      await doLoad(latest.slotId, signal)
    },
    gameOver: async (signal) => {
      const owner = signal ?? new AbortController().signal
      assertRunnerActive(owner, '战败流程所属 runner 已取消')
      gameOverPresentation.begin(ctx, owner, frames.now)
      try {
        // L_41075 先单次播放死亡曲，再把当前战斗画面逐步染红。
        const track = project.manifest.assets.roles['audio.defeatMusic']
        if (track) bgm.play(track, false)
        await presentation.waitPassive(GAME_OVER_FADE_MS, owner)
        assertRunnerActive(owner, '战败流程所属 runner 已取消')
        await host.dialog(createGameOverDialogueCue(), owner)
        assertRunnerActive(owner, '战败流程所属 runner 已取消')
        await gameOverPresentation.fadeOut(owner, frames.now)
        assertRunnerActive(owner, '战败流程所属 runner 已取消')
        await host.loadLastSave(owner)
      } finally {
        gameOverPresentation.release(owner)
      }
    },
    // auto 实体、明雷重生等后台逻辑也复用 host.wait；它们只需要 gameplay-clock 计时和
    // AbortSignal，不得占用全局呈现锁。交互脚本仍由 presentation.busy() 的 runner 分量锁住。
    wait: async (ms, signal) => {
      if (
        ms > 0 &&
        signal &&
        signal === scriptAbort?.signal &&
        presentedBattleFrame &&
        canPaintUncoveredWorld()
      ) {
        // The first placement after a battle deserves the full authored hold on screen.
        await frames.waitForWorldPaint(signal, true)
      }
      await presentation.waitPassive(ms, signal ?? new AbortController().signal)
      // A slow first frame can consume a whole movement interval while the
      // prepared scene is still black. Submit the initial position before
      // consuming the next cue, without resetting the timeline's clock.
      const entry = sceneEntrySession.active
      if (
        ms > 0 &&
        signal &&
        signal === scriptAbort?.signal &&
        entry?.phase === 'revealing' &&
        entry.reveal.kind === 'fade' &&
        entry.reveal.withBody
      ) {
        while (sceneEntrySession.active?.token === entry.token && lastRevealedEntry !== entry.token)
          await frames.waitForWorldPaint(signal)
      }
    },
    teleportParty: (pos, fc) => {
      cameraSession.partyPan.reset()
      takeByScript('party')
      player.pos = { ...pos }
      if (fc) facing = fc
      walking = false
      // sdlpal 0x46 除了改队长坐标，还会重填 rgTrail。剧情末尾 setParty 恢复队员时
      // 直接复用这条轨迹；若只改队长，队员会叠在其脚下并被遮住，走一步后才出现。
      trail = seedFormationTrail(player.pos, facing)
      followerFrozen.length = 0
      followerPos.length = 0
      worldPresentation.clearFollowerPoses()
      updateCamera()
    },
    loadScene: async (sceneId, spawn, signal, transition) => {
      assertRunnerActive(signal, `脚本切场景 ${sceneId} 的 runner 已取消`)
      const sceneToken = sceneSwitchIntent.begin()
      setSourceExitFadeOwner(undefined)
      const visualOwner = {}
      const worldToken = worldMutationIntent.capture()
      const inheritedFacing = facing
      const battleStride = presentedBattleFrame ? contactStride(signal) : undefined
      const nativeContact = nativeTouchBodyAtStart(signal)
      const sourceStep =
        nativeContact?.step ??
        (touchLandingSceneSession === currentMotionSceneSessionId() ? touchLandingStep : undefined)
      const sourceLanding =
        signal &&
        signal === scriptAbort?.signal &&
        transition?.kind === 'source' &&
        walking &&
        sourceStep?.stepFrame === stepFrame &&
        sourceStep.facing === facing &&
        gridDist(sourceStep.pos, player.pos) === 0 &&
        sourceStep.pos.height === player.pos.height
          ? { signal, stride: sourceStep.stepFrame, presented: nativeContact?.presented ?? false }
          : undefined
      const currentPosition = spawn.pos === 'current' ? { ...player.pos } : undefined
      const followState = currentPosition
        ? { trail: structuredClone(trail), frozen: structuredClone(followerFrozen) }
        : undefined
      const assertRequestCurrent = (): void => {
        assertRunnerActive(signal, `脚本切场景 ${sceneId} 的 runner 已取消`)
        sceneSwitchIntent.assertCurrent(sceneToken, `脚本切场景 ${sceneId} 已被更新请求取代`)
        worldMutationIntent.assertCurrent(worldToken, `脚本切场景 ${sceneId} 的所属世界已失效`)
      }
      if (sourceLanding && !sourceLanding.presented && canPaintUncoveredWorld()) {
        await frames.waitForWorldPaint(sourceLanding.signal, true)
        assertRequestCurrent()
      }
      // A confirmed script box may survive off-scene setup. Keep its actual pixels
      // on the outgoing scene until the curtain covers them, including plain transfers.
      // A final scripted stride may commit a transfer before it submits a draw.
      // Freeze the last presented surface before destination IO can expose the endpoint.
      const departingWalk =
        signal &&
        signal === scriptAbort?.signal &&
        transition?.kind === 'source' &&
        transition.outMs > 0 &&
        hasUnpaintedWalk(signal) &&
        canPaintUncoveredWorld()
      const sourceFrame =
        preserveClosedDialogFrame || dialogBox.visible || presentedBattleFrame || departingWalk
          ? ctx.getImageData(0, 0, canvas.width, canvas.height)
          : signal && transition?.kind === 'source'
            ? teleportArrivals.get(signal)?.source
            : undefined
      if (sourceFrame) fadingSourceFrame = sourceFrame
      const fromSceneId = activeScene.scene.id
      // A source cut has no curtain. Even a zero-duration fade completes on
      // the next paint, so an out/in pair would expose a full black frame.
      // A destination entry still owns its own reveal.
      const cut = transition?.kind === 'source' && transition.outMs === 0 && transition.inMs === 0
      // The trigger has already committed the landing. Do not tick the departing cast
      // while destination resource IO yields to the still-visible source scene.
      if (transition?.kind === 'source' && (transition.outMs > 0 || cut))
        setSourceExitFadeOwner(visualOwner)
      let startMusic: (() => void) | undefined
      const plan = await prepareAndCommitSceneSwitch({
        prepare: () =>
          scriptWorkIO(
            prepareSceneSwitch(sceneId, world, {
              ...spawn,
              inheritFacing: inheritedFacing,
              ...(currentPosition === undefined ? {} : { currentPosition }),
            }),
            signal,
          ),
        assertCurrent: (prepared) => {
          assertRequestCurrent()
          assertSceneSwitchPlanCurrent(prepared, world)
        },
        present: async (prepared) => {
          // 切场景是黑屏事务的统一 finalizer；旧 token 不得把新场景揭示再盖黑。
          screenHold.cancel()
          preserveClosedDialogFrame = false
          markSceneLoad(fromSceneId, sceneId, 'preflight')
          ditherTransition.cancel()
          sceneEntrySession.cancel()
          // Retained dialogue belongs to the source scene, even without an entry cutscene.
          dialogBox.close()
          const entry = prepared.onEnterEntry
          if (entry) {
            // 先关对话状态但不重画；source 仍是来源场景最后一张完整 presented frame。
            sceneEntrySession.begin(
              fromSceneId,
              sceneId,
              sourceFrame ?? ctx.getImageData(0, 0, canvas.width, canvas.height),
              entry,
            )
            if (entry.reveal.kind === 'fade') {
              markSceneLoad(fromSceneId, sceneId, 'entry-fade-out')
              await hostFade('out', entry.reveal.outMs, 'black', signal, visualOwner)
            } else {
              markSceneLoad(fromSceneId, sceneId, 'entry-hold')
            }
          } else if (!cut) {
            markSceneLoad(fromSceneId, sceneId, 'fade-out')
            await hostFade('out', transition?.outMs ?? 260, 'black', signal, visualOwner)
            // Resolve a music-only onEnter before first light. Playback
            // commits with the validated scene. The actual hook still runs
            // once and requesting the same looping track is idempotent.
            const cue = prepared.onEnterMusic
            if (
              signal &&
              transition?.kind === 'source' &&
              transition.outMs > 0 &&
              cue &&
              prepared.def.music === undefined &&
              cue !== world.audio?.currentMusic
            ) {
              const play = await awaitRunner(bgm.prepare(cue, signal), signal, '场景配乐准备已取消')
              startMusic = () => {
                world.audio ??= {}
                world.audio.currentMusic = cue
                play()
              }
            }
          }
        },
        commit: (prepared) => {
          markSceneLoad(fromSceneId, sceneId, 'switch')
          const saved =
            sceneId === fromSceneId
              ? captureSceneRuntime(currentWorldSnapshot())
              : savedSceneRuntime(sceneId)
          const restoreActions = prepareSceneActions(prepared.def, prepared.entityDefs, saved)
          const displaced =
            transition?.kind === 'source' &&
            displacedParty?.owner === runner &&
            displacedParty.facing === prepared.spawn.facing &&
            facing === prepared.spawn.facing &&
            walking
              ? displacedParty
              : null
          stopAutoRunners()
          // An immediate entry cue owns the score from the switch. Let its
          // normal cancellable preparation run once. Never hoist a later cue.
          const first = prepared.onEnterEntry?.prepare[0]?.kind
          commitSceneSwitch(
            prepared,
            world,
            first !== 'playMusic' && first !== 'stopMusic',
            restoreActions,
            // Source transfers place the formation before turning the leader.
            // An in-place switch already owns the complete outgoing trail.
            followState ??
              (transition?.kind === 'source' && spawn.facing !== undefined
                ? { trail: seedFormationTrail(prepared.spawn.pos, inheritedFacing), frozen: [] }
                : undefined),
            sourceLanding?.stride ?? battleStride ?? (displaced ? stepFrame : undefined),
          )
          // Retain the final stair stride until the destination has painted.
          // An empty arrival can release control before even the first RAF.
          if (displaced && currentPosition && cut) {
            walking = true
            scriptedPartyLandingNeedsPaint = true
          } else if (displaced?.gesture) presentArrivalPose(displaced.gesture)
          const arrival = signal && teleportArrivals.get(signal)
          if (arrival) applyTeleportArrival(arrival)
          startMusic?.()
        },
        shouldCleanup: () => sceneSwitchIntent.isCurrent(sceneToken),
        cleanup: () => {
          autoRunnersGatePending = undefined
          preserveClosedDialogFrame = false
          ditherTransition.cancelOwned(visualOwner)
          sceneEntrySession.cancel()
          fadeDriver.cancelOwned(visualOwner, 0)
          markSceneLoad(fromSceneId, sceneId, 'error')
        },
      }).finally(() => {
        if (sourceExitFadeOwner === visualOwner) setSourceExitFadeOwner(undefined)
        if (sourceFrame && fadingSourceFrame === sourceFrame) fadingSourceFrame = undefined
      })
      const entry = plan.onEnterEntry
      markSceneLoad(fromSceneId, sceneId, 'committed')
      applyWorldToScene()
      pendingOnEnter = plan.onEnterBinding ? sceneId : null
      sceneChangedByScript = 'arrival' // X1:演出链全部收尾后写 auto 档
      autoRunnersPendingForEntry = Boolean(entry)
      autoRunnersGatePending = undefined
      if (!entry) {
        if (!cut || fadeDriver.value > 0) {
          autoRunnersGatePending = transition?.kind === 'source' ? 'source' : 'modern'
          markSceneLoad(fromSceneId, sceneId, 'fade-in')
          const fadeInMs = transition?.inMs ?? 260
          await hostFade('in', fadeInMs, 'black', signal, visualOwner)
          assertRequestCurrent()
          autoRunnersGatePending = undefined
        }
        markSceneLoad(fromSceneId, sceneId, 'done')
        startAutoRunners()
      } else {
        markSceneLoad(fromSceneId, sceneId, 'entry-ready')
      }
    },
    ditherScreen: (ms, signal) => {
      assertRunnerActive(signal, '屏幕渐变所属 runner 已取消')
      // 非 entry 的独立 0x73 仍在命令现场 snapshot，不参与场景入场事务。
      dialogBox.close()
      ditherZeroFrameMatchesBackup = null
      ditherZeroFrameDiffersFromTarget = null
      return awaitOwnedDither(
        () =>
          ditherTransition.beginSnapshot(
            () => ctx.getImageData(0, 0, canvas.width, canvas.height),
            ms,
            {},
            signal,
          ),
        signal,
        '屏幕渐变所属 runner 已取消',
      )
    },
    holdScreen: hostHoldScreen,
    revealScreen: hostRevealScreen,
    setPartyFacing: (fc, gesture, member) => {
      if (member) {
        turnFollower(member, fc, gesture)
        return
      }
      // A nudge and the following stop can commit before the next draw. Freeze
      // the formation from the last moved position before switching to idle.
      if (walking) deriveFollowers()
      facing = fc
      walking = false
      clearArrivalPose()
      worldPresentation.setPartyGesture(gesture ?? null)
    },
    setActorSprite: async (actorId, spriteId, signal) => {
      assertRunnerActive(signal, `0x65 换装 ${actorId} 的 runner 已取消`)
      // 原版 0x65:rgwSpriteNum[role]=sprite,持续到下次显式切换(开场练武/疯跑后脚本自切回)。
      const actor = project.actorsById[actorId]
      if (!actor) throw new Error(`0x65 换装角色 ${actorId} 不在 actors 表`)
      const def = requireSpriteDef(spriteId, `0x65 换装 ${actorId}`)
      const worldToken = worldMutationIntent.capture()
      const scriptMutationToken = scriptMutationIntent.capture()
      const intent = actorMutationIntent(actorSpriteMutationIntents, actorId)
      const actorToken = intent.begin()
      const frames =
        spriteCache.get(project.assetResolver, def.asset) ??
        (await awaitRunner(
          spriteCache.load(project.assetResolver, def.asset),
          signal,
          `0x65 换装 ${actorId} 的 runner 已取消`,
        ))
      await atScriptMutation(signal, () => {
        assertRunnerActive(signal, `0x65 换装 ${actorId} 的 runner 已取消`)
        worldMutationIntent.assertCurrent(worldToken, `0x65 换装 ${actorId} 的所属世界已失效`)
        scriptMutationIntent.assertCurrent(scriptMutationToken, `0x65 换装 ${actorId} 的脚本已失效`)
        intent.assertCurrent(actorToken, `0x65 换装 ${actorId} 已被更新请求取代`)
        // 切回角色本体 = 撤销临时覆盖；持久 appearance 仍按其自身优先级生效。
        if (def.id === actor.spriteId) actorSpriteOverrides.delete(actorId)
        else actorSpriteOverrides.set(actorId, { def, frames })
      })
    },
    // 0x1A 写角色的持久形象。角色可以先在队外换装，再以新形象入队。
    setActorAppearance: async (actorTemplate, patch, signal) => {
      assertRunnerActive(signal, `0x1A 换形象 ${actorTemplate} 的 runner 已取消`)
      const findActor = () =>
        world.party.find((member) => member.template === actorTemplate) ??
        world.reserve?.find((member) => member.template === actorTemplate)
      const target = findActor()
      if (!target) {
        host.report(`setActorAppearance: 找不到角色 ${actorTemplate}`)
        return
      }
      const worldToken = worldMutationIntent.capture()
      const scriptMutationToken = scriptMutationIntent.capture()
      const intent = actorMutationIntent(actorAppearanceMutationIntents, actorTemplate)
      const actorToken = intent.begin()
      const readiness: Promise<unknown>[] = []
      if (patch.spriteId) {
        const def = requireSpriteDef(patch.spriteId, `0x1A 换形象 ${actorTemplate}`)
        readiness.push(spriteCache.load(project.assetResolver, def.asset))
      }
      if (patch.battleSprite) {
        const def = project.battleSpritesById[patch.battleSprite]
        if (!def)
          throw new Error(
            `0x1A 换形象 ${actorTemplate}: BattleSpriteDef "${patch.battleSprite}" 不存在`,
          )
        readiness.push(
          loadBattleSpriteDefinition(
            project.battleSpriteCache,
            project.assetResolver,
            def,
            'player-fighter',
          ),
        )
      }
      await awaitRunner(
        Promise.all(readiness),
        signal,
        `0x1A 换形象 ${actorTemplate} 的 runner 已取消`,
      )
      await atScriptMutation(signal, () => {
        assertRunnerActive(signal, `0x1A 换形象 ${actorTemplate} 的 runner 已取消`)
        worldMutationIntent.assertCurrent(
          worldToken,
          `0x1A 换形象 ${actorTemplate} 的所属世界已失效`,
        )
        scriptMutationIntent.assertCurrent(
          scriptMutationToken,
          `0x1A 换形象 ${actorTemplate} 的脚本已失效`,
        )
        intent.assertCurrent(actorToken, `0x1A 换形象 ${actorTemplate} 已被更新请求取代`)
        const current = findActor()
        if (current?.id !== target.id)
          throw asyncIntentAbortError(`0x1A 换形象 ${actorTemplate} 时角色实例已替换`)
        current.appearance = { ...current.appearance, ...patch }
      })
    },
    fleeBattle: () => {
      host.report('fleeBattle: 战斗演出专用命令,大世界上下文忽略')
    },
    setEntityState: () => applyWorldEntityGatesToScene(), // runner 已写 world.script,这里只重放显隐/碰撞
    // 0x13 实体绝对定位:持久写 entityPos(跨场景 36/54 处,进场重放)+ 本场景活体生效
    setEntityPos: (id, pos) => {
      const e = activeScene.scene.entities.find((x) => x.id === id)
      const height = e?.pos.height ?? 0
      runtimeScript.entityPos ??= {}
      runtimeScript.entityPos[id] = { col: pos.col, row: pos.row, height }
      applyWorldEntityPositionToScene(id)
    },
    // 0x12 相对队伍摆位:绝对格 = 队伍当前格 + (dcol,drow);持久/活体同 setEntityPos
    setEntityPosRelParty: (id, dcol, drow) => {
      const e = activeScene.scene.entities.find((x) => x.id === id)
      const height = e?.pos.height ?? 0
      runtimeScript.entityPos ??= {}
      runtimeScript.entityPos[id] = {
        col: player.pos.col + dcol,
        row: player.pos.row + drow,
        height,
      }
      applyWorldEntityPositionToScene(id)
    },
    // 0x6F 源状态读取:脚本覆写优先,否则活体推导(隐 0 / 挡路 2 / 可见 1)
    getEntityState: (id) => {
      const st = readOwnEntry(runtimeScript.entityState, id)
      if (st !== undefined) return st
      const e = activeScene.scene.entities.find((x) => x.id === id)
      if (!e) return undefined
      const gates = entityLifecycleGates(e)
      return gates.visible ? (gates.collidable ? 2 : 1) : 0
    },
    // 0x23 卸装:原版角色号 → 模板 → 实例;卸下退回背包(离队成员在 reserve 照卸)
    unequipRole: (roleIdx, slot) => {
      const tid = ORIGINAL_ROLE_TEMPLATES[roleIdx]
      const inst =
        world.party.find((c) => c.template === tid) ??
        world.reserve?.find((c) => c.template === tid)
      if (!inst) return
      const slots =
        slot === 'all'
          ? Object.keys(inst.equipment)
          : [['head', 'cloak', 'body', 'weapon', 'feet', 'accessory'][slot]].filter(
              (x): x is string => !!x,
            )
      for (const k of slots) {
        const itemId = inst.equipment[k]
        if (!itemId) continue
        delete inst.equipment[k]
        const entry = world.inventory.find((x) => x.itemId === itemId)
        if (entry) entry.count += 1
        else world.inventory.push({ itemId, count: 1 })
      }
    },
    setEntityFacing: (id, fc) => {
      motion.clearScriptGaitHandoffs(id)
      const e = activeScene.scene.entities.find((x) => x.id === id)
      if (e) e.facing = fc
    },
    faceEntityToParty: (id, interactiveSelf) => {
      motion.clearScriptGaitHandoffs(id)
      const e = activeScene.scene.entities.find((entity) => entity.id === id)
      if (!e || (e.pos.col === player.pos.col && e.pos.row === player.pos.row)) return
      const trigger = interactiveSelf ? e.pages?.[0]?.trigger : undefined
      const search = trigger?.on === 'interact' ? { facing, range: trigger.range } : undefined
      e.facing = scriptFacingToward(e.pos, player.pos, search)
    },
    setEntityFrame: (id, frame) => {
      motion.clearScriptGaitHandoffs(id)
      motion.setExplicitAnimation(id, frame)
      worldPresentation.setEntityFrame(id, frame)
    },
    playEntityAction: (id, binding, signal) => {
      motion.clearScriptGaitHandoffs(id)
      assertRunnerActive(signal, `实体 ${id} 动作所属 runner 已取消`)
      const entity = activeScene.scene.entities.find((candidate) => candidate.id === id)
      if (!entity)
        throw new Error(`playEntityAction: 实体 "${id}" 不在当前场景 ${activeScene.scene.id}`)
      const sprite = activeScene.entitySpriteDefs.get(id)
      if (!sprite) throw new Error(`playEntityAction: 实体 "${id}" 没有可解析的大世界精灵`)
      const loaded = spriteCache.get(project.assetResolver, sprite.asset)
      const resolved = resolveSpriteActionBinding(
        sprite,
        binding,
        loaded?.frames.length,
        `playEntityAction: 场景 ${activeScene.scene.id} 实体 ${id}`,
      )
      // 新动作接管外观时清掉显式定帧；移动中的走帧仍保留并以更高优先级暂停动作。
      const activation = signal ? autoActivationBySignal.get(signal) : undefined
      const source = activation ? 'automatic' : 'script'
      // Re-entering a saved waiter/receipt is not a fresh visual command. A newer foreground
      // pose may already own this image, so do not replay the original clearing side effects.
      if (!entityActions.resumesAwaited(id, binding, source, activation?.entityId)) {
        worldPresentation.clearEntityFrame(id)
        motion.clearExplicitAnimation(id)
      }
      if (activation) automaticActionOwners.set(activation.entityId, activation.controller)
      return entityActions.play(
        id,
        resolved,
        signal,
        source,
        signal ? autoActivationBySignal.get(signal)?.entityId : undefined,
        signal ? automaticActions.get(signal)?.awaited : undefined,
      )
    },
    stopEntityAction: (id, reset) => entityActions.stop(id, reset),
    giveItem: async (itemId, count, signal) => {
      assertRunnerActive(signal, `giveItem(${itemId}) 的 runner 已取消`)
      const mutationToken = worldMutationIntent.capture()
      const scriptMutationToken = scriptMutationIntent.capture()
      await awaitRunner(
        prepareItemSounds(itemId, signal),
        signal,
        `giveItem(${itemId}) 的 runner 已取消`,
      )
      await atScriptMutation(signal, () => {
        assertRunnerActive(signal, `giveItem(${itemId}) 的 runner 已取消`)
        worldMutationIntent.assertCurrent(mutationToken, `giveItem(${itemId}) 的所属世界已失效`)
        scriptMutationIntent.assertCurrent(scriptMutationToken, `giveItem(${itemId}) 的脚本已失效`)
        const entry = world.inventory.find((x) => x.itemId === itemId)
        if (entry) entry.count += count
        else world.inventory.push({ itemId, count })
      })
    },
    loseItem: (itemId, count) => {
      removeOwnedItems(world, itemId, count)
    },
    giveMoney: (delta) => {
      world.money = Math.max(0, world.money + delta)
    },
    playSound: (asset) => {
      sfx.play(asset)
    },
    playMusic: (asset, signal) => {
      const entry = sceneEntrySession.active
      const commitMusic = (play: () => void) => {
        world.audio ??= {}
        world.audio.currentMusic = asset
        play()
      }
      if (
        signal &&
        entry?.phase === 'preparing' &&
        entry.targetSceneId === activeScene.scene.id &&
        !autoActivationBySignal.has(signal)
      ) {
        const cancelled = '入场配乐所属的场景已取消'
        return awaitRunner(bgm.prepare(asset, signal), signal, cancelled).then((play) => {
          assertRunnerActive(signal, cancelled)
          if (sceneEntrySession.active?.token !== entry.token)
            throw asyncIntentAbortError(cancelled)
          commitMusic(play)
        })
      }
      commitMusic(() => bgm.play(asset))
    },
    stopMusic: () => {
      world.audio ??= {}
      world.audio.currentMusic = null
      bgm.stop()
    },
    // W6 氛围(0x53 昼/0x54 夜):world.ambience 权威(随存档),默认以 300ms 过渡
    setAmbience: (id, fadeMs = AMBIENCE_FADE_MS) => {
      if (id !== 'day' && !project.ambiences.some((a) => a.id === id)) {
        console.warn(`[reforge] setAmbience: 氛围 "${id}" 不在 ambiences 表,忽略`)
        return
      }
      if ((world.ambience ?? 'day') === id) return
      world.ambience = id
      const entry = sceneEntrySession.active
      if (
        ownedBlackMatte() ||
        // A completed script fade also covers the whole world. The following
        // reveal must start in the new light, with no visible palette tween.
        (!fadeDriver.active && fadeCurtain === 'black' && fadeDriver.value === 1) ||
        (entry?.phase === 'preparing' && entry.targetSceneId === activeScene.scene.id)
      )
        syncAmbience()
      else ambienceFx = { from: ambienceShown, start: frames.now, durMs: fadeMs }
    },
    // 0x80 昼夜切换(扬州夜转昼等):day↔night 翻转,fadeMs 渐变
    // (原版 PaletteFade 真值 3200ms;此前 setAmbience 固定 300ms 过快)
    toggleDayNight: (fadeMs) => {
      const next = (world.ambience ?? 'day') === 'day' ? 'night' : 'day'
      if (next !== 'day' && !project.ambiences.some((a) => a.id === next)) return
      world.ambience = next
      ambienceFx = { from: ambienceShown, start: frames.now, durMs: fadeMs }
    },
    shakeScreen: (timeFrames, level) => {
      screenShake.start(timeFrames, level, sceneEntrySession.active?.phase === 'preparing')
    },
    // 0x1B-1D 全队资源变化:仅活人,clamp；0x1D 缺省 HP/MP 同改。
    increaseHpMp: (amount, pools) => {
      for (const c of world.party) {
        if (c.hp <= 0) continue
        if (pools === 'hp' || pools === 'both') c.hp = Math.max(0, Math.min(c.maxHP, c.hp + amount))
        if (pools === 'mp' || pools === 'both') c.mp = Math.max(0, Math.min(c.maxMP, c.mp + amount))
      }
    },
    // 0x22 全队复活(仅死者):HP = max×tenths/10 + 解重毒 + 清临时状态(0x22 遍历 RemovePlayerStatus)
    revivePartyAll: (tenths) => {
      for (const c of world.party) {
        if (c.hp > 0) continue
        // 一阶段 OP_REVIVE_PLAYER 真值:floor(max×tenths/10),无保底 1
        c.hp = Math.floor((c.maxHP * tenths) / 10)
        curePoisons(c, project.poisonsById, 'severe')
        if (c.extraStatuses?.length) c.extraStatuses = []
      }
    },
    // 0x55 学仙术:原版角色号(0李逍遥…4阿奴)→ 固定模板 id;离队成员也照学
    // (原版 PlayerRoles 全局存活);已会不重复。找不到实例 → 记在模板名下(入队时同键)。
    learnSkill: (roleIdx, skillId) => {
      const tid = ORIGINAL_ROLE_TEMPLATES[roleIdx]
      if (!tid || !project.skills[skillId]) return
      const inst =
        world.party.find((c) => c.template === tid) ??
        world.reserve?.find((c) => c.template === tid)
      const actorId = inst?.id ?? tid
      world.learnedSkills[actorId] ??= []
      const list = world.learnedSkills[actorId]
      if (!list.includes(skillId)) list.push(skillId)
    },
    // E6b 显式定位权威(手工演出精细控制;隐式接管见 scriptHost 位移视图)
    takeEntity: (id) => {
      takeByScript(id)
    },
    releaseEntity: (id) => {
      if (id === undefined) releaseAllAuthority()
      else releaseAuthority(id)
    },
    // E7 载具(D20 父动子随;原版 0xA1 聚拢 + 0x3F/44/97 骑乘的 clean 表达)
    // 乘筏可聚拢，渡船走位则可保留登船时的队形。
    mountParty: (entityId, dx, dy, riders = [], preserveFormation = false) => {
      const parent = activeScene.scene.entities.find((entity) => entity.id === entityId)
      if (
        !parent ||
        entityMotionPermanentlyRemoved(entityId) ||
        !entityLifecycleGates(parent).visible
      ) {
        host.report(`mountParty 拒绝无效/不可见/已移除载具 ${entityId}`)
        return
      }
      if (preserveFormation) deriveFollowers()
      const leader = { ...player.pos }
      setAuthority('party', { kind: 'mount', parent: entityId, dx, dy })
      for (let member = 1; member < world.party.length; member++) {
        const pose = preserveFormation ? followerPos[member] : undefined
        followerAuth.set(member, {
          kind: 'mount',
          parent: entityId,
          dx: pose ? dx + pose.pos.col - leader.col : dx,
          dy: pose ? dy + pose.pos.row - leader.row : dy,
        })
      }
      for (const rider of riders) {
        const child = activeScene.scene.entities.find((entity) => entity.id === rider.id)
        if (child && entityLifecycleGates(child).visible)
          setAuthority(rider.id, { kind: 'mount', parent: entityId, dx: rider.dx, dy: rider.dy })
      }
      // Mount is a synchronous authority mutation. Materialize its derived leader/follower pose
      // before another producer can capture a motion snapshot in this frame.
      deriveMounts()
      deriveFollowers()
    },
    unmountParty: () => {
      dismountParty()
    },
    // C7 队伍变更(D22 reserve):候选世界完整解析/预载后一次提交，失败或 abort 不留半队伍。
    setParty: async (members, signal) => {
      assertRunnerActive(signal, 'setParty 的 runner 已取消')
      const landedTouch = nativeTouchBodyAtStart(signal)
      const retainLandingTrail =
        signal &&
        signal === scriptAbort?.signal &&
        (touchLandingSceneSession !== undefined || landedTouch?.step !== undefined)
      const worldToken = worldMutationIntent.capture()
      const scriptMutationToken = scriptMutationIntent.capture()
      const partyToken = partyMutationIntent.begin()
      const assertCurrent = (): void => {
        assertRunnerActive(signal, 'setParty 的 runner 已取消')
        worldMutationIntent.assertCurrent(worldToken, 'setParty 的所属世界已失效')
        scriptMutationIntent.assertCurrent(scriptMutationToken, 'setParty 的脚本已失效')
        partyMutationIntent.assertCurrent(partyToken, 'setParty 已被更新请求取代')
      }
      if (retainLandingTrail && !landedTouch?.presented) await frames.waitForWorldPaint(signal)
      await commitLatestPreparedSnapshot({
        runAtBoundary: (action) => atScriptMutation(signal, action),
        waitForResources: (pending) => scriptWorkIO(pending, signal),
        assertCurrent,
        snapshot: () => structuredClone(world),
        mutate: (candidate) => {
          applySetParty(candidate, members, project.actorsById)
          if (!candidate.party[0]) throw new Error('setParty: 队伍不能为空')
        },
        requiredResources: (candidate) =>
          candidate.party
            .map((member) => partySpriteDef(member).asset)
            .filter((asset) => !spriteCache.get(project.assetResolver, asset)),
        prepare: (asset) =>
          awaitRunner(
            spriteCache.load(project.assetResolver, asset),
            signal,
            `setParty 预载 ${asset} 时 runner 已取消`,
            false,
          ).then(() => undefined),
        commit: (candidate) => {
          // Swapping the same actors changes the occupants of the
          // slots. Static offsets and standing turns are part of that
          // formation and can differ from the last walking trail.
          const reordering =
            world.party.length === candidate.party.length &&
            world.party.every((old) => candidate.party.some((next) => next.id === old.id))
          if (world.party[0]?.id !== candidate.party[0]?.id) {
            authoredPartyFacing = null
            clearArrivalPose()
            worldPresentation.clearPartyPoses()
            // Rejoining a solo walker reuses the actual path, including
            // fractional strides. OP_SET_PARTY does not teleport the group.
            const regrouping = world.party.length === 1 && candidate.party.length > 1
            if (
              !regrouping &&
              !reordering &&
              !retainLandingTrail &&
              contactStride(signal) === undefined
            )
              trail = seedFormationTrail(player.pos, facing)
          } else {
            worldPresentation.clearFollowerPoses()
          }
          world.party = candidate.party
          world.reserve = candidate.reserve
          world.learnedSkills = candidate.learnedSkills
          if (!reordering) followerFrozen.length = 0
          followerPos.length = 0
          followerAuth.clear()
          // setParty changes the follower index set but must not leave an active party mount in a
          // leader-only half-state. Rebind every new member to the same carrier/offset before the
          // compound footprint is rebuilt; otherwise stale formation positions become ghost body
          // offsets on the next motion snapshot.
          const partyOwner = authority.get('party')
          if (partyOwner?.kind === 'mount') {
            for (let member = 1; member < world.party.length; member++)
              followerAuth.set(member, {
                kind: 'mount',
                parent: partyOwner.parent,
                dx: partyOwner.dx,
                dy: partyOwner.dy,
              })
            deriveMounts()
          }
          deriveFollowers()
        },
      })
    },
    applyActorCondition: (actor, condition, signal) => {
      assertRunnerActive(signal, `角色 ${actor} 的状态施加已取消`)
      applyWorldActorCondition(world, actor, condition, project.poisonsById)
    },
    clearActorCondition: (actor, condition, signal) => {
      assertRunnerActive(signal, `角色 ${actor} 的状态清除已取消`)
      clearWorldActorCondition(world, actor, condition, project.poisonsById)
    },
    setFollowers: async (spriteIds, signal) => {
      assertRunnerActive(signal, 'setFollowers 的 runner 已取消')
      const worldToken = worldMutationIntent.capture()
      const scriptMutationToken = scriptMutationIntent.capture()
      const defs = spriteIds.map((spriteId) =>
        requireSpriteDef(spriteId, `0x98 编外跟随者 ${spriteId}`),
      )
      await awaitRunner(
        Promise.all(defs.map((def) => spriteCache.load(project.assetResolver, def.asset))),
        signal,
        'setFollowers 的 runner 已取消',
      )
      assertRunnerActive(signal, 'setFollowers 的 runner 已取消')
      worldMutationIntent.assertCurrent(worldToken, 'setFollowers 的所属世界已失效')
      scriptMutationIntent.assertCurrent(scriptMutationToken, 'setFollowers 的脚本已失效')
    },
    ride: async (entityId, to, speed, signal) => {
      assertRunnerActive(signal, `骑乘 ${entityId} 的 runner 已取消`)
      // 骑行 = 确保全员挂载 + 驱动载具走位(party 每 tick 派生跟随,相机随 render 帧更新)
      const a = authority.get('party')
      if (!(a?.kind === 'mount' && a.parent === entityId)) host.mountParty(entityId, 0, 0)
      takeByScript(entityId) // 载具本身按位移指令语义接管(其 auto 暂停)
      await scheduleEntityMove('script', entityId, to, speed, signal, undefined, {
        slowCadence: false,
        preserveFacing: true,
      })
      assertRunnerActive(signal, `骑乘 ${entityId} 的 runner 已取消`)
    },
    // Base host is authored/scripted by default. autoHost below selects its own independent slot.
    moveEntity: async (id, to, speed, signal) => {
      await scheduleEntityMove('script', id, to, speed, signal)
    },
    stepEntity: (id, dir) => {
      const e = activeScene.scene.entities.find((x) => x.id === id)
      if (!e || entityMotionPermanentlyRemoved(id)) return
      e.facing = dir
      // 原版单步 op(0x0B-0E)= NPCWalkOneStep(speed 2)= 4/2px = 0.25 格(script.c:660;
      // scene.c:887-888)。! 曾 0.5 格且误引 play.c:213(那是追逐 speed8=16/8px)→ 步距 2×。
      e.pos = stepEntityPos(e.pos, dir)
      markEntityGait(id, 'script', motion.nextCommandEpoch())
    },
    animEntity: (id) => {
      // setEntityFrame is a one-shot pose override. An authored animEntity sequence explicitly
      // resumes the sprite animation, so the stale override must not mask its advancing phase.
      worldPresentation.clearEntityFrame(id)
      motion.advanceExplicitAnimation(id)
    },
    nudgeEntity: (id, dx, dy) => {
      // 增量制(0x6C/0x7D 像素位移):绝对 pixelToGrid 的 round 会把 ±4,±2px 碎步吞成 0
      // (开场锅挥动纹丝不动的根因)——格坐标直接累加小数增量。
      const e = activeScene.scene.entities.find((x) => x.id === id)
      if (!e || entityMotionPermanentlyRemoved(id)) return
      const d = pixelDeltaToGridDelta(dx, dy)
      e.pos = { ...e.pos, col: e.pos.col + d.dcol, row: e.pos.row + d.drow }
    },
    moveParty: (to, speed, signal, walkStart) => {
      try {
        assertRunnerActive(signal, '队伍走位所属 runner 已取消')
      } catch (error) {
        return Promise.reject(error)
      }
      dismountParty() // 走位即下筏(原版 ride 是 op-scoped,挂载不跨走位;零持久态)
      takeByScript('party')
      const pending = motion.schedulePartyMove(to, speed, signal)
      // A rejoined follower first appears in formation on the first stride.
      // At corners only the same runner's still unpainted landing may be reused.
      if (
        signal &&
        signal === scriptAbort?.signal &&
        motion.partyMove &&
        ((walkStart === 'regroup' && world.party.length > 1) ||
          (walkStart === 'corner' && hasUnpaintedWalk(signal)))
      )
        advancePartyStep(motion.partyMove, true)
      return pending
    },
    nudgeParty: (dx, dy, layer, nextFacing) => {
      takeByScript('party')
      // 0x6E 第三操作数是覆盖写，不是增量；layer=0 也必须清掉上一段演出的层。
      if (layer === 0) delete canonicalScript.vars['sys:partyLayer']
      else canonicalScript.vars['sys:partyLayer'] = layer
      const departure = facing
      if (nextFacing !== undefined && nextFacing !== facing) {
        const settled = settleWalkAnimation({ walking, stepFrame })
        walking = settled.walking
        stepFrame = settled.stepFrame
        facing = nextFacing
      }
      const d = pixelDeltaToGridDelta(dx, dy) // 同 nudgeEntity:增量制保碎步小数
      player.pos = { ...player.pos, col: player.pos.col + d.dcol, row: player.pos.row + d.drow }
      recordDeparture(trail, player.pos, facing, departure)
      if (dx !== 0 || dy !== 0) {
        if (runner && displacedParty?.owner !== runner) {
          displacedParty = {
            owner: runner,
            facing,
            gesture:
              authoredPartyFacing?.owner === runner && authoredPartyFacing.facing === facing
                ? worldPresentation.partyGesture
                : null,
          }
        }
        authoredPartyFacing = null
        delete canonicalScript.vars['sys:arrivalGesture']
        walking = true
        worldPresentation.clearPartyPoses()
        stepFrame = (stepFrame + 1) % 4
      }
      updateCamera()
    },
    cameraPan: (pan, signal) => presentation.run([pan], signal ?? new AbortController().signal),
    cameraSnap: (to) => {
      void presentation.run(
        [{ kind: 'cameraSnap', ...(to ? { to } : {}) }],
        new AbortController().signal,
      )
    },
    startBattle: async (team, battleOpts, runnerSignal) =>
      await battleHost.start(team, battleOpts, runnerSignal),
    openShop: (shopId, mode, signal) => {
      assertRunnerActive(signal, `商店 #${shopId} 所属 runner 已取消`)
      // 买 = 店铺货单;卖 = 背包列表，确认前判定可售。店不存在 → 报错即回(脚本继续,不卡死)。
      const list =
        mode === 'buy'
          ? (project.shops.find((x) => x.id === shopId)?.items ?? null)
          : sellGrid(world, project.items)
      if (list === null) {
        host.report(`openShop: 店 #${shopId} 不在 shops 表`)
        return Promise.resolve()
      }
      return scriptWorkWait<void>(signal, (resolve, reject) => {
        let settled = false
        const entry = {
          ui: openShopUi(mode, [...list]),
          resolve: (): void => {
            if (settled) return
            settled = true
            signal?.removeEventListener('abort', abort)
            if (shop === entry) shop = null
            resolve()
          },
        }
        const abort = (): void => {
          if (settled) return
          settled = true
          if (shop === entry) shop = null
          signal?.removeEventListener('abort', abort)
          reject(asyncIntentAbortError(`商店 #${shopId} 所属 runner 已取消`))
        }
        shop?.resolve()
        shop = entry
        signal?.addEventListener('abort', abort, { once: true })
        if (signal?.aborted) abort()
      })
    },
    // The destination commits the requested pose and cue under the caller's lifetime.
    teleportOut: async (signal, presentation) => {
      assertRunnerActive(signal, '传送出口所属 runner 已取消')
      const canonical = sceneResources.peek(activeScene.scene.id)
      if (!canonical) throw new Error(`script 当前场景未缓存: ${activeScene.scene.id}`)
      const ran = await runDetachedScriptChain(signal, async (runtime, runSignal) => {
        const arrival =
          presentation?.gatherParty || presentation?.arrivalSound
            ? { gatherParty: presentation.gatherParty, arrivalSound: presentation.arrivalSound }
            : undefined
        const previous = arrival && teleportArrivals.get(runSignal)
        if (arrival) {
          // An item closes its menu before the scene hook sets the landing
          // pose or clears the wave. Hold that last unobstructed world for
          // the outgoing fade, never the menu or the destination pose.
          let source: ImageData | undefined
          if (canPaintUncoveredWorld() && !dialogBox.visible) {
            await frames.waitForWorldPaint(runSignal, true)
            assertRunnerActive(runSignal, '传送出口所属 runner 已取消')
            source = ctx.getImageData(0, 0, canvas.width, canvas.height)
          }
          teleportArrivals.set(runSignal, Object.assign(arrival, { source }))
        }
        try {
          const completed = await runtime.runSceneHook(canonical, 'onTeleport', {
            signal: runSignal,
          })
          if (completed && arrival) {
            assertRunnerActive(runSignal, '传送出口所属 runner 已取消')
            applyTeleportArrival(arrival)
          }
          return completed
        } finally {
          if (arrival) {
            if (previous) teleportArrivals.set(runSignal, previous)
            else teleportArrivals.delete(runSignal)
          }
        }
      })
      assertRunnerActive(signal, '传送出口所属 runner 已取消')
      return ran
    },
    // 演出期 runner 活跃 → 游戏循环吞输入；视频 URL 只经 catalog resolver 获得。
    playVideo: async (asset, signal) =>
      presentation.run([{ kind: 'video', asset }], signal ?? new AbortController().signal),
    // 帧动画逐帧写 Cinematic Layer；
    // World Layer 在下、对话/UI 在上，播放与末帧保持共用同一条合成路径。
    playFrameAnimation: async (asset, opts, signal) =>
      presentation.run(
        [
          {
            kind: 'frameAnimation',
            asset,
            ...(opts?.frameRate !== undefined ? { frameRate: opts.frameRate } : {}),
            ...(opts?.startFrame !== undefined ? { startFrame: opts.startFrame } : {}),
            ...(opts?.endFrame !== undefined ? { endFrame: opts.endFrame } : {}),
            ...(opts?.holdLastFrame !== undefined ? { holdLastFrame: opts.holdLastFrame } : {}),
            ...(opts?.initialFadeInMs !== undefined
              ? { initialFadeInMs: opts.initialFadeInMs }
              : {}),
          },
        ],
        signal ?? new AbortController().signal,
      ),
    clearFrameAnimation: resetFrameAnimationPresentation,
    confirm: async (signal) => {
      assertRunnerActive(signal, '确认框所属 runner 已取消')
      const heldFrame = ctx.getImageData(0, 0, canvas.width, canvas.height)
      preserveClosedDialogFrame = false
      const answer = scriptConfirmModal.enqueue(heldFrame, signal ?? new AbortController().signal)
      activateScriptConfirm()
      return answer
    },
    query: {
      hasItem: (itemId, atLeast) =>
        (world.inventory.find((x) => x.itemId === itemId)?.count ?? 0) >= atLeast,
      ownsItem: (itemId, atLeast) => ownedItemCount(world, itemId) >= atLeast,
      money: () => world.money,
      inParty: (actorId) => world.party.some((c) => c.id === actorId || c.template === actorId),
      allFullHp: () => world.party.every((c) => c.hp >= c.maxHP),
      itemEquipped: (itemId, atLeast) =>
        world.party.reduce(
          (n, c) => n + Object.values(c.equipment).filter((v) => v === itemId).length,
          0,
        ) >= atLeast,
      entityInScene: (id) => activeScene.scene.entities.some((x) => x.id === id),
      entitiesNear: (from, to, range) =>
        areEntityPositionsNear(
          activeScene.scene.entities.find((entity) => entity.id === from)?.pos,
          activeScene.scene.entities.find((entity) => entity.id === to)?.pos,
          range,
        ),
      facingEntity: (id, range) => {
        const entity = activeScene.scene.entities.find((candidate) => candidate.id === id)
        if (!entity || !entityLifecycleGates(entity).visible) return false
        const step = WALK_STEP[facing]
        const front = {
          col: player.pos.col + step.dcol,
          row: player.pos.row + step.drow,
          height: player.pos.height,
        }
        return gridDist(front, entity.pos) <= Math.max(0, range)
      },
    },
    // 0x99 当前场景即时换底图:预载完成后在一个无 await 提交块中同时写运行态与持久 override。
    reloadMap: async (mapId, signal, commitCanonical) => {
      assertRunnerActive(signal, `reloadMap(${mapId}) 的 runner 已取消`)
      if (!commitCanonical) throw new Error('reloadMap 缺 canonical 同步提交控制')
      const scriptMutationToken = scriptMutationIntent.capture()
      const sceneAtRequest = activeScene.scene
      const scriptAtRequest = canonicalScript
      const assets = await awaitRunner(
        getMapAssets(mapId),
        signal,
        `reloadMap(${mapId}) 的 runner 已取消`,
      )
      await atScriptMutation(signal, () => {
        assertRunnerActive(signal, `reloadMap(${mapId}) 的 runner 已取消`)
        scriptMutationIntent.assertCurrent(scriptMutationToken, `reloadMap(${mapId}) 的脚本已失效`)
        if (activeScene.scene !== sceneAtRequest)
          throw asyncIntentAbortError(`reloadMap(${mapId}) 的所属场景已失效`)
        if (world.script !== scriptAtRequest)
          throw asyncIntentAbortError(`reloadMap(${mapId}) 的所属脚本世界已失效`)
        const nextRenderer = new Canvas2DRenderer(ctx, activeScene.palette, assets.tilesets)
        const nextRoom = { col: 0, row: 0, cols: assets.map.width, rows: assets.map.height }
        commitCanonical()
        activeScene.replaceMap(assets, nextRenderer, nextRoom)
      })
    },
    // 0xA0 游戏通关退出 → 回标题屏(复用系统菜单 quit 的 ?menu 干净重启;未存进度弃)
    quitToTitle: async (videos, signal) => {
      assertRunnerActive(signal, '返回标题所属 runner 已取消')
      await playVideoSequence(videos, signal)
      assertRunnerActive(signal, '返回标题所属 runner 已取消')
      resetFrameAnimationPresentation()
      location.href = `${location.pathname}?menu&skip-startup=1`
    },
    report: (msg) => {
      if (!import.meta.env.DEV) return
      if (reportedOnce.has(msg)) return // auto 循环会反复撞同一缺口,去重防刷屏
      reportedOnce.add(msg)
      console.warn('[script]', msg)
    },
  }
  const reportedOnce = new Set<string>()

  /**
   * DEV-only battle gateway. Debug-only overrides stay outside both author commands and
   * the canonical host, while sharing the production launch intent/frame-step guards.
   */
  const startBattleDev = (
    request: {
      enemyTeamId: string
      enemyOverride?: string[]
      partyPreset?: WorldPreset
      fieldId?: number
    },
    signal: AbortSignal,
  ): Promise<BattleResult> => {
    const run = (): Promise<BattleResult> =>
      battleHost.start(
        request.enemyTeamId,
        {
          ...(request.enemyOverride ? { enemyOverride: request.enemyOverride } : {}),
          ...(request.fieldId !== undefined ? { fieldId: request.fieldId } : {}),
        },
        signal,
      )
    return request.partyPreset ? withWorldPreset(world, request.partyPreset, run) : run()
  }

  // ── E6a 权威视图:同一 host 原语,两个调用界面 ──
  // 主脚本视图:位移指令隐式接管目标(决策②:转向/定帧不接管);脚本链收尾统一归还。
  const scriptHost: ScriptHost = {
    ...host,
    setPartyFacing: (fc, gesture, member) => {
      host.setPartyFacing(fc, gesture, member)
      // An explicit leader pose belongs to this interactive chain, including its inline calls.
      if (!member) authoredPartyFacing = runner ? { owner: runner, facing: fc } : null
    },
    moveEntity: async (id, to, speed, signal) => {
      if (entityMotionPermanentlyRemoved(id))
        throw asyncIntentAbortError(`实体 ${id} 已永久移除，走位未执行`)
      takeByScript(id)
      await scheduleEntityMove('script', id, to, speed, signal)
    },
    stepEntity: (id, dir) => {
      if (entityMotionPermanentlyRemoved(id)) return
      // Successive foreground one-steps remain under the same owner. Explicit takeEntity still
      // creates a new authority boundary; reacquiring this implicit owner must not reset phase.
      if (authority.get(id)?.kind !== 'script') takeByScript(id)
      host.stepEntity(id, dir)
    },
    nudgeEntity: (id, dx, dy) => {
      if (entityMotionPermanentlyRemoved(id)) return
      takeByScript(id)
      host.nudgeEntity(id, dx, dy)
    },
    chaseStep: (id, range, speed, floating, signal, worldStep) => {
      if (entityMotionPermanentlyRemoved(id))
        return Promise.reject(asyncIntentAbortError(`追逐实体 ${id} 已永久移除`))
      takeByScript(id)
      return runChaseStep(
        'script',
        id,
        range,
        speed,
        floating,
        signal ?? new AbortController().signal,
        worldStep,
      )
    },
  }
  // auto 巡逻视图:目标实体被主脚本接管 → 该指令暂停/跳过(决策①:仅被接管者暂停,
  // 其余 NPC 照常并行 —— 2026-07-03「不复刻对话冻结 NPC」拍板的精确化)。
  const autoHost: ScriptHost = {
    ...host,
    loadScene: async () => {
      throw new Error('auto 脚本禁止 loadScene，请由 trigger/onEnter 切换场景')
    },
    // 即使注册时已被 take 也保留 endpoint Promise；world planner 在 release 后续走。
    moveEntity: async (id, to, speed, signal) => {
      const ownerSignal = signal ?? autoActivations.get(id)?.controller.signal
      if (!ownerSignal) throw asyncIntentAbortError(`auto 实体 ${id} activation 已失效`)
      const continuationSceneToken = currentMotionSceneSessionId()
      const commandEpoch = await scheduleEntityMove('auto', id, to, speed, ownerSignal)
      try {
        await waitForAutoMotionContinuation(id, continuationSceneToken, ownerSignal)
      } finally {
        motionRuntime.forgetCommittedAutoContinuation(id, commandEpoch)
      }
    },
    stepEntity: (id, dir) => {
      const activation = autoActivations.get(id)
      if (!activation) return
      void runAutoStepThroughContinuation(id, dir, activation.controller.signal).catch(
        (error: unknown) => {
          if (!isAbortError(error)) console.error('[auto:step]', id, error)
        },
      )
    },
    nudgeEntity: (id, dx, dy) => {
      if (authority.has(id)) return
      host.nudgeEntity(id, dx, dy)
    },
    chaseStep: (id, range, speed, floating, signal, worldStep) =>
      runChaseStep(
        'auto',
        id,
        range,
        speed,
        floating,
        signal ?? new AbortController().signal,
        worldStep,
      ),
    takeEntity: (id) => {
      host.report(`auto 脚本不可接管实体(${id});takeEntity 仅主脚本可用`)
    },
    releaseEntity: () => {
      host.report('auto 脚本不可归还权威;releaseEntity 仅主脚本可用')
    },
    mountParty: () => {
      host.report('auto 脚本不可挂载队伍;mountParty 仅主脚本可用')
    },
    unmountParty: () => {
      host.report('auto 脚本不可卸载队伍;unmountParty 仅主脚本可用')
    },
    ride: async (_entityId, _to, _speed, signal) => {
      assertRunnerActive(signal, 'auto 骑乘所属 runner 已取消')
      host.report('auto 脚本不可骑乘;ride 仅主脚本可用')
    },
  }

  const isLifecycleRuntimeCommand = (
    command: RuntimeLeafCommand,
  ): command is Extract<
    RuntimeLeafCommand,
    { kind: 'suspendEntity' | 'hideEntity' | 'restoreEntity' | 'removeEntity' }
  > =>
    command.kind === 'suspendEntity' ||
    command.kind === 'hideEntity' ||
    command.kind === 'restoreEntity' ||
    command.kind === 'removeEntity'

  const refreshCurrentScriptBindings = (): void => {
    const canonical = sceneResources.peek(activeScene.scene.id)
    if (!canonical) throw new Error(`script 当前场景未缓存: ${activeScene.scene.id}`)
    refreshSceneViewBindings(activeScene.scene, validatedBaseScene(canonical), canonicalScript)
  }

  const refreshCurrentCanonicalBindings = (): void => {
    refreshCurrentScriptBindings()
    const pageActions: EntityActionSeed[] = []
    for (const entity of activeScene.scene.entities) {
      const binding = entity.pages?.[0]?.animation
      if (!binding) continue
      const sprite = activeScene.entitySpriteDefs.get(entity.id)
      if (!sprite) continue
      const loaded = spriteCache.get(project.assetResolver, sprite.asset)
      const resolved = resolveSpriteActionBinding(
        sprite,
        binding,
        loaded?.frames.length,
        `reforge: 场景 ${activeScene.scene.id} 实体 ${entity.id} canonical page animation`,
      )
      pageActions.push({ entity: entity.id, ...resolved })
    }
    entityActions.syncBases(pageActions)
  }

  const refreshLifecycleProjection = (
    command: Extract<
      RuntimeLeafCommand,
      { kind: 'suspendEntity' | 'hideEntity' | 'restoreEntity' | 'removeEntity' }
    >,
    commit?: Readonly<{ resetFrameTarget?: { scene: string; entity: string } }>,
  ): void => {
    applyWorldEntityGatesToScene()
    const reset = commit?.resetFrameTarget
    if (reset?.scene === activeScene.scene.id) worldPresentation.clearEntityFrame(reset.entity)
    const target = command.target
    if (target.scene !== activeScene.scene.id) return
    const entity = activeScene.scene.entities.find((candidate) => candidate.id === target.entity)
    if (!entity) return
    const hasAuto = !!entity.pages?.[0]?.auto
    const gates = entityLifecycleGates(entity, { hasAuto, hasHostile: !!entity.hostile })
    hostileReady.delete(entity.id)
    hostileMotionEpoch.delete(entity.id)
    if (command.kind === 'hideEntity' || command.kind === 'removeEntity')
      pendingChaseTerminal.delete(entity.id)
    if (command.kind === 'hideEntity' || command.kind === 'removeEntity') {
      automaticActionOwners.get(entity.id)?.abort()
      automaticActionOwners.delete(entity.id)
    }
    if (command.kind === 'restoreEntity') {
      // restore 只重新开放 lifecycle gate。即使 target 自身没有 auto behavior，它也可能
      // 正被另一个 auto activation 移动；suspend 保留的跨实体 slot/cursor 不能在这里
      // 因 `hasAuto === false` 被误判成终止态。hide 产生的 owner restart 则等 target 真正
      // 可见后再从 canonical cursor 重启。
      maybeResumeLifecycleHiddenMotion(entity.id)
      return
    }
    if (!gates.autoAllowed) {
      if (command.kind !== 'suspendEntity' || motion.gaitOwner(entity.id)?.source !== 'hostile')
        clearEntityGait(entity.id)
      clearMotionStick({ kind: 'entity', id: entity.id })
      // suspend/hide only change visibility/autonomous eligibility. A semantic once-action keeps
      // its promise and clock; hidden rendering already freezes it, while remove truly terminates.
      if (command.kind === 'removeEntity') entityActions.stop(entity.id, false)
      // suspend 是可恢复 pause：auto activation 与 pending endpoint 都必须保留。hide/remove
      // 才终止 auto owner；remove 还会让 authored script target 永久失效。
      if (command.kind !== 'suspendEntity') {
        detachMountChildrenOf(entity.id)
        terminateLifecycleMotion({
          runtime: motionRuntime,
          kind: command.kind === 'removeEntity' ? 'remove' : 'hide',
          targetId: entity.id,
          targetHasAuto: hasAuto,
          hooks: {
            activationEpoch: (ownerId) => autoActivations.get(ownerId)?.epoch,
            abortActivation: (ownerId, expectedEpoch) => {
              const activation = autoActivations.get(ownerId)
              if (!activation || activation.epoch !== expectedEpoch) return
              activation.controller.abort()
              autoActivations.delete(ownerId)
            },
            cancelAutoTarget: (message) => autoMotionSlots.get(entity.id)?.cancel(message),
            cancelScriptTarget: (message) => scriptMotionSlots.get(entity.id)?.cancel(message),
            releaseTargetAuthority: () => releaseAuthority(entity.id),
          },
        })
      }
      return
    }
    // suspend→restore only opens the per-leaf gate. Restarting an existing activation would abort
    // its retained cursor / pending endpoint. Hidden entities have no activation and restart here.
    if (hasAuto && !autoActivations.has(entity.id)) startAutoRunner(entity)
    restartAutoOwnersWaitingOnTarget(entity.id)
  }

  function hasResidentContact(id: string): boolean {
    const scene = activeScene.scene.id
    const actor = sceneResources.peek(scene)?.entities.find((e) => e.id === id)
    const state = readOwnEntry(readOwnEntry(canonicalScript.behaviors.entities, scene), id)
    if (!actor || state?.auto?.selection || state?.trigger?.selection) return false
    const page = resolveBaseEntityPage(actor, state)
    return !!page?.auto && !!page.trigger && page.triggerActivation?.on === 'touch'
  }

  const refreshRuntimeProjection = (
    command: RuntimeLeafCommand,
    commit: Readonly<{ resetFrameTarget?: { scene: string; entity: string } }> | undefined,
    signal: AbortSignal,
    afterPartyWalk = false,
  ): void => {
    if (
      'target' in command &&
      command.target &&
      typeof command.target === 'object' &&
      'scene' in command.target &&
      'entity' in command.target
    ) {
      const target = command.target
      const saved = savedSceneRuntime(target.scene)
      if (saved && target.scene !== activeScene.scene.id)
        invalidateInactiveEntity(saved, target.entity, command, commit?.resetFrameTarget?.entity)
    }
    syncRuntimeScriptScratch(activeScene.scene.id)
    if (isLifecycleRuntimeCommand(command)) {
      refreshLifecycleProjection(command, commit)
      return
    }
    if (
      ((command.kind === 'selectEntityBehavior' && command.channel === 'trigger') ||
        command.kind === 'selectEntityPage' ||
        command.kind === 'setEntityTriggerActivation') &&
      command.target.scene === activeScene.scene.id
    )
      bumpEntityTriggerRevision(command.target.entity)
    let restoredContact: string | undefined
    if (
      command.kind === 'setEntityTriggerActivation' &&
      command.target.scene === activeScene.scene.id &&
      command.selection.kind === 'use' &&
      command.selection.value.on === 'touch'
    ) {
      const id = command.target.entity
      const owner = autoActivationBySignal.get(signal)
      const previous = activeScene.scene.entities.find((e) => e.id === id)?.pages?.[0]?.trigger
      // A page's own automatic routine can restore its touch range after manual interaction.
      // Resolve the actual page from saved state. Scripted departures are not resident routines.
      if (
        previous?.on === 'interact' &&
        owner?.entityId === id &&
        autoActivations.get(id) === owner &&
        hasResidentContact(id)
      )
        restoredContact = id
    }
    if (
      command.kind === 'selectEntityBehavior' ||
      command.kind === 'selectEntityPage' ||
      command.kind === 'setEntityTriggerActivation' ||
      command.kind === 'selectSceneHooks'
    )
      refreshCurrentCanonicalBindings()
    if (restoredContact && !worldTriggerDeliveryBusy() && !pendingTouchTrigger.pending) {
      const touched = findTrigger('touch')
      if (touched?.id === restoredContact) {
        touchLandingSceneSession = currentMotionSceneSessionId()
        fireTrigger(touched)
      }
    }
    if (
      (command.kind === 'selectEntityBehavior' && command.channel === 'auto') ||
      command.kind === 'selectEntityPage'
    ) {
      const target = command.target
      if (target.scene === activeScene.scene.id) {
        const entities = activeScene.scene.entities
        const targetIndex = entities.findIndex(({ id }) => id === target.entity)
        const entity = entities[targetIndex]
        if (entity) {
          const owner = autoActivationBySignal.get(signal)
          // An automatic selector cannot give an earlier scene slot a second turn in this beat.
          const afterEarlierSlot =
            command.kind === 'selectEntityBehavior' &&
            command.selection.kind === 'use' &&
            owner !== undefined &&
            targetIndex < entities.findIndex(({ id }) => id === owner.entityId)
          // Returning control to a speaker's own automatic behaviour
          // must leave its last directed pose on the handoff frame.
          const returningSpeaker =
            command.kind === 'selectEntityBehavior' &&
            command.selection.kind === 'inherit' &&
            owner === undefined &&
            (entity.id === runnerTriggerOwnerId || inlineTriggerOwners.has(entity.id))
          // On a walking beat the resident slots have already had their turn
          // before the foreground resumes and changes a resident's program.
          const afterWalk =
            afterPartyWalk &&
            command.kind === 'selectEntityBehavior' &&
            command.selection.kind === 'use' &&
            signal === scriptAbort?.signal &&
            hasUnpaintedWalk(signal)
          restartAutoRunner(
            entity,
            motion.worldTick + Number(afterEarlierSlot || returningSpeaker || afterWalk),
          )
        }
      }
    }
    if (command.kind === 'setEntityState' || command.kind === 'setMultiEntityState') {
      applyWorldEntityGatesToScene()
      const targets = command.kind === 'setEntityState' ? [command.target] : command.targets
      for (const target of targets)
        if (target.scene === activeScene.scene.id) maybeResumeLifecycleHiddenMotion(target.entity)
    } else if (
      (command.kind === 'setEntityPos' || command.kind === 'setEntityPosRelParty') &&
      command.target.scene === activeScene.scene.id
    )
      applyWorldEntityPositionToScene(command.target.entity)
  }

  function canPaintUncoveredWorld(): boolean {
    return (
      !screenHold.active &&
      !sceneEntrySession.heldFrame &&
      !fadingSourceFrame &&
      !ditherTransition.active &&
      !(frameAnimationPresentation.visibleFrame && frameAnimationLayerCanvas) &&
      !loadReveal &&
      !victoryFrame &&
      !scriptConfirmModal.active &&
      !battlePresentationOwnsScene() &&
      !menus.active &&
      !shop &&
      !fadeDriver.active &&
      fadeDriver.value <= 0.001
    )
  }

  function sourceEntityIsInView(entityId: string): boolean {
    const entity = activeScene.scene.entities.find(({ id }) => id === entityId)
    const definition = activeScene.entitySpriteDefs.get(entityId)
    const frameIndex = worldPresentation.renderedEntityFrame(entityId)
    if (!entity || !definition || frameIndex === undefined || !entityLifecycleGates(entity).visible)
      return false
    const frame = spriteCache.get(project.assetResolver, definition.asset)?.frames[frameIndex]
    if (!frame) return false
    const rect = spriteBlitRect({
      worldX: gridToPixel(entity.pos).x,
      worldY: spriteScreenY(entity.pos),
      anchorX: Math.floor(frame.width / 2),
      anchorY: frame.height,
      frame,
    })
    return eventObjectInViewport(
      Math.round(rect.x - camera.x),
      Math.round(rect.y - camera.y),
      rect.w,
      rect.h,
      { width: canvas.width / WORLD_SCALE, height: canvas.height / WORLD_SCALE },
    )
  }

  function beginsWithVisibleTouchTurn(
    command: BaseRuntimeLeafCommand,
    context: Readonly<ScriptRuntimeContext>,
    signal: AbortSignal,
  ): boolean {
    if (
      context.timing !== 'interactive' ||
      signal !== scriptAbort?.signal ||
      touchLandingSceneSession !== currentMotionSceneSessionId() ||
      (command.kind !== 'setEntityFacing' && command.kind !== 'faceEntityToParty') ||
      !canPaintUncoveredWorld()
    )
      return false
    const target = resolveEntityPoseTarget(command.target, context.self)
    if (!target || target.scene !== activeScene.scene.id) return false
    const entity = activeScene.scene.entities.find(({ id }) => id === target.entity)
    if (
      !entity ||
      activeScene.entitySpriteDefs.get(entity.id)?.layout.kind !== 'directional' ||
      entityActions.frame(entity.id) !== undefined ||
      !sourceEntityIsInView(entity.id)
    )
      return false
    const current = entity.facing ?? 'down'
    if (command.kind === 'setEntityFacing') return command.facing !== current
    return (
      (entity.pos.col !== player.pos.col || entity.pos.row !== player.pos.row) &&
      interactionFacingToward(entity.pos, player.pos) !== current
    )
  }

  async function keepTouchLandingUntilTurn(
    signal: AbortSignal,
    afterPaint?: 'next-tick' | (() => Promise<void>),
  ): Promise<void> {
    const sceneSession = currentMotionSceneSessionId()
    const step = touchLandingStep
    const sameStep =
      step?.facing === facing &&
      step.pos.col === player.pos.col &&
      step.pos.row === player.pos.row &&
      step.pos.height === player.pos.height
    const hold = { sceneSession, signal, step: sameStep ? step : undefined }
    visibleTouchTurn = hold
    try {
      // An immediate turn with no authored lead owns a full presentation hold.
      await frames.waitForWorldPaint(signal, true)
      if (afterPaint) {
        // Let a due ambient pose reach the screen before this trigger claims its owner.
        if (typeof afterPaint === 'function') await afterPaint()
        const tick = motion.worldTick
        await touchBeatGate.wait(signal, () => motion.worldTick > tick)
      } else await frames.wait(STEP_MS, signal)
      signal.throwIfAborted()
      if (sceneSession !== currentMotionSceneSessionId() || signal !== scriptAbort?.signal)
        throw asyncIntentAbortError('触踏转向所属场景已替换')
    } finally {
      if (visibleTouchTurn === hold) visibleTouchTurn = undefined
    }
  }

  const foregroundPoseScreen = () => ({
    battle: Boolean(presentedBattleFrame),
    dialogVisible: dialogBox.visible,
    heldDialog: preserveClosedDialogFrame,
    uncovered: canPaintUncoveredWorld(),
  })

  // Whole world waits and scripted walks animate distant monsters. Keep
  // this permission separate from pursuit, contact and input authority.
  let fieldWait: { signal: AbortSignal; beats: number } | undefined
  const executeProjectScriptEffect = async (
    command: BaseRuntimeLeafCommand,
    context: Readonly<ScriptRuntimeContext>,
    signal: AbortSignal,
    commitControl?: ScriptEffectCommitControl,
  ): Promise<void> => {
    if (command.kind === 'wait' && command.alignWorldCadence) {
      assertRunnerActive(signal, '对齐世界拍所属 runner 已取消')
      if (context.timing !== 'interactive') throw new Error('只有前景脚本可对齐世界拍')
      // Align the scene's movement accumulator once to this authored wait. The gameplay
      // clock and automatic wait deadlines keep their existing origins.
      motion.resetCadence()
    }
    if (context.timing === 'interactive' && signal === scriptAbort?.signal) {
      if (
        command.kind === 'takeEntity' &&
        command.target.scene === activeScene.scene.id &&
        command.target.entity === runnerTriggerOwnerId &&
        autoActivations.has(command.target.entity) &&
        hasResidentContact(command.target.entity) &&
        touchLandingSceneSession === currentMotionSceneSessionId() &&
        canPaintUncoveredWorld()
      ) {
        await keepTouchLandingUntilTurn(signal, () =>
          executeScriptHostEffect(scriptHost, command, context, signal, {
            currentSceneId: () => activeScene.scene.id,
            ...(commitControl ? { commitControl } : {}),
          }),
        )
        automaticContactPose = signal
        return
      }
      // The same pose's first authored beat ends on the next field tick, regardless of
      // the display frame that painted this contact. No later command inherits the hold.
      if (
        signal === automaticContactPose &&
        command.kind === 'wait' &&
        command.ms === STEP_MS &&
        !command.alignWorldCadence
      ) {
        const tick = motion.worldTick
        await touchBeatGate.wait(signal, () => motion.worldTick > tick)
        return
      }
      if (touchLandingStep?.firstEffect) {
        touchLandingStep.firstEffect = false
        // A touch actor can explicitly reserve the landing beat before its first action.
        // It starts on the committed field step, not a new timer on the late render frame.
        if (
          command.kind === 'wait' &&
          command.ms === STEP_MS &&
          !command.alignWorldCadence &&
          context.self?.scene === activeScene.scene.id &&
          activeScene.entitySpriteDefs.get(context.self.entity)?.layout.kind === 'directional' &&
          touchLandingSceneSession === currentMotionSceneSessionId() &&
          canPaintUncoveredWorld()
        ) {
          // Keep the committed foot visible until the authored turn, just as
          // for an immediate turn. The hold does not consume another step.
          await keepTouchLandingUntilTurn(signal, 'next-tick')
          return
        }
      }
      const hold = poseCadence.observeForeground(
        command,
        frames.now,
        activeScene.scene.id,
        foregroundPoseScreen(),
      )
      if (hold) {
        await scriptHost.wait(hold.ms, signal)
        hold.settled(frames.now)
        return
      }
    }
    const auto = context.timing === 'auto' ? autoActivationBySignal.get(signal) : undefined
    const stepBeat = auto?.stepBeat
    if (stepBeat) delete auto?.stepBeat
    // Carry a late render through synchronous pose commands only. A movement,
    // another owner, or a different gameplay frame starts its own interval.
    if (
      auto?.poseBeat &&
      (auto.poseBeat.now !== frames.now ||
        (command.kind !== 'wait' &&
          command.kind !== 'setEntityFrame' &&
          command.kind !== 'animEntity' &&
          command.kind !== 'setEntityFacing' &&
          command.kind !== 'setEntityTriggerActivation'))
    )
      delete auto.poseBeat
    if (command.kind === 'wait' && context.timing === 'auto') {
      try {
        // A single beat immediately after a step starts at the committed world
        // tick. Scheduling another full interval from a late paint skips a tick.
        const wholeBeats = command.ms >= STEP_MS && command.ms % STEP_MS === 0
        const carry = wholeBeats ? auto?.poseBeat?.elapsedMs : undefined
        if (auto) delete auto.poseBeat
        // While an actor directs the party toward it, both motions share
        // the field beat. Its last automatic step must commit before the
        // party arrival continuation can take control of the actor.
        const pairedMove = motion.partyMove && auto?.entityId === runnerTriggerOwnerId
        const elapsedMs =
          command.ms !== STEP_MS
            ? 0
            : context.pollWorldPosition || pairedMove
              ? motion.elapsedWorldBeatMs
              : stepBeat?.now === frames.now
                ? stepBeat.elapsedMs
                : 0
        await waitAutomaticDelay(command.ms, 'command', signal, elapsedMs, elapsedMs ? 0 : carry)
        const overrun = automaticWaits.get(signal)?.timer.overrunMs
        if (auto && wholeBeats && overrun && overrun < STEP_MS)
          auto.poseBeat = { now: frames.now, elapsedMs: overrun }
        await context.autoCommandCheckpoint?.beginMutation()
      } finally {
        automaticWaits.delete(signal)
      }
      return
    }
    if (
      context.timing !== 'auto' &&
      (command.kind === 'setEntityFacing' || command.kind === 'setEntityFrame')
    ) {
      const target = resolveEntityPoseTarget(command.target, context.self)
      if (target && target.scene !== activeScene.scene.id) {
        signal.throwIfAborted()
        // SceneResources.references() has cached every canonical scene before scripts can run.
        const entity = sceneResources
          .peek(target.scene)
          ?.entities.find(({ id }) => id === target.entity)
        if (!entity) throw new Error(`姿态目标不存在: ${target.scene}/${target.entity}`)
        // A saved pose must have a position. Preserve one already authored or captured.
        canonicalScript.entityPos ??= {}
        const positions = canonicalScript.entityPos
        if (!readOwnEntry(readOwnEntry(positions, target.scene), target.entity))
          writeSceneEntityValue(positions, target, entity.pos)
        const saved: SceneRuntimeState = savedSceneRuntime(target.scene) ?? {
          entities: {},
          actions: [],
          automatic: {},
          chaseClaims: [],
        }
        const pose: SceneRuntimeState['entities'][string] = readOwnEntry(
          saved.entities,
          target.entity,
        ) ?? { motion: {} }
        if (command.kind === 'setEntityFacing') {
          pose.facing = command.facing
        } else {
          pose.fixedFrame = command.frame
          pose.motion.explicitAnimation = command.frame
          delete pose.motion.gait
        }
        writeOwnEntry(saved.entities, target.entity, pose)
        writeOwnEntry(sceneRuntimeStates, target.scene, saved)
        return
      }
    }
    if (beginsWithVisibleTouchTurn(command, context, signal))
      await keepTouchLandingUntilTurn(signal)
    if (
      command.kind === 'setPartyFacing' &&
      !command.member &&
      context.timing === 'interactive' &&
      signal === scriptAbort?.signal &&
      touchLandingStep &&
      touchLandingSceneSession === currentMotionSceneSessionId() &&
      walking &&
      canPaintUncoveredWorld()
    ) {
      // An explicit pose can overwrite the last field step even when the facing stays equal.
      await frames.waitForWorldPaint(signal, true)
    }
    const firstNativeTouchNudge = command.kind === 'nudgeParty' && nativeTouchBodyAtStart(signal)
    const nudgeAfterLanding =
      command.kind === 'nudgeParty' &&
      (touchLandingSceneSession !== undefined ||
        // One authored timeline instant shares its first paint across tracks.
        // Waiting here alone would show the carrier a frame ahead of the rider.
        (scriptedPartyLandingNeedsPaint && !context.timelinePartyStep) ||
        (firstNativeTouchNudge && !firstNativeTouchNudge.presented && canPaintUncoveredWorld()))
    // Present the completed walk before the script starts its distinct movement.
    if (nudgeAfterLanding) await frames.waitForWorldPaint(signal)
    const automaticPoseAddress =
      context.timing === 'auto' &&
      (command.kind === 'setEntityFacing' ||
        command.kind === 'setEntityFrame' ||
        command.kind === 'faceEntityToParty' ||
        command.kind === 'animEntity' ||
        command.kind === 'playEntityAction' ||
        command.kind === 'stopEntityAction')
        ? resolveEntityPoseTarget(command.target, context.self)
        : undefined
    const automaticPoseTarget =
      automaticPoseAddress?.scene === activeScene.scene.id ? automaticPoseAddress.entity : undefined
    if (automaticPoseTarget) {
      const activation = autoActivationBySignal.get(signal)
      if (!activation) throw asyncIntentAbortError('automatic pose has no live activation')
      const sceneSessionId = activation.sceneSessionId
      const eligible = (): boolean => {
        signal.throwIfAborted()
        if (
          currentMotionSceneSessionId() !== sceneSessionId ||
          autoActivations.get(activation.entityId) !== activation
        )
          throw asyncIntentAbortError('automatic pose activation or scene session changed')
        const target = activeScene.scene.entities.find(
          (entity) => entity.id === automaticPoseTarget,
        )
        const owner = activeScene.scene.entities.find((entity) => entity.id === activation.entityId)
        if (!target || !owner || entityMotionPermanentlyRemoved(automaticPoseTarget))
          throw asyncIntentAbortError('automatic pose target or owner left scene')
        return (
          !scriptConfirmModal.active &&
          !touchOwnsAutoSafePoint() &&
          !yieldingToTrigger.has(activation) &&
          entityLifecycleGates(target, { hasAuto: true }).autoAllowed &&
          entityLifecycleGates(owner, { hasAuto: true }).autoAllowed &&
          authority.get(activation.entityId)?.kind !== 'script' &&
          authority.get(automaticPoseTarget)?.kind !== 'script'
        )
      }
      const action =
        command.kind === 'playEntityAction'
          ? {
              target: command.target.entity,
              binding: {
                sprite: command.sprite,
                action: command.action,
                loop: command.loop,
                ...(command.startAtMs !== undefined ? { startAtMs: command.startAtMs } : {}),
              },
              awaited: command.wait ?? !command.loop,
            }
          : undefined
      if (action) automaticActions.set(signal, action)
      try {
        await executeAutomaticTargetCommand(
          {
            signal,
            checkpoint: context.autoCommandCheckpoint,
            eligible,
            wait: (isEligible) => autoWakeGate.wait(signal, isEligible),
          },
          () =>
            executeScriptHostEffect(autoHost, command, context, signal, {
              currentSceneId: () => activeScene.scene.id,
            }),
          // A background play only installs a track: installation and advancing its leaf are
          // one mutation. Only an awaited action has a resumable in-flight checkpoint.
          action?.awaited === true,
        )
        if (action) entityActions.acknowledgeCompleted(action.target, action.binding, signal)
      } finally {
        automaticActions.delete(signal)
      }
      return
    }
    if (command.kind === 'moveEntity' && command.target.scene === activeScene.scene.id) {
      const source: EntityMoveSource = context.timing === 'auto' ? 'auto' : 'script'
      const continuationSceneToken = currentMotionSceneSessionId()
      if (source === 'script') takeByScript(command.target.entity)
      const commandEpoch = await scheduleEntityMove(
        source,
        command.target.entity,
        command.to,
        command.speed,
        signal,
        commitControl?.kind === 'moveEntity' ? commitControl : undefined,
      )
      if (source === 'auto') {
        try {
          await waitForAutoMotionContinuation(command.target.entity, continuationSceneToken, signal)
        } finally {
          motionRuntime.forgetCommittedAutoContinuation(command.target.entity, commandEpoch)
        }
      }
      return
    }
    if (
      command.kind === 'stepEntity' &&
      context.timing === 'auto' &&
      command.target.scene === activeScene.scene.id
    ) {
      // droppedByAuthority completes immediately. An attempted step first crosses the shared
      // target-scoped continuation gate, so same-tick touch/lifecycle ownership is visible before
      // the next command can run.
      const step = await runAutoStepThroughContinuation(
        command.target.entity,
        command.dir,
        signal,
        context.autoMotionCheckpoint,
      )
      if (auto && step.outcome === 'attempted' && command.target.entity === auto.entityId) {
        const elapsedMs = motion.autoStepCarry(auto.entityId, step.commandEpoch)
        if (elapsedMs > 0) auto.stepBeat = { now: frames.now, elapsedMs }
      }
      return
    }
    if (
      command.kind === 'chasePlayer' &&
      context.timing === 'auto' &&
      context.self?.scene === activeScene.scene.id
    ) {
      try {
        await runChaseStep(
          'auto',
          context.self.entity,
          command.range ?? 8,
          command.speed ?? 4,
          command.floating ?? false,
          signal,
          command.worldStep,
          context.autoMotionCheckpoint,
        )
        await context.autoCommandCheckpoint?.beginMutation()
      } finally {
        automaticWaits.delete(signal)
      }
      return
    }
    if (command.kind === 'cameraPan' && context.timelineCameraStep) {
      // Other cues on this beat must commit before the renderer presents the step.
      await cameraSession.pan(command.dx, command.dy, 1, signal, true)
      return
    }
    // The field sees the departure cell. The initial boarding cue already
    // shares the preceding step, and simultaneous offsets share a single beat.
    if (
      context.timelinePartyStep === 'beat' &&
      command.kind === 'nudgeParty' &&
      signal === scriptAbort?.signal &&
      !signal.aborted
    )
      advanceStationaryHostileFrames('timeline')
    const before = player.pos
    await executeScriptHostEffect(
      context.timing === 'auto' ? autoHost : scriptHost,
      command,
      context,
      signal,
      { currentSceneId: () => activeScene.scene.id, ...(commitControl ? { commitControl } : {}) },
    )
    if (
      (command.kind === 'moveParty' || command.kind === 'nudgeParty') &&
      context.timing === 'interactive' &&
      signal === scriptAbort?.signal &&
      gridDist(before, player.pos) > 0
    )
      lastScriptedFoot = { signal, pos: player.pos }
    if (
      (nudgeAfterLanding || firstNativeTouchNudge) &&
      command.kind === 'nudgeParty' &&
      context.timing !== 'auto' &&
      (command.dx !== 0 || command.dy !== 0)
    ) {
      // The contact itself is already painted. Show the separate movement before its wait.
      await frames.waitForWorldPaint(signal)
    }
  }

  // Always compile the current, complete project. The E2E source proof may
  // authenticate a previous input, but never selects what code gets executed.
  const canonicalScenes = await loadAllScenes(canonicalProject)
  const runtimeDigest = await projectProgramDigest(canonicalProject, canonicalScenes)
  {
    const lifecycleReferences = await getLifecycleReferences()
    scriptRuntime = new ScriptProjectRuntime(canonicalProject, world, runtimeDigest, {
      lifecycleReferences,
      prefetchSceneVisuals: (id, signal) =>
        scenePreparation.prefetchVisuals(id, canonicalScript, signal),
      beforeEntityStateChange: (command, context, signal) => {
        if (
          touchLandingSceneSession !== currentMotionSceneSessionId() ||
          context.timing !== 'interactive' ||
          signal !== scriptAbort?.signal ||
          command.state > 0 ||
          !canPaintUncoveredWorld()
        )
          return
        const targets = command.kind === 'setEntityState' ? [command.target] : command.targets
        if (
          targets.some(
            (target) =>
              target.scene === activeScene.scene.id && sourceEntityIsInView(target.entity),
          )
        )
          return frames.waitForWorldPaint(signal, true)
      },
      executeEffect: (command, context, signal, commitControl) => {
        if (isLifecycleRuntimeCommand(command)) return
        const pending = executeProjectScriptEffect(command, context, signal, commitControl)
        if (
          command.kind !== 'wait' ||
          // A single presentation beat immediately following a clear or pan
          // holds the redraw. It does not grant the field an update.
          (context.afterRedraw && command.ms === STEP_MS) ||
          command.ms < STEP_MS ||
          command.ms % STEP_MS !== 0 ||
          context.timing !== 'interactive' ||
          signal !== scriptAbort?.signal
        )
          return pending
        const held = { signal, beats: command.ms / STEP_MS }
        fieldWait = held
        return pending
          .then(() => {
            // A late pose shortens its successor. Its authored final beat
            // can expire between two world ticks. Settle it before the next
            // command, never on cancellation or by stepping the field again.
            if (fieldWait === held && held.beats === 1) advanceStationaryHostileFrames('deadline')
          })
          .finally(() => {
            if (fieldWait === held) fieldWait = undefined
          })
      },
      worldChanged: (command, context, commit, signal) =>
        refreshRuntimeProjection(command, commit, signal, context.afterPartyWalk),
      flowCompleted: (owner) => {
        const sceneId = owner.kind === 'entity-behavior' ? owner.target.scene : owner.scene
        if (sceneId !== activeScene.scene.id) return
        if (owner.kind === 'entity-behavior' && owner.channel === 'trigger')
          bumpEntityTriggerRevision(owner.target.entity)
        // Completion changes executability, not page identity or animation state.
        refreshCurrentScriptBindings()
      },
      scene: getCanonicalScene,
      currentSceneId: () => activeScene.scene.id,
      currentSceneSessionId: currentMotionSceneSessionId,
      gate: waitForScriptGameplay,
      gateOpen: scriptExecutionGateOpen,
      // Completed bodies may have hidden their own auto owner. Cursor settlement is not another
      // gameplay mutation: skip lifecycle gates, but a taken owner cannot traverse/settle its
      // command stream (including branch selection) until explicitly released.
      entityPosRelativeToParty: (target, dcol, drow) => {
        if (target.scene !== activeScene.scene.id)
          throw new Error(`setEntityPosRelParty 只能操作当前场景: ${target.scene}/${target.entity}`)
        const entity = activeScene.scene.entities.find(
          (candidate) => candidate.id === target.entity,
        )
        return {
          col: player.pos.col + dcol,
          row: player.pos.row + drow,
          height: entity?.pos.height ?? 0,
        }
      },
      query: {
        hasItem: host.query.hasItem,
        ownsItem: host.query.ownsItem,
        itemEquipped: host.query.itemEquipped,
        allFullHp: host.query.allFullHp,
        money: host.query.money,
        inParty: host.query.inParty,
        entityInScene: (target) =>
          target.scene === activeScene.scene.id && host.query.entityInScene(target.entity),
        entitiesNear: (from, to, range) =>
          from.scene === activeScene.scene.id &&
          to.scene === activeScene.scene.id &&
          host.query.entitiesNear(from.entity, to.entity, range),
        facingEntity: (target, range) => {
          if (target.scene !== activeScene.scene.id) return false
          return host.query.facingEntity(target.entity, range)
        },
      },
      gameplayNow: () => frames.now,
      confirm: async (signal, reportInteraction) => {
        const answer = await host.confirm(signal)
        signal.throwIfAborted()
        reportInteraction?.()
        return answer
      },
      startBattle: async (request, signal, source) => {
        // An immediate touch battle has no foreground turn of its own.
        // Submit the landing, then let the defender face the party before the
        // entry captures the canvas. A later scripted battle owns its own poses.
        if (
          source === 'script' &&
          signal === scriptAbort?.signal &&
          touchLandingSceneSession === currentMotionSceneSessionId() &&
          runnerTriggerOwnerId &&
          activeScene.entitySpriteDefs.get(runnerTriggerOwnerId)?.layout.kind === 'directional' &&
          sourceEntityIsInView(runnerTriggerOwnerId) &&
          canPaintUncoveredWorld()
        ) {
          const owner = runnerTriggerOwnerId
          await keepTouchLandingUntilTurn(signal, async () => takeByScript(owner))
          host.faceEntityToParty(owner)
          host.setEntityFrame(owner, 0)
          await frames.waitForWorldPaint(signal)
        }
        // The entry captures the canvas. A closed dialogue can still be painted there.
        if (
          source === 'script' &&
          (touchLandingSceneSession !== undefined || (presentedWorldDialogue && !dialogBox.visible))
        )
          await frames.waitForWorldPaint(signal)
        return battleHost.start(
          request.enemyTeamId,
          {
            ...(source === 'script' ? { scripted: true } : {}),
            auto: request.auto,
            boss: request.boss,
            fieldId: request.fieldId,
            ...(request.music !== undefined ? { music: request.music } : {}),
            ...(request.choreography ? { choreography: [...request.choreography] } : {}),
          },
          signal,
        )
      },
      teleportOut: (signal, presentation) => host.teleportOut(signal, presentation),
      revealSceneEntry: (reveal, signal) => hostSceneEntryReveal(reveal, signal),
      wait: (ms, signal) => host.wait(ms, signal),
      waitWorldTick: (signal) => host.wait(STEP_MS, signal),
      yieldMacroTask: (signal) =>
        new Promise<void>((resolve, reject) => {
          const abort = (): void => {
            clearTimeout(timer)
            reject(asyncIntentAbortError('script macro task 已取消'))
          }
          const timer = setTimeout(() => {
            signal.removeEventListener('abort', abort)
            resolve()
          }, 0)
          signal.addEventListener('abort', abort, { once: true })
          if (signal.aborted) abort()
        }),
    })
  }

  /** E7:mount 派生 —— 挂载者位置 = 父实体位置 + 偏移(每 tick,最后跑 = 最高权威)。 */
  function deriveMounts(): void {
    const invalidParents = new Set<string>()
    for (const owner of authority.values()) {
      if (owner.kind !== 'mount') continue
      const parent = activeScene.scene.entities.find((entity) => entity.id === owner.parent)
      if (!parent || !entityLifecycleGates(parent).visible) invalidParents.add(owner.parent)
    }
    for (const parentId of invalidParents) detachMountChildrenOf(parentId)
    for (const [id, a] of authority) {
      if (a.kind !== 'mount') continue
      const parent = activeScene.scene.entities.find((e) => e.id === a.parent)
      if (!parent) continue
      const pos = {
        col: parent.pos.col + a.dx,
        row: parent.pos.row + a.dy,
        height: parent.pos.height,
      }
      if (id === 'party') {
        player.pos = pos
        walking = false // 骑乘不迈步(原版 wFrame 冻结)
      } else {
        const e = activeScene.scene.entities.find((x) => x.id === id)
        if (e) e.pos = pos
      }
    }
  }

  /**
   * E7:下筏(全员卸载 + trail 聚拢重播)。骑乘是 op-scoped 瞬时态:显式 unmountParty、
   * 走位(moveParty)、脚本收尾/强停 都会来这 —— 不存在跨点持久挂载。
   * trail 塌成队长当前格 = 下筏全员叠在队长,走开自然拉出队形(原版 0xA1 聚拢态同感)。
   */
  function dismountParty(): void {
    const a = authority.get('party')
    const parents = new Set<string>()
    if (a?.kind === 'mount') parents.add(a.parent)
    for (const owner of followerAuth.values()) parents.add(owner.parent)
    if (!parents.size) return
    for (const parent of parents) detachMountChildrenOf(parent)
    trail = [{ pos: { ...player.pos }, dir: facing }]
  }

  /** A hidden/removed carrier cannot retain riders or contribute a compound collision body. */
  function detachMountChildrenOf(parentId: string): void {
    let partyDetached = false
    const partyAuthority = authority.get('party')
    if (partyAuthority?.kind === 'mount' && partyAuthority.parent === parentId) {
      releaseAuthority('party')
      partyDetached = true
    }
    for (const [id, owner] of authority) {
      if (owner.kind !== 'mount' || owner.parent !== parentId) continue
      releaseAuthority(id)
    }
    for (const [member, owner] of followerAuth)
      if (owner.parent === parentId) followerAuth.delete(member)
    if (partyDetached) {
      trail = [{ pos: { ...player.pos }, dir: facing }]
      deriveFollowers()
    }
  }

  function turnFollower(member: number, direction: Facing, gesture = 0): void {
    const follower = world.party[member]
    if (!follower) return
    // A scripted displacement and turn can share one draw. Keep the leader's
    // step and the last painted formation relative to the new anchor.
    if (walking) {
      const leader = world.party[0]
      if (leader) {
        const { layout } = partySpriteDef(leader)
        const step = walkFrameIndex(layout, facing, stepFrame) - idleFrameIndex(layout, facing)
        worldPresentation.setPartyGesture(step)
      }
      walking = false
    }
    worldPresentation.setFollowerPose(follower.id, direction, gesture)
    // The last standing turn lasts until the next step, including across a save.
    // Gestures and mounted offsets only belong to the active performance.
    const pose = followerPos[member]
    if (!pose || gesture !== 0 || followerAuth.has(member)) return
    const offset = followerFrozen[member]
    followerFrozen[member] = {
      dcol: offset?.dcol ?? pose.pos.col - player.pos.col,
      drow: offset?.drow ?? pose.pos.row - player.pos.row,
      dir: direction,
    }
  }

  function deriveFollowers(): void {
    for (let member = 1; member < world.party.length; member++) {
      const mount = followerAuth.get(member)
      if (mount) {
        const carrier = activeScene.scene.entities.find((entity) => entity.id === mount.parent)
        const base = carrier?.pos ?? player.pos
        followerPos[member] = {
          pos: { col: base.col + mount.dx, row: base.row + mount.dy, height: base.height },
          facing: followerPos[member]?.facing ?? facing,
        }
        continue
      }
      const step = computeFollowerPos(
        { party: player.pos, trail, walking, frozenOffset: followerFrozen },
        member,
        (col, row) => {
          const proposed = { col, row, height: 0 }
          return inFormationRange(proposed, activeScene.map) && !isBlocked(proposed)
        },
      )
      // Entry and dismount initially leave only the leader's tile in the trail.
      followerPos[member] = step
        ? { pos: step.pos, facing: step.dir }
        : { pos: { ...player.pos }, facing }
    }
  }

  interface EntityMotionCommitMeta {
    entity: EntityDef
    source: MotionSource
    epoch: number
    authorityEpoch: number
    slot?: EntityMotionSlot
    arrived?: boolean
    hostile?: boolean
  }

  /** A rider adds offsets to its carrier instead of blocking the carrier as a separate actor. */
  function snapshotEntityBodies(
    commitMeta: ReadonlyMap<string, EntityMotionCommitMeta>,
  ): MotionSnapshotActor[] {
    const mountedChildren = new Set<string>()
    const extraFootprints = new Map<string, Array<{ dcol: number; drow: number }>>()
    const appendMountedFootprint = (parent: string, pos: GridPos): void => {
      const parentEntity = activeScene.scene.entities.find((candidate) => candidate.id === parent)
      if (!parentEntity) return
      const offsets = extraFootprints.get(parent) ?? []
      const next = { dcol: pos.col - parentEntity.pos.col, drow: pos.row - parentEntity.pos.row }
      if (!offsets.some((offset) => offset.dcol === next.dcol && offset.drow === next.drow))
        offsets.push(next)
      extraFootprints.set(parent, offsets)
    }
    for (const [child, owner] of authority) {
      if (owner.kind !== 'mount') continue
      if (child === 'party') {
        appendMountedFootprint(owner.parent, player.pos)
        for (const follower of followerPos)
          if (follower) appendMountedFootprint(owner.parent, follower.pos)
      } else {
        mountedChildren.add(child)
        const entity = activeScene.scene.entities.find((candidate) => candidate.id === child)
        // A mounted decoration keeps following its parent, but it joins the external compound body
        // only when the same lifecycle projection says that rider is actually collidable.
        if (entity && entityLifecycleGates(entity).collidable)
          appendMountedFootprint(owner.parent, entity.pos)
      }
    }
    return activeScene.scene.entities.map((entity) => {
      const actor = { kind: 'entity' as const, id: entity.id }
      const gates = entityLifecycleGates(entity)
      const carrierOffsets = extraFootprints.get(entity.id) ?? []
      const hasBody =
        !mountedChildren.has(entity.id) && (gates.collidable || carrierOffsets.length > 0)
      const meta = commitMeta.get(motionActorKey(actor))
      return {
        actor,
        pos: { ...entity.pos },
        facing: entity.facing ?? 'down',
        footprints: [{ dcol: 0, drow: 0 }, ...carrierOffsets],
        hasBody,
        yieldable:
          hasBody && meta?.source === 'auto' && !entity.hostile && !authority.has(entity.id),
      }
    })
  }

  function hasUnpaintedWalk(signal: AbortSignal): boolean {
    return (
      scriptedPartyLandingNeedsPaint &&
      lastScriptedFoot?.signal === signal &&
      lastScriptedFoot.pos === player.pos
    )
  }

  function advancePartyStep(mv: PartyMoveSlot, continuing: boolean): void {
    const from = { ...player.pos }
    const departingFacing = facing
    const result = partyWalkTick(from, mv.to, mv.speed)
    player.pos = result.pos
    facing = result.facing
    const moved = from.col !== result.pos.col || from.row !== result.pos.row
    if (moved) {
      stepFrame = (stepFrame + 1) % 4
      authoredPartyFacing = null
      clearArrivalPose()
      worldPresentation.clearPartyPoses()
      pushTrail(trail, player.pos, result.facing, departingFacing)
      // The final step still lays out every follower before the idle frame is drawn.
      walking = true
      deriveFollowers()
    }
    if (result.done) {
      const settled = settleWalkAnimation({ walking, stepFrame })
      walking = settled.walking
      stepFrame = settled.stepFrame
      scriptedPartyLandingNeedsPaint = moved
      if (continuing) motion.completePartyMove(mv)
      else motionContinuations.push(() => motion.completePartyMove(mv))
    }
    updateCamera()
  }

  /** D15-1:同一 100ms snapshot 统一规划 entity / hostile / player，再原子提交。 */
  function advanceMoves(dt: number, pressed: ReadonlySet<string>): void {
    if (sourceExitFadeOwner !== undefined) {
      // Keep the frame's frozen cadence observable without advancing old-scene motion.
      motion.advanceCadence(dt, true)
      return
    }
    cameraSession.advance(dt)
    // A passive-yield landing may have occurred while another script occupied the single runner.
    // Try delivery before accepting any new party movement; suspended targets keep the claim until
    // their lifecycle gate reopens.
    drainPendingTouchTrigger()
    const playerInputBlockedByEdge =
      pressed.has('Escape') ||
      pressed.has(' ') ||
      pressed.has('Enter') ||
      pressed.has('F5') ||
      pressed.has('F9') ||
      pressed.has('[') ||
      pressed.has(']')
    const partyControlsOpen =
      !battleOwnsScene() &&
      !menus.active &&
      !dialogBox.active &&
      !runner &&
      !shop &&
      !rewardGainQueue.active &&
      !scriptConfirmModal.active &&
      !presentation.busy() &&
      !pendingTouchTrigger.pending
    const heldDirection = partyControlsOpen ? heldDir() : null
    const inputDirection = playerInputBlockedByEdge ? null : heldDirection
    // Key release between world beats cannot change a committed field step. A modal or
    // the end of a scripted move can still return the party to standing immediately.
    if (
      !runner &&
      !hostileBusy &&
      !motion.partyMove &&
      !inputDirection &&
      !scriptedPartyLandingNeedsPaint &&
      ((!playerInputStride && !releasedTouch) || !partyControlsOpen || playerInputBlockedByEdge)
    )
      walking = false

    // menu / battle freeze locomotion before cadence is accrued. Frozen wall time must not age
    // fairness rings, side-stick eligibility or slow-move parity.
    const locomotionFrozen =
      menus.active || battleOwnsScene() || !!victoryFrame || scriptConfirmModal.active
    // ── 世界拍(STEP_MS=100ms):至多 1 拍/rAF,真积压丢弃(DM31 永不补帧)。──
    if (!motion.advanceCadence(dt, locomotionFrozen)) return
    if (
      [...autoActivations.values()].some(
        ({ firstWorldTick }) => firstWorldTick === motion.worldTick,
      )
    )
      motionContinuations.push(() => autoWakeGate.notify())
    if (nativeTouchLaunch) {
      const launch = nativeTouchLaunch
      if (motion.worldTick >= launch.tick && (!launch.needsVisiblePaint || launch.presented))
        motionContinuations.push(launch.resume)
      // The contact scan and its first command run before the next automatic scene step.
      return
    }
    if (releasedTouch && partyControlsOpen) {
      if (releasedTouch.hadInputStep) {
        const { target, replacement, faceParty } = releasedTouch
        releasedTouch = undefined
        if (findTrigger('touch') === target && (!replacement || replacement())) {
          if (
            faceParty &&
            activeScene.entitySpriteDefs.get(target.id)?.layout.kind === 'directional'
          )
            host.faceEntityToParty(target.id)
          if (fireTrigger(target, 'scripted')) return
        }
      } else releasedTouch.hadInputStep = true
    }
    // A near hostile takes the next world step before a held direction can turn the party.
    if (
      inputDirection &&
      inputDirection !== facing &&
      (!hostileMotionGateOpen() || !hostileAtContact('pre-step'))
    )
      facing = inputDirection
    if (
      partyControlsOpen &&
      !motion.partyMove &&
      !authority.has('party') &&
      !heldDirection &&
      !scriptedPartyLandingNeedsPaint
    ) {
      const settled = settleWalkAnimation({ walking, stepFrame })
      walking = settled.walking
      stepFrame = settled.stepFrame
    }

    // Dialogue deliberately does not freeze unrelated auto entities. Scripted presentation
    // continues through its own runner outside the global menu/battle gates above.
    deriveMounts()
    if (authority.get('party')?.kind === 'mount') deriveFollowers()
    // Authored party locomotion owns the whole snapshot even when its final step completes now.
    // Otherwise clearing partyMove mid-tick could admit a second player/passive-yield write.
    const partyBypassOwnedTick = motion.partyMove !== null

    const slowRestEntityIds = new Set<string>()
    const settleEntityGaitsForTick = (): void => {
      for (const id of motion.gaitIds()) {
        if (motion.lastMovedWorldTick(id) === motion.worldTick) continue
        const owner = motion.gaitOwner(id)
        // A chase keeps its last pose across a scene transfer, battle or temporary suspension.
        if (owner?.source === 'hostile') continue
        const slot = [scriptMotionSlots.get(id), autoMotionSlots.get(id)].find(
          (candidate) => candidate?.commandEpoch === owner?.epoch,
        )
        // Slow scheduled-rest is still the same active gait owner; it neither advances nor clears.
        if (slot?.kind === 'move' && slowRestEntityIds.has(id)) continue
        // Foreground one-step choreography owns its current phase through authored waits, just
        // as automatic one-step choreography below does. Release/terminal/pose writers clear it.
        if (owner?.source === 'script' && authority.get(id)?.kind === 'script') continue
        // Auto stepEntity is a sequence of one-shot steps separated by authored waits. Keep the
        // last gait through that wait so the next step advances the same walk cycle; otherwise
        // every step is rendered as [walk, idle] and the third walk frame is never visible.
        // Both reveal paths defer automatic activation. A resumed walk already owns
        // the saved gait before its move slot is recreated, including during onEnter.
        if (owner?.source === 'auto' && (autoRunnersGatePending || autoRunnersPendingForEntry))
          continue
        if (
          owner?.source === 'auto' &&
          (slot || autoActivations.has(motion.gaitActivationOwner(id) ?? id))
        )
          continue
        clearEntityGait(id)
      }
    }

    // Pre-step contact claims the snapshot before either actor moves. Stable id order resolves
    // competing contacts in the same world step.
    if (hostileMotionGateOpen()) {
      const contact = hostileAtContact('pre-step')
      if (contact) {
        settleEntityGaitsForTick()
        beginHostileEncounter(contact)
        return
      }
    }

    // Authored party movement remains a bypass, but linearizes before the dynamic snapshot and now
    // records trail exactly once at the actual position write instead of once per render frame.
    // A walk starts on its releasing command. Only the following
    // strides resume the field clock. Adjacent walks share their corner.
    const scriptedWalk = walking && Boolean(motion.partyMove)
    if (motion.partyMove) advancePartyStep(motion.partyMove, false)

    // ! 设计裁决(2026-07-03 用户):NPC 走位**不与对话系统耦合**。原版"对话等按键期
    // GameUpdate 停 → NPC 冻结"(开场李大娘读对话时停步回头)是旧引擎阻塞怪癖,clean
    // 引擎不复刻;要演出停顿将来在内容层显式编排(wait/暂停指令),不在引擎层感知对话。
    const intents: MotionIntent[] = []
    const commitMeta = new Map<string, EntityMotionCommitMeta>()
    const noOpEndpointSettlements: Array<{
      entity: EntityDef
      slot: EntityMoveSlot
      authorityEpoch: number
    }> = []
    const deferredChaseSettlements: Array<{
      entity: EntityDef
      slot: EntityChaseSlot
    }> = []
    const movingEntityIds = new Set([
      ...scriptMotionSlots.keys(),
      ...autoMotionSlots.keys(),
      ...hostileReady,
    ])
    const awarenessMultiplier = world.hostileAwareness?.remainingMs
      ? world.hostileAwareness.rangeMultiplier
      : 1

    for (const id of [...movingEntityIds].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))) {
      const entity = activeScene.scene.entities.find((candidate) => candidate.id === id)
      if (!entity) {
        scriptMotionSlots.get(id)?.cancel(`实体 ${id} 已离场，script 走位未完成`)
        autoMotionSlots.get(id)?.cancel(`实体 ${id} 已离场，auto 走位未完成`)
        hostileReady.delete(id)
        hostileMotionEpoch.delete(id)
        continue
      }
      for (const slot of [scriptMotionSlots.get(id), autoMotionSlots.get(id)]) {
        if (!slot) continue
        const invalid = motionRuntime.slotInvalidReason(
          slot,
          currentMotionSceneSessionId(),
          (ownerId) => autoActivations.get(ownerId)?.epoch,
        )
        if (invalid === 'sceneSession') slot.cancel(`实体 ${id} 的 locomotion 所属场景会话已失效`)
        else if (invalid === 'activation')
          slot.cancel(`实体 ${id} 的 auto locomotion activation 已失效`)
      }

      const queuedAuto = autoMotionSlots.get(id)
      const autoTargetAllowed = entityLifecycleGates(entity, { hasAuto: true }).autoAllowed
      const autoOwnerAllowed = (() => {
        if (!queuedAuto?.activationOwnerId) return true
        const owner = activeScene.scene.entities.find(
          (candidate) => candidate.id === queuedAuto.activationOwnerId,
        )
        return (
          !!owner &&
          authority.get(owner.id)?.kind !== 'script' &&
          entityLifecycleGates(owner, { hasAuto: true }).autoAllowed
        )
      })()
      const autoMotionAllowed = autoTargetAllowed && autoOwnerAllowed
      // A one-shot queued before script take must never survive that take and fire later. This
      // precedence also applies while lifecycle is suspended: the activation remains paused at its
      // next safe point, but the stale step/chase acknowledgement is dropped immediately.
      if (queuedAuto && motionRuntime.shouldDropAutoOneShot(id, queuedAuto)) {
        if (queuedAuto.kind === 'step') queuedAuto.dropByAuthority()
        else queuedAuto.dropByAuthority?.()
      }
      const scriptSlot = scriptMotionSlots.get(id)
      const autoSlot = authority.has(id) ? undefined : autoMotionSlots.get(id)
      let slot = scriptSlot
      let useHostile = false

      // Producer priority: authored/script chase > engine hostile > auto.
      if (!slot && !authority.has(id) && hostileReady.has(id)) {
        const chase = entity.hostile?.chase
        const distance = gridDist(player.pos, entity.pos)
        const remainsEligible =
          !!chase &&
          entityLifecycleGates(entity, { hasHostile: true }).hostileAllowed &&
          distance > 1 &&
          distance < chase.range * awarenessMultiplier
        if (!remainsEligible) {
          hostileReady.delete(id)
          hostileMotionEpoch.delete(id)
        } else if (hostileMotionGateOpen()) useHostile = true
        // A transient presentation/dialogue gate pauses a ready hostile without consuming its
        // cadence or side-stick. Ordinary auto work remains eligible through its own producer.
      }
      if (!slot && !useHostile) slot = autoSlot

      if (slot?.source === 'auto') {
        if (!autoMotionAllowed) continue
      }
      // A committed one-shot remains registered until its deferred continuation wakes. It is
      // not another pending movement if a world tick arrives before that task is delivered.
      if (slot && slot.kind !== 'move' && slot.committed) continue
      if (slot?.kind === 'chase' && !entityLifecycleGates(entity).visible) {
        slot.resolve()
        clearMotionStick({ kind: 'entity', id })
        continue
      }

      let desired: GridPos
      let desiredFacing: Facing
      let source: MotionSource
      let collision: 'dynamic' | 'scriptedBypass'
      let floating = false
      let epoch: number
      let arrived = false
      if (useHostile) {
        const chase = entity.hostile?.chase
        if (!chase) throw new Error(`hostile ${entity.id} ready without chase definition`)
        desiredFacing = facingToward(entity.pos, player.pos)
        const delta = WALK_STEP[desiredFacing]
        // The original speed code advances 2s/1s pixels in one exploration step.
        const stride = Math.min(chase.speed / 8, 1)
        desired = {
          col: entity.pos.col + delta.dcol * stride,
          row: entity.pos.row + delta.drow * stride,
          height: entity.pos.height,
        }
        source = 'hostile'
        collision = runtimeMotionCollision('hostile')
        floating = chase.floating === true
        epoch = hostileMotionEpoch.get(id) ?? motion.nextCommandEpoch()
        hostileMotionEpoch.set(id, epoch)
      } else if (slot) {
        epoch = slot.commandEpoch
        if (slot.kind === 'move') {
          if (
            entity.pos.col === slot.to.col &&
            entity.pos.row === slot.to.row &&
            entity.pos.height === slot.to.height
          ) {
            // Already-at-endpoint still participates in the same linearization/settlement boundary
            // as a final moving step. In particular, a same-tick player touch must get a chance to
            // establish take/scene intent before the command continuation resumes.
            noOpEndpointSettlements.push({
              entity,
              slot,
              authorityEpoch: authorityEpoch.get(id) ?? 0,
            })
            continue
          }
          const cadence = slot.slowCadence
            ? consumeScheduledMoveRest(slot.speed, slot.slowRestPending)
            : { attempt: true, restPending: false }
          slot.slowRestPending = cadence.restPending
          if (!cadence.attempt) {
            slowRestEntityIds.add(id)
            continue
          }
          const advance = slot.source === 'auto' ? patrolTick : walkTick
          const result = advance(entity.pos, slot.to, slot.speed)
          desired = result.pos
          desiredFacing = slot.preserveFacing ? (entity.facing ?? 'down') : result.facing
          arrived = result.done
          source = slot.source === 'script' ? 'script' : 'auto'
          collision = runtimeMotionCollision(slot.kind)
        } else if (slot.kind === 'step') {
          desired = stepEntityPos(entity.pos, slot.dir)
          desiredFacing = slot.dir
          source = 'auto'
          collision = runtimeMotionCollision(slot.kind)
        } else {
          const distance = gridDist(player.pos, entity.pos)
          // A paused one-shot chase never commits a stale target. It re-evaluates the live party
          // position; becoming adjacent/out-of-range completes this attempt and lets the next leaf
          // retain the authored pre-close trigger semantics.
          const worldStep = slot.worldStride !== undefined
          if (distance <= chaseContactRange(entity, worldStep) || distance > slot.range) {
            slot.commitAttempt?.()
            // Do not wake the command synchronously. A same-tick touch may take/hide/replace this
            // actor; its script must establish that ownership before the chase reaches its next
            // safe point. The exact slot stays registered until queueContinuations.
            deferredChaseSettlements.push({ entity, slot })
            continue
          }
          desiredFacing = facingToward(entity.pos, player.pos)
          const delta = WALK_STEP[desiredFacing]
          const stride = slot.worldStride ?? 1
          desired = {
            ...entity.pos,
            col: entity.pos.col + delta.dcol * stride,
            row: entity.pos.row + delta.drow * stride,
          }
          source = slot.source === 'auto' ? 'auto' : 'script-chase'
          collision = runtimeMotionCollision(slot.kind)
          floating = slot.floating
        }
      } else continue

      const quantum =
        slot?.kind === 'move'
          ? SPEED_GRID[slot.speed]
          : Math.max(Math.abs(desired.col - entity.pos.col), Math.abs(desired.row - entity.pos.row))
      if (quantum <= 0) {
        if (slot?.kind !== 'move') slot?.resolve()
        if (useHostile) {
          hostileReady.delete(id)
          hostileMotionEpoch.delete(id)
        }
        continue
      }
      const actor = { kind: 'entity' as const, id }
      intents.push({
        actor,
        source,
        collision,
        from: { ...entity.pos },
        desired,
        desiredFacing,
        floating,
        epoch,
        quantum,
        allowSidestep:
          collision === 'dynamic' &&
          !floating &&
          !(slot?.kind === 'chase' && slot.worldStride !== undefined),
      })
      commitMeta.set(motionActorKey(actor), {
        entity,
        source,
        epoch,
        authorityEpoch: authorityEpoch.get(id) ?? 0,
        ...(slot ? { slot } : {}),
        ...(arrived ? { arrived: true } : {}),
        ...(useHostile ? { hostile: true } : {}),
      })
    }

    const canWriteParty = !authority.has('party') && !partyBypassOwnedTick
    if (inputDirection && canWriteParty) {
      const playerMotionEpoch = motion.setPlayerDirection(inputDirection)
      const delta = WALK_STEP[inputDirection]
      intents.push({
        actor: { kind: 'party' },
        source: 'player',
        collision: 'dynamic',
        from: { ...player.pos },
        desired: {
          ...player.pos,
          col: player.pos.col + delta.dcol,
          row: player.pos.row + delta.drow,
        },
        desiredFacing: inputDirection,
        floating: false,
        epoch: playerMotionEpoch,
        quantum: 1,
        allowSidestep: true,
      })
    } else motion.setPlayerDirection(null)

    const actors = snapshotEntityBodies(commitMeta)
    const partyOwner = authority.get('party')
    const partyMount = partyOwner?.kind === 'mount'
    actors.push({
      actor: { kind: 'party' },
      pos: { ...player.pos },
      facing,
      // Normal followers are derived visual formation and retain their authored overlap/terrain
      // fallback semantics. Only mount riders join the carrier compound above.
      footprints: [{ dcol: 0, drow: 0 }],
      hasBody: !partyMount,
      yieldable: false,
    })

    const partyAuthorityStamp = authorityEpoch.get('party') ?? 0
    const liveMotionMembers = new Set([
      motionActorKey({ kind: 'party' }),
      ...activeScene.scene.entities.map((entity) =>
        motionActorKey({ kind: 'entity' as const, id: entity.id }),
      ),
    ])
    // Keep the standing party fixed until the last dialogue slot has cleared.
    const canPartyYield = canWriteParty && !dialogBox.visible
    const { plan, previousSideSticks } = motion.plan({
      actors,
      intents,
      partyCanYield: canPartyYield && !pendingTouchTrigger.pending,
      terrainBlocked: (pos, departing) => isBlockedAt(activeScene.map, pos, departing),
      liveActors: liveMotionMembers,
    })
    motion.recordTrace(debugLayers.collision, activeScene.scene.id, intents, plan.outcomes)
    motion.commitSideSticks(previousSideSticks, plan.nextSideSticks, intents, (stick) => {
      if (stick.actor.kind === 'party') return false
      const id = stick.actor.id
      const entity = activeScene.scene.entities.find((candidate) => candidate.id === id)
      if (!entity || authority.has(id)) return false
      const slot = autoMotionSlots.get(id)
      if (
        slot?.kind === 'move' &&
        slot.commandEpoch === stick.epoch &&
        entityLifecycleGates(entity, { hasAuto: true }).autoAllowed
      )
        return true
      return (
        hostileMotionEpoch.get(id) === stick.epoch &&
        !!entity.hostile &&
        entityLifecycleGates(entity, { hasHostile: true }).hostileAllowed
      )
    })

    let playerOutcome: MotionOutcome | undefined
    const entityOutcomes: Array<{
      outcome: MotionOutcome
      meta: EntityMotionCommitMeta
      reachedEndpoint: boolean
    }> = []
    for (const outcome of plan.outcomes) {
      if (outcome.actor.kind === 'party') {
        playerOutcome = outcome
        continue
      }
      const key = motionActorKey(outcome.actor)
      const meta = commitMeta.get(key)
      if (!meta) continue
      // A synchronous planner cannot normally observe an ABA authority change, but the stamp is a
      // fail-closed commit boundary and protects future instrumented/custom terrain adapters.
      if (!motionRuntime.canCommit(meta.entity.id, meta.authorityEpoch)) continue
      const reachedEndpoint =
        meta.slot?.kind === 'move' &&
        outcome.kind === 'moved' &&
        meta.arrived === true &&
        outcome.to.col === meta.slot.to.col &&
        outcome.to.row === meta.slot.to.row &&
        outcome.to.height === meta.slot.to.height
      entityOutcomes.push({ outcome, meta, reachedEndpoint })
    }
    const validNoOpEndpointSettlements = noOpEndpointSettlements.filter(
      ({ entity, authorityEpoch: stamp }) => motionRuntime.canCommit(entity.id, stamp),
    )

    let playerMoved = false
    commitMotionBatch({
      // Validate the whole assignment first, then linearize canonical endpoints before touching
      // live positions. No Promise is resolved here, so no continuation can interleave the batch.
      commitCanonicalEndpoints: () => {
        for (const { entity, slot } of validNoOpEndpointSettlements) {
          commitDurableMotionEndpoint(motionRuntime, entity.id, slot)
        }
        for (const { meta, reachedEndpoint } of entityOutcomes) {
          if (reachedEndpoint && meta.slot?.kind === 'move') {
            commitDurableMotionEndpoint(motionRuntime, meta.entity.id, meta.slot)
          }
        }
      },
      commitLivePositions: () => {
        let partyRideMoved = false
        for (const { outcome, meta, reachedEndpoint } of entityOutcomes) {
          if (meta.slot?.kind === 'move' && meta.slot.slowCadence)
            meta.slot.slowRestPending = restAfterMoveAttempt(meta.slot.speed)
          if (outcome.kind === 'blocked') {
            meta.entity.facing = outcome.facing
            if (meta.slot?.kind === 'move' && meta.slot.source === 'auto') {
              meta.slot.blockedAttempts++
              if (meta.slot.blockedAttempts >= meta.slot.nextBlockedReportAt) {
                host.report(
                  `auto moveEntity ${meta.entity.id} → (${meta.slot.to.col},${meta.slot.to.row}) ` +
                    `已连续 ${meta.slot.blockedAttempts} 个实际 motion tick 受阻`,
                )
                meta.slot.nextBlockedReportAt *= 2
              }
            }
          } else {
            if (meta.slot?.kind === 'move') meta.slot.blockedAttempts = 0
            const transporting = meta.slot?.kind === 'move' && meta.slot.preserveFacing
            if (
              transporting &&
              partyMount &&
              partyOwner.parent === meta.entity.id &&
              (meta.entity.pos.col !== outcome.to.col || meta.entity.pos.row !== outcome.to.row)
            ) {
              // The fixed mount offset gives the rider the same travel direction as the carrier.
              facing = facingToward(meta.entity.pos, outcome.to)
              if (authoredPartyFacing?.owner !== runner) worldPresentation.setPartyGesture(null)
              partyRideMoved = true
            }
            meta.entity.pos = { ...outcome.to }
            meta.entity.facing = outcome.facing
            // A ride translates its carrier without walking it. Keep its explicit/action pose
            // owner intact on every step, including arrival; gait would freeze static vehicles
            // at frame zero and pause their independently authored action timeline.
            if (transporting) continue
            if (reachedEndpoint) {
              worldPresentation.clearEntityFrame(meta.entity.id)
              const previousStepWasSlow =
                meta.slot?.kind === 'move' && meta.slot.slowCadence && meta.slot.speed === 'slow'
              const automatic = autoMotionSlots.get(meta.entity.id)
              const pendingActivation = autoActivations.get(meta.entity.id)
              // A self-directed automatic walk owns this landing beat just
              // like stepEntity. Credit only the live activation that arrived.
              // A no-op destination never reaches this commit path.
              if (
                pendingActivation &&
                meta.source === 'auto' &&
                meta.slot?.activationOwnerId === meta.entity.id &&
                meta.slot.activationEpoch === pendingActivation.epoch &&
                motion.elapsedWorldBeatMs > 0
              ) {
                pendingActivation.stepBeat = {
                  now: frames.now,
                  elapsedMs: motion.elapsedWorldBeatMs,
                }
              }
              const automaticOwner = automatic?.activationOwnerId
                ? activeScene.scene.entities.find(
                    (entity) => entity.id === automatic.activationOwnerId,
                  )
                : undefined
              if (
                meta.source === 'script' &&
                automatic?.kind === 'move' &&
                automaticOwner &&
                entityLifecycleGates(meta.entity, { hasAuto: true }).autoAllowed &&
                entityLifecycleGates(automaticOwner, { hasAuto: true }).autoAllowed &&
                !motionRuntime.slotInvalidReason(
                  automatic,
                  currentMotionSceneSessionId(),
                  (ownerId) => autoActivations.get(ownerId)?.epoch,
                ) &&
                (automatic.to.col !== outcome.to.col ||
                  automatic.to.row !== outcome.to.row ||
                  automatic.to.height !== outcome.to.height)
              ) {
                // The foreground waypoint is not the retained automatic walk's destination.
                // Count this real arrival step and return the gait to that exact paused owner.
                // Take still presents a standing pose; release resumes the phase, not step one.
                if (previousStepWasSlow && automatic.slowCadence && automatic.speed === 'slow')
                  automatic.slowRestPending = true
                else motion.clearExplicitAnimation(meta.entity.id)
                markEntityGait(meta.entity.id, 'auto', automatic.commandEpoch)
              } else if (meta.source === 'script' && pendingActivation) {
                motion.rememberScriptGaitHandoff(
                  meta.entity.id,
                  outcome.to,
                  currentMotionSceneSessionId(),
                  { ownerId: pendingActivation.entityId, epoch: pendingActivation.epoch },
                  previousStepWasSlow,
                )
              } else {
                motion.clearExplicitAnimation(meta.entity.id)
                clearEntityGait(meta.entity.id)
              }
            } else markEntityGait(meta.entity.id, meta.source, meta.epoch)
          }
        }
        for (const { entity } of validNoOpEndpointSettlements) {
          // No accepted locomotion occurred, so explicit animation/frame owners remain untouched.
          clearEntityGait(entity.id)
        }

        if (playerOutcome) {
          if (playerOutcome.kind === 'blocked') {
            facing = playerOutcome.facing
            const settled = settleWalkAnimation({ walking, stepFrame })
            walking = settled.walking
            stepFrame = settled.stepFrame
          } else if (
            canWriteParty &&
            !authority.has('party') &&
            motionRuntime.canCommit('party', partyAuthorityStamp)
          ) {
            playerMoved =
              player.pos.col !== playerOutcome.to.col || player.pos.row !== playerOutcome.to.row
            player.pos = { ...playerOutcome.to }
            facing = playerOutcome.facing
            if (playerMoved) {
              pushTrail(trail, player.pos, playerOutcome.actualDirection)
              worldPresentation.clearFollowerPoses()
            }
            if (playerOutcome.kind === 'passive-yield') {
              walking = false
              if (playerMoved) {
                walking = true
                deriveFollowers()
                walking = false
              }
            } else {
              walking = playerMoved
              playerInputStride = playerMoved
              if (playerMoved) {
                authoredPartyFacing = null
                clearArrivalPose()
                worldPresentation.setPartyGesture(null)
                stepFrame = (stepFrame + 1) % 4
              }
            }
            updateCamera()
          }
        }
        // A mount is one compound actor. Materialize every derived rider after the carrier and
        // optional player outcomes are committed, before terminal/touch/hostile contact reads.
        if (partyMount) {
          deriveMounts()
          if (partyRideMoved) pushTrail(trail, player.pos, facing)
          deriveFollowers()
          updateCamera()
        }
      },
      afterLiveCommit: () => {
        // Authored NPC locomotion bypasses the dynamic planner, but its committed body still
        // participates in the scene. Preserve the first-stage contact response as a post-commit
        // party yield: choose the NPC-facing next direction, then the remaining cardinal slots,
        // without adding a collision check to authored movement itself.
        if (canPartyYield && !authority.has('party') && !playerMoved) {
          const directionOrder: Record<Facing, Facing[]> = {
            down: ['left', 'up', 'right', 'down'],
            left: ['up', 'right', 'down', 'left'],
            up: ['right', 'down', 'left', 'up'],
            right: ['down', 'left', 'up', 'right'],
          }
          const step: Record<Facing, { col: number; row: number }> = {
            down: { col: 0, row: 1 },
            left: { col: -1, row: 0 },
            up: { col: 0, row: -1 },
            right: { col: 1, row: 0 },
          }
          const movedAutoEntities = entityOutcomes
            .filter(({ outcome, meta }) => outcome.kind === 'moved' && meta.source === 'auto')
            .map(({ meta }) => meta.entity)
          const contact = movedAutoEntities.find((entity) => {
            const gates = entityLifecycleGates(entity)
            return gates.visible && gates.collidable && partyBodyOverlaps(entity.pos, player.pos)
          })
          if (contact) {
            for (const facing of directionOrder[contact.facing ?? 'down']) {
              const delta = step[facing]
              const next = {
                col: player.pos.col + delta.col,
                row: player.pos.row + delta.row,
                height: player.pos.height,
              }
              if (isBlockedAt(activeScene.map, next)) continue
              if (
                activeScene.scene.entities.some(
                  (entity) =>
                    entity.id !== contact.id &&
                    entityLifecycleGates(entity).collidable &&
                    entity.pos.col === next.col &&
                    entity.pos.row === next.row &&
                    entity.pos.height === next.height,
                )
              )
                continue
              player.pos = next
              updateCamera()
              break
            }
          }
        }
        // Keep queued/re-enterable and committed/non-repeatable one-shots paired with the live
        // pose in this same stack, before touch and the deliberately deferred Promise wake-up.
        for (const { meta } of entityOutcomes)
          if (meta.slot?.kind === 'step' || meta.slot?.kind === 'chase') meta.slot.commitAttempt?.()
        for (const { meta } of entityOutcomes) if (meta.hostile) hostileReady.delete(meta.entity.id)
        advanceStationaryHostileFrames(scriptedWalk ? 'walk' : 'world')
        settleEntityGaitsForTick()
      },
      runTouch: () => {
        const touchSceneSession = currentMotionSceneSessionId()
        const runnerBeforeTouch = runner
        // An automatic actor can cross the same contact boundary while the player stands.
        // Only an outside-to-inside crossing may claim that idle beat.
        const arrivals =
          !playerMoved && partyControlsOpen && !releasedTouch
            ? entityOutcomes.filter(({ outcome, meta }) => {
                if (outcome.kind !== 'moved' || meta.source !== 'auto') return false
                const trigger = meta.entity.pages?.[0]?.trigger
                if (trigger?.on !== 'touch') return false
                const range = trigger.range ?? 0
                return (
                  !touchesRange(player.pos, outcome.from, range) &&
                  touchesRange(player.pos, meta.entity.pos, range)
                )
              })
            : undefined
        if (playerMoved || arrivals?.length) {
          const touched = findTrigger(
            'touch',
            arrivals?.map(({ meta }) => meta.entity),
          )
          if (touched && touched !== releasedTouch?.target) {
            if (runner) enqueuePendingTouchTrigger(touched)
            else {
              touchLandingSceneSession = currentMotionSceneSessionId()
              touchLandingStep =
                playerMoved && walking
                  ? { pos: { ...player.pos }, facing, stepFrame, firstEffect: true }
                  : undefined
              fireTrigger(touched, 'field')
            }
            // The landing owns this world's post-contact slot even when another runner currently
            // occupies the single script driver. Delivery is deferred, never silently discarded.
            return true
          }
        }
        return (
          currentMotionSceneSessionId() !== touchSceneSession ||
          runner !== runnerBeforeTouch ||
          presentation.busy() ||
          !!battleHost.active
        )
      },
      runPostContact: () => {
        if (!hostileMotionGateOpen()) return
        const chaseTerminalOwners = new Set(
          entityOutcomes
            .filter(({ meta }) => meta.slot?.kind === 'chase')
            .map(({ meta }) => meta.entity.id),
        )
        // A chasePlayer leaf that just reached contact owns its terminal semantics: the next leaf
        // fires self exactly once. Engine-hostile postcontact must not steal that same-tick claim.
        const contact = hostileAtContact('post-step', chaseTerminalOwners)
        if (contact) beginHostileEncounter(contact, playerMoved && playerOutcome?.kind === 'moved')
      },
      queueContinuations: () => {
        // The frame drains the touch runner to its first real wait before waking these owners.
        motionContinuations.push(() => {
          for (const { entity, slot } of validNoOpEndpointSettlements) {
            slot.resolve()
            clearMotionStick({ kind: 'entity', id: entity.id })
          }
          for (const { meta, reachedEndpoint } of entityOutcomes) {
            if (reachedEndpoint) {
              if (meta.slot?.kind === 'move') meta.slot.resolve()
              clearMotionStick({ kind: 'entity', id: meta.entity.id })
            } else if (meta.slot && meta.slot.kind !== 'move') {
              meta.slot.resolve()
              clearMotionStick({ kind: 'entity', id: meta.entity.id })
            }
          }
          for (const { entity, slot } of deferredChaseSettlements) {
            if (settleDeferredOneShotMotion(motionRuntime, entity.id, slot))
              clearMotionStick({ kind: 'entity', id: entity.id })
          }
        })
      },
    })
  }

  /** M3b:单实体 auto 巡逻/环境动画循环 runner(与主脚本并行,同原版;hidden 挂起)。 */
  function startAutoRunner(e: EntityDef, firstWorldTick = motion.worldTick): void {
    const auto = e.pages?.[0]?.auto
    if (!auto?.stages.length || autoActivations.has(e.id)) return
    const phase = lifecycleEntryFor(e.id)?.phase
    // Suspended is a resumable activation gate. Hidden exit/removal phases, however, own no
    // activation until lifecycle explicitly restores/reappears them.
    if (phase === 'despawned' || phase === 'awaitingExit' || phase === 'removed') return
    const saved = savedSceneRuntime(activeScene.scene.id)
    // Entry scripts can select a new behavior before the projected wait was consumed.
    if (saved && restoredWaits.has(e.id) && !matchesCurrentAutoCursor(e.id, saved))
      restoredWaits.delete(e.id)
    const runtime = scriptRuntime
    const canonical = sceneResources.peek(activeScene.scene.id)
    if (!runtime || !canonical) throw new Error(`script 当前场景未缓存: ${activeScene.scene.id}`)
    const controller = new AbortController()
    const activation: AutoActivation = {
      entityId: e.id,
      controller,
      epoch: nextAutoActivationEpoch++,
      sceneSessionId: currentMotionSceneSessionId(),
      firstWorldTick,
    }
    const ac = controller
    const finishWork = scriptWork.begin(ac.signal)
    autoActivations.set(e.id, activation)
    autoActivationBySignal.set(ac.signal, activation)
    void (async () => {
      try {
        for (const target of activeScene.scene.entities)
          entityActions.attachRestoredOwner(target.id, ac.signal, e.id)
        while (!ac.signal.aborted) {
          const ran = await runtime.runEntityBehavior(canonical, e.id, 'auto', {
            signal: ac.signal,
          })
          // The activation owns the gait hold between one-shot steps, but not after the authored
          // auto behavior has completed.
          for (const target of activeScene.scene.entities)
            if (target.id === e.id || motion.gaitActivationOwner(target.id) === e.id)
              clearEntityGait(target.id)
          if (!e.pages?.[0]?.auto) return
          if (!ran) {
            const owner = {
              kind: 'entity-behavior' as const,
              target: { scene: canonical.id, entity: e.id },
              channel: 'auto' as const,
            }
            if (!runtime.coordinator.isOwnerActive(owner)) return
            await runtime.coordinator.waitForOwnerIdle(owner, ac.signal)
          }
        }
      } catch (error) {
        if (!isAbortError(error)) console.error('[auto]', e.id, error)
      } finally {
        autoActivationBySignal.delete(ac.signal)
        if (autoActivations.get(e.id) === activation) autoActivations.delete(e.id)
        finishWork()
      }
    })()
  }
  function startAutoRunners(
    restoredClaims: readonly StoredAutomaticChaseClaim[] = savedSceneRuntime(activeScene.scene.id)
      ?.chaseClaims ?? [],
  ): void {
    if (loadReveal) return
    for (const e of activeScene.scene.entities) startAutoRunner(e)
    for (const action of entityActions.capture()) {
      const ownerId = action.override?.source === 'automatic' ? action.override.owner : undefined
      if (!ownerId) continue
      let controller =
        autoActivations.get(ownerId)?.controller ?? automaticActionOwners.get(ownerId)
      if (!controller) {
        controller = new AbortController()
      }
      automaticActionOwners.set(ownerId, controller)
      entityActions.attachRestoredOwner(action.entity, controller.signal, ownerId)
    }
    // Rebuild derived contact ownership in the same synchronous restore commit as the new
    // activations. A suspended owner may not enter its runner before the first hostile scan.
    for (const { owner, target } of restoredClaims) {
      const activation = autoActivations.get(owner.entity)
      if (
        owner.scene !== activeScene.scene.id ||
        target.scene !== activeScene.scene.id ||
        !activation ||
        !activeScene.scene.entities.some((entity) => entity.id === target.entity) ||
        autoMotionTargetHidden(target.entity) ||
        entityMotionPermanentlyRemoved(target.entity)
      )
        continue
      pendingChaseTerminal.set(target.entity, {
        sceneSessionId: activation.sceneSessionId,
        source: 'auto',
        commandEpoch: motion.nextCommandEpoch(),
        activationOwnerId: owner.entity,
        activationEpoch: activation.epoch,
      })
    }
  }

  // ── B9 敌对行为引擎驱动器(数据化遇敌:零脚本;hostile 字段 = 野怪)──
  //   每 hostile 实体一个游标状态机,tick 里推进:追逐→贴脸开战→胜利消失/重生、战败走 onLose。
  //   原版靠 event object 挂脚本区分野怪,新引擎用数据区分(作者拍板:遇敌是引擎能力)。
  const hostileReady = new Set<string>()
  const hostileMotionEpoch = new Map<string, number>()
  const pendingChaseTerminal = new Map<
    string,
    {
      sceneSessionId: string
      source: EntityMoveSource
      commandEpoch: number
      activationOwnerId?: string
      activationEpoch?: number
    }
  >()
  function clearPendingChaseTerminal(
    entityId: string,
    expected: {
      source?: EntityMoveSource
      commandEpoch?: number
      activationOwnerId?: string
      activationEpoch?: number
    } = {},
  ): void {
    const pending = pendingChaseTerminal.get(entityId)
    if (!pending) return
    if (expected.source !== undefined && pending.source !== expected.source) return
    if (expected.commandEpoch !== undefined && pending.commandEpoch !== expected.commandEpoch)
      return
    if (
      expected.activationOwnerId !== undefined &&
      pending.activationOwnerId !== expected.activationOwnerId
    )
      return
    if (
      expected.activationEpoch !== undefined &&
      pending.activationEpoch !== expected.activationEpoch
    )
      return
    pendingChaseTerminal.delete(entityId)
  }
  let hostileBusy = false // 遇敌处理中(开战/演出),暂停所有 hostile 追逐
  function setSourceExitFadeOwner(owner: FadeOwner | undefined): void {
    if (sourceExitFadeOwner === owner) return
    sourceExitFadeOwner = owner
    syncAutomaticWaits()
  }
  function syncAutomaticWaits(): void {
    // The local world can be suspended while rendering and foreground scripts keep their clock.
    for (const id of autoActivations.keys()) syncAutomaticWait(id)
    autoWakeGate.notify()
  }
  function setHostileBusy(busy: boolean): void {
    hostileBusy = busy
    syncAutomaticWaits()
  }
  const hostileMotionGateOpen = (): boolean =>
    sourceExitFadeOwner === undefined &&
    !hostileBusy &&
    !pendingTouchTrigger.pending &&
    !presentation.busy() &&
    menus.closed &&
    !battleHost.active
  const hasLivePendingChaseTerminal = (entityId: string): boolean => {
    const pending = pendingChaseTerminal.get(entityId)
    if (!pending) return false
    let live = pending.sceneSessionId === currentMotionSceneSessionId()
    if (live && pending.source === 'auto') {
      const activation = pending.activationOwnerId
        ? autoActivations.get(pending.activationOwnerId)
        : undefined
      live = !!activation && activation.epoch === pending.activationEpoch
    } else if (live) live = authority.get(entityId)?.kind === 'script'
    if (!live) pendingChaseTerminal.delete(entityId)
    return live
  }
  const hostileControlAvailable = (entity: EntityDef): boolean =>
    !authority.has(entity.id) && entityLifecycleGates(entity, { hasHostile: true }).hostileAllowed
  const eligibleHostiles = (): EntityDef[] =>
    activeScene.scene.entities
      .filter(
        (entity) =>
          !!entity.hostile &&
          !hasLivePendingChaseTerminal(entity.id) &&
          hostileControlAvailable(entity),
      )
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  // A live chase advances the actor's gesture even outside its radius or blocked by terrain
  // (PAL_MonsterChasePlayer calls PAL_NPCWalkOneStep with speed zero). Accepted strides have
  // already advanced this world's tick. A foreground pose, action or motion retains its owner.
  function advanceStationaryHostileFrames(
    source: 'walk' | 'world' | 'deadline' | 'pan' | 'timeline',
  ): void {
    const exploring = hostileMotionGateOpen()
    const authored = source === 'deadline' || source === 'pan' || source === 'timeline'
    if (exploring && authored) return
    if (!exploring) {
      if (!runner || dialogBox.visible || !canPaintUncoveredWorld()) return
      if (source === 'world' || source === 'deadline') {
        if (
          !fieldWait ||
          fieldWait.signal.aborted ||
          fieldWait.signal !== scriptAbort?.signal ||
          fieldWait.beats <= 0
        )
          return
        fieldWait.beats--
      }
    }
    for (const entity of eligibleHostiles()) {
      const id = entity.id
      const owner = motion.gaitOwner(id)
      if (
        !entity.hostile?.chase ||
        (!authored && motion.lastMovedWorldTick(id) === motion.worldTick) ||
        (owner && owner.source !== 'hostile') ||
        scriptMotionSlots.has(id) ||
        autoMotionSlots.has(id) ||
        worldPresentation.hasEntityFrame(id) ||
        motion.hasExplicitAnimation(id) ||
        entityActions.frame(id) !== undefined
      )
        continue
      const sprite = activeScene.entitySpriteDefs.get(id)
      if (
        !entity.hostile.chase.cadence &&
        (!sprite ||
          sprite.layout.kind === 'loop' ||
          (spriteCache.get(project.assetResolver, sprite.asset)?.frames.length ?? 0) < 2)
      )
        continue
      if (!exploring) {
        const chase = entity.hostile.chase
        // Cadence-driven pursuers use their gait as a path scheduler. A
        // foreground animation must never consume a future movement slot.
        if (chase.cadence) continue
        const distance = gridDist(player.pos, entity.pos)
        const multiplier = world.hostileAwareness?.remainingMs
          ? world.hostileAwareness.rangeMultiplier
          : 1
        if (distance < chase.range * multiplier) {
          // Only a grounded actor pinned at its cell centre by a wall
          // can turn in place without changing the reserved pursuit path.
          const { col, row, height } = entity.pos
          if (
            distance <= 1 ||
            chase.floating ||
            chase.speed >= 8 ||
            !Number.isInteger(col) ||
            !Number.isInteger(row)
          )
            continue
          const facing = facingToward(entity.pos, player.pos)
          const { dcol, drow } = WALK_STEP[facing]
          if (!isBlockedAt(activeScene.map, { col: col + dcol, row: row + drow, height })) continue
          entity.facing = facing
        }
      }
      markEntityGait(id, 'hostile', owner?.epoch ?? motion.nextCommandEpoch())
    }
  }
  const hostileAtContact = (
    phase: 'pre-step' | 'post-step',
    excluded?: ReadonlySet<string>,
  ): EntityDef | undefined =>
    eligibleHostiles().find((entity) => {
      if (excluded?.has(entity.id)) return false
      const distance = gridDist(player.pos, entity.pos)
      // The original near-trigger window is sampled before movement. The narrower post-step
      // contact check runs only after a landing touch has had its chance to take control.
      return phase === 'pre-step' ? distance < 1.5 : distance <= 1
    })
  const beginHostileEncounter = (entity: EntityDef, playerLanded = false): void => {
    const hostile = entity.hostile
    if (!hostile || hostileBusy) return
    hostileReady.delete(entity.id)
    hostileMotionEpoch.delete(entity.id)
    pendingChaseTerminal.delete(entity.id)
    clearMotionStick({ kind: 'entity', id: entity.id })
    // The landing remains visible until a directional actor turns. A strip
    // without directional frames retains its gait through the whole encounter.
    const waitForLandingPaint = playerLanded && canPaintUncoveredWorld()
    void runHostileEncounter(entity, hostile, waitForLandingPaint).catch((error: unknown) => {
      if (!isAbortError(error)) console.error('[battle] hostile encounter', entity.id, error)
    })
  }
  const repelTurnMs = 2 * STEP_MS
  const repelFacings: readonly Facing[] = ['down', 'left', 'up', 'right']

  function tickHostiles(dt: number): void {
    // Contact claims and movement are linearized by advanceMoves on the shared 100ms snapshot.
    if (!hostileMotionGateOpen()) return
    let awarenessMultiplier = 1
    let repelTurns = 0
    const awareness = world.hostileAwareness
    if (awareness) {
      const before = awareness.remainingMs
      awareness.remainingMs = Math.max(0, before - dt)
      if (awareness.remainingMs <= 0) world.hostileAwareness = undefined
      else {
        awarenessMultiplier = awareness.rangeMultiplier
        // 驱魔香使原本会追逐的明雷每两拍原地转向（script.c:486–498）。
        if (awarenessMultiplier === 0)
          repelTurns =
            Math.ceil(before / repelTurnMs) - Math.ceil(awareness.remainingMs / repelTurnMs)
      }
    }
    for (const e of eligibleHostiles()) {
      const h = e.hostile
      if (!h || hostileReady.has(e.id)) continue
      const distance = gridDist(player.pos, e.pos)
      if (distance <= 1) continue
      const chase = h.chase
      // 感知香只影响引擎明雷追逐；剧情脚本主动 chasePlayer 属于作者演出，不受此全局态污染。
      const nextBeat = (motion.gaitPhase(e.id) ?? 0) + 1
      if (
        !chase ||
        !hostileStride(chase, nextBeat) ||
        distance >= chase.range * awarenessMultiplier
      ) {
        hostileReady.delete(e.id)
        hostileMotionEpoch.delete(e.id)
        clearMotionStick({ kind: 'entity', id: e.id })
        if (chase && repelTurns > 0) {
          const index = repelFacings.indexOf(e.facing ?? 'down')
          e.facing = expectDefined(repelFacings[(index + repelTurns) % repelFacings.length])
        }
        continue
      }
      hostileReady.add(e.id)
      if (!hostileMotionEpoch.has(e.id)) hostileMotionEpoch.set(e.id, motion.nextCommandEpoch())
    }
  }
  function hostileBehaviorFor(entityId: string): RuntimeHostileBehavior | undefined {
    const canonical = sceneResources.peek(activeScene.scene.id)
    if (!canonical) throw new Error(`script 当前场景未缓存: ${activeScene.scene.id}`)
    return canonical.entities.find((candidate) => candidate.id === entityId)?.hostile
  }

  function applyHostileLifecyclePolicy(
    entity: EntityDef,
    result: 'victory' | 'enemyFled' | 'playerFled',
  ): boolean {
    const hostile = hostileBehaviorFor(entity.id)
    if (!hostile) return false
    if (result !== 'playerFled') {
      // 原运行时的敌逃回到开战触发器的正常后继，沿用该遭遇的地图消隐策略。
      const policy = hostile.onVictory
      if (policy.kind === 'remain') return true
      if (policy.kind === 'hide') {
        const command = {
          kind: 'hideEntity',
          target: { scene: activeScene.scene.id, entity: entity.id },
          ticks: policy.ticks,
        } as const
        setLifecycleTableForWorld(
          applyEntityLifecycleMutation(lifecycleTableForWorld() ?? {}, {
            kind: 'hideEntity',
            scene: activeScene.scene.id,
            entity: entity.id,
            ticks: policy.ticks,
          }),
        )
        refreshLifecycleProjection(command)
        return true
      }
      const command = {
        kind: 'removeEntity',
        target: { scene: activeScene.scene.id, entity: entity.id },
      } as const
      setLifecycleTableForWorld(
        applyEntityLifecycleMutation(lifecycleTableForWorld() ?? {}, {
          kind: 'removeEntity',
          scene: activeScene.scene.id,
          entity: entity.id,
        }),
      )
      refreshLifecycleProjection(command)
      return true
    }
    const policy = hostile.onPlayerFlee
    if (policy.kind === 'remain') return true
    const command = {
      kind: 'suspendEntity',
      target: { scene: activeScene.scene.id, entity: entity.id },
      ticks: policy.ticks,
    } as const
    setLifecycleTableForWorld(
      applyEntityLifecycleMutation(lifecycleTableForWorld() ?? {}, {
        kind: 'suspendEntity',
        scene: activeScene.scene.id,
        entity: entity.id,
        ticks: policy.ticks,
      }),
    )
    refreshLifecycleProjection(command)
    return true
  }
  /** 一场野怪遭遇:开战 → 胜利(消失+重生窗)/ 战败(onLose,默认 gameOver)/ 逃跑(回场景)。 */
  async function runHostileEncounter(
    e: EntityDef,
    h: NonNullable<EntityDef['hostile']>,
    waitForLandingPaint: boolean,
  ): Promise<void> {
    const encounterController = new AbortController()
    const encounterSignal = encounterController.signal
    const commitVictory = () => {
      const result = 'victory'
      if (applyHostileLifecyclePolicy(e, result)) return
      e.hidden = true // 消失
      if (h.respawnSeconds && h.respawnSeconds > 0) {
        const atScene = activeScene.scene
        void (async () => {
          await host.wait(expectDefined(h.respawnSeconds) * 1000)
          if (activeScene.scene === atScene) e.hidden = false // 重生
        })()
      }
    }
    const victoryTransition =
      hostileBehaviorFor(e.id)?.victoryTransition ??
      project.manifest.hostileVictoryTransition ??
      'direct'
    const encounter: NonNullable<typeof hostileEncounter> = {
      signal: encounterSignal,
      abort: () => encounterController.abort(),
      commitEnemyFlight: () => {
        applyHostileLifecyclePolicy(e, 'enemyFled')
      },
      ...(victoryTransition === 'fade' ? { commitVictory } : {}),
    }
    hostileEncounter = encounter
    setHostileBusy(true)
    const onLose = h.onLose
    const gameOverOnDefeat = onLose === 'gameOver' || onLose === undefined
    if (gameOverOnDefeat) ordinaryDefeatSignal = encounterSignal
    const finishWork = scriptWork.begin(encounterSignal)
    try {
      // A post-step claim already owns input. Let this frame submit the party at the contact
      // position before the battle captures the world canvas or turns a directional enemy.
      if (waitForLandingPaint) await frames.waitForWorldPaint(encounterSignal, true)
      if (activeScene.entitySpriteDefs.get(e.id)?.layout.kind === 'directional') {
        clearEntityGait(e.id)
        e.facing = interactionFacingToward(e.pos, player.pos)
        host.setEntityFrame(e.id, 0)
        if (walking) {
          deriveFollowers()
          const settled = settleWalkAnimation({ walking, stepFrame })
          walking = settled.walking
          stepFrame = settled.stepFrame
        }
        // The battle entry holds the last submitted world canvas, including the contact turn.
        await frames.waitForWorldPaint(encounterSignal)
      }
      encounter.entry = new BattleEntryPresentation(
        ctx.getImageData(0, 0, canvas.width, canvas.height),
        WORLD_SCALE,
        frames.now,
        encounterSignal,
      )
      // 明雷怪专属战场(三层解析第二层;缺省走场景覆写/默认)
      const runtime = expectDefined(scriptRuntime)
      const result = await runtime.host.startBattle(
        {
          enemyTeamId: h.enemyTeamId,
          ...(h.battleFieldId !== undefined ? { fieldId: h.battleFieldId } : {}),
        },
        encounterSignal,
      )
      if (result === 'victory') {
        if (!encounter.commitVictory) commitVictory()
      } else if (result === 'playerFled') {
        applyHostileLifecyclePolicy(e, result)
      } else if (result === 'defeat') {
        if (gameOverOnDefeat) await host.gameOver(encounterSignal)
        else startScript({ kind: 'defeat', entityId: e.id })
      }
    } finally {
      if (ordinaryDefeatSignal === encounterSignal) ordinaryDefeatSignal = undefined
      gameOverPresentation.release(encounterSignal)
      if (hostileEncounter === encounter) {
        hostileEncounter = undefined
        setHostileBusy(false)
      }
      finishWork()
    }
  }
  /** 停单实体 auto(0x24 换 autoScript 用:停旧起新)。 */
  function restartAutoRunner(e: EntityDef, firstWorldTick = motion.worldTick): void {
    automaticActionOwners.get(e.id)?.abort()
    automaticActionOwners.delete(e.id)
    autoActivations.get(e.id)?.controller.abort()
    autoActivations.delete(e.id)
    startAutoRunner(e, firstWorldTick)
  }
  function maybeResumeLifecycleHiddenMotion(targetId: string): void {
    const target = activeScene.scene.entities.find((entity) => entity.id === targetId)
    if (!target) return
    const hasAuto = !!target.pages?.[0]?.auto
    // A cross-target command needs the same autonomous target gate even when the target owns no
    // auto behavior itself. This keeps hide→suspend markers pending until suspension really ends.
    const targetAutoAllowed = entityLifecycleGates(target, { hasAuto: true }).autoAllowed
    // A lifecycle hide may finish while numeric entityState still keeps the body hidden. Preserve
    // the restart dependency until the effective gate really opens; pure state=0→visible flows
    // retain their existing activation and therefore do not restart their canonical cursor.
    if (!targetAutoAllowed) return
    motionRuntime.takeLifecycleHiddenAutoTarget(targetId, targetAutoAllowed)
    if (hasAuto && !autoActivations.has(targetId)) startAutoRunner(target)
    restartAutoOwnersWaitingOnTarget(targetId, targetAutoAllowed)
    // A numeric hidden→visible transition keeps its activation/cursor. Wake that existing
    // waiter now: waking only at the next rAF misses that frame's synchronous movement tick.
    autoWakeGate.notify()
  }
  function restartAutoOwnersWaitingOnTarget(targetId: string, targetAutoAllowed = true): void {
    for (const ownerId of motionRuntime.takeHiddenTargetRestartOwners(
      targetId,
      targetAutoAllowed,
    )) {
      const owner = activeScene.scene.entities.find((entity) => entity.id === ownerId)
      if (owner && !autoActivations.has(ownerId)) startAutoRunner(owner)
    }
  }
  function stopAutoRunners(rememberScene = true): void {
    autoRunnersGatePending = undefined
    if (rememberScene) sceneRuntimeStates[activeScene.scene.id] = captureSceneRuntime(world)
    // AbortSignal 只会在 host Promise 返回后被 runner 检查；先失效 host 的提交 token，
    // 保证旧场景 auto 已经卡进资源 await 时也不能在新场景提交后反写。
    invalidatePendingScriptMutations()
    motion.teardownScene({
      slotMessage: (source, id) => `切换场景时取消实体 ${id} 的未完成 ${source} 走位`,
      beforeCancelSlots: () => {
        for (const controller of automaticActionOwners.values()) controller.abort()
        automaticActionOwners.clear()
        for (const activation of autoActivations.values()) activation.controller.abort()
        autoActivations.clear()
      },
      beforeReleaseAllAuthority: () => {
        if (authority.get('party')?.kind === 'mount') dismountParty()
      },
    })
    hostileReady.clear()
    hostileMotionEpoch.clear()
    pendingChaseTerminal.clear()
    automaticWaits.clear()
    restoredWaits.clear()
    automaticActions.clear()
    pendingTouchTrigger.clear()
    entityTriggerRevision.clear()
    cameraSession.reset()
  }

  function finishEntryAutoActivation(sceneId: string | null): void {
    if (autoRunnersPendingForEntry && sceneId === activeScene.scene.id && pendingOnEnter === null) {
      autoRunnersPendingForEntry = false
      startAutoRunners()
    }
  }

  /**
   * 在当前主 runner 内调用时作为同步子链执行；从物品菜单独立发起时临时占用全局 runner，
   * 并完整接续目标场景 onEnter。这样外部用途不会留下“已切场景但入场脚本没跑”的半状态。
   */
  async function runDetachedScriptChain<T>(
    signal: AbortSignal | undefined,
    invoke: (runtime: ScriptProjectRuntime, signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    const runtime = scriptRuntime
    if (!runtime) throw new Error('script runtime 未初始化')
    const ownsRunnerSlot = runner === null
    const runSignal = signal ?? new AbortController().signal
    const finishWork = scriptWork.begin(runSignal)
    const active = { running: true }
    if (ownsRunnerSlot) runner = active
    try {
      const result = await invoke(runtime, runSignal)
      if (!ownsRunnerSlot) return result
      while (pendingOnEnter) {
        const pending = pendingOnEnter
        pendingOnEnter = null
        if (activeScene.scene.id !== pending) {
          sceneEntrySession.cancel()
          continue
        }
        const canonical = sceneResources.peek(pending)
        if (!canonical) throw new Error(`script 当前场景未缓存: ${pending}`)
        await runtime.runSceneHook(canonical, 'onEnter', {
          signal: runSignal,
          runSceneEntry: true,
        })
        finishEntryAutoActivation(pending)
      }
      await paintArrivalBeforeTouch(runSignal)
      return result
    } finally {
      try {
        active.running = false
        if (ownsRunnerSlot) {
          if (runner === active) {
            cameraSession.partyPan.reset()
            dialogBox.close()
            runner = null
          }
          dismountParty()
          releaseAllAuthority()
          if (sceneChangedByScript && !claimArrivalTouch()) {
            sceneChangedByScript = false
            void doSave('auto', captureThumbnail(canvas)).catch(() => undefined)
          }
          drainPendingTouchTrigger()
        }
      } finally {
        finishWork()
      }
    }
  }

  function nativeTouchBodyAtStart(signal: AbortSignal | undefined) {
    const touch = nativeTouchBody
    if (
      touch &&
      touch.signal === signal &&
      touch.tick === motion.worldTick &&
      touch.sceneSession === currentMotionSceneSessionId()
    )
      return touch
  }

  /** A reserved trigger waits on the existing world cadence, while still owning the runner. */
  function waitForTouchLaunch(steps: number, signal: AbortSignal): Promise<boolean> {
    return scriptWorkWait<boolean>(signal, (resolve, reject) => {
      const finish = () => {
        if (nativeTouchLaunch === launch) nativeTouchLaunch = undefined
        signal.removeEventListener('abort', abort)
      }
      const abort = () => {
        finish()
        reject(asyncIntentAbortError('触踏所属 runner 已取消'))
      }
      const launch = {
        tick: motion.worldTick + steps,
        position: player.pos,
        facing,
        stepFrame,
        walking,
        needsVisiblePaint: canPaintUncoveredWorld(),
        presented: false,
        resume: () => {
          finish()
          resolve(launch.presented)
        },
      }
      nativeTouchLaunch = launch
      signal.addEventListener('abort', abort, { once: true })
      if (signal.aborted) abort()
    })
  }

  type ScriptSource =
    | { kind: 'entry'; sceneId: string }
    | { kind: 'defeat'; entityId: string }
    | {
        kind: 'trigger'
        entityId: string
        touchLeadSteps: number
        replacement: ReturnType<typeof watchTouchReplacement> | undefined
      }

  function startSceneEntry(): void {
    const scene = activeScene.scene
    if (scene.onEnter) startScript({ kind: 'entry', sceneId: scene.id })
  }

  /** Entity IDs are opaque. The caller selects the script channel before taking the runner. */
  function startScript(source: ScriptSource): void {
    if (runner) return
    releasedTouch = undefined
    const triggerOrigin = player.pos
    const triggerSession = currentMotionSceneSessionId()
    const triggerOwnerId = source.kind === 'trigger' ? source.entityId : null
    if (walking) deriveFollowers()
    const triggerEntity = activeScene.scene.entities.find(({ id }) => id === triggerOwnerId)
    const stationaryTouch =
      triggerEntity?.pages?.[0]?.trigger?.on === 'touch' &&
      activeScene.entitySpriteDefs.get(triggerEntity.id)?.layout.kind !== 'directional'
    // A touch without directional sprite frames keeps the contact step visible.
    // Entry starts on the pose committed by the scene switch. This can be
    // the last stair stride on a continuous crossing. The hook itself is
    // neither an idle beat nor a new touch, even when its body is empty.
    if (!stationaryTouch && source.kind !== 'entry') {
      const settledWalk = settleWalkAnimation({ walking, stepFrame })
      walking = settledWalk.walking
      stepFrame = settledWalk.stepFrame
    }
    if (triggerEntity?.pages?.[0]?.trigger?.on === 'interact') {
      const layout = activeScene.entitySpriteDefs.get(triggerEntity.id)?.layout
      const frame = worldPresentation.renderedEntityFrame(triggerEntity.id)
      if (
        layout?.kind === 'directional' &&
        frame !== undefined &&
        frame < layout.framesPerDir * 4
      ) {
        // Face the manual interaction as a party. Foreground commands may override the pose.
        for (let member = 1; member < world.party.length; member++) turnFollower(member, facing)
      }
    }
    if (scriptRuntime) {
      const runtime = scriptRuntime
      const canonical = sceneResources.peek(activeScene.scene.id)
      if (!canonical) throw new Error(`script 当前场景未缓存: ${activeScene.scene.id}`)
      poseCadence.clear()
      scriptAbort = new AbortController()
      const controller = scriptAbort
      const finishWork = scriptWork.begin(controller.signal)
      const active = { running: true }
      runner = active
      runnerTriggerOwnerId = triggerOwnerId
      const execute = (): Promise<unknown> => {
        const { signal } = controller
        switch (source.kind) {
          case 'entry':
            return runtime.runSceneHook(canonical, 'onEnter', { signal, runSceneEntry: true })
          case 'defeat': {
            const entity = canonical.entities.find(({ id }) => id === source.entityId)
            const commands = entity?.hostile?.onLose
            return runtime.runCommands(commands && commands !== 'gameOver' ? commands : [], {
              signal,
              self: { scene: canonical.id, entity: source.entityId },
            })
          }
          case 'trigger': {
            const previous = autoActivations.get(source.entityId)
            if (previous) yieldingToTrigger.add(previous)
            return runtime.runEntityBehavior(canonical, source.entityId, 'trigger', { signal })
          }
        }
      }
      const replacement = source.kind === 'trigger' ? source.replacement : undefined
      const triggerRevision =
        source.kind === 'trigger' ? (entityTriggerRevision.get(source.entityId) ?? 0) : 0
      const step = touchLandingStep
      if (source.kind === 'trigger' && step && touchLandingSceneSession === triggerSession) {
        contactOrigins.set(controller.signal, {
          session: triggerSession,
          position: triggerOrigin,
          stride: step.stepFrame,
        })
      }
      const execution =
        source.kind !== 'trigger' || source.touchLeadSteps === 0
          ? execute()
          : waitForTouchLaunch(source.touchLeadSteps, controller.signal).then((presented) => {
              assertRunnerActive(controller.signal, '触踏所属 runner 已取消')
              if (
                triggerSession !== currentMotionSceneSessionId() ||
                triggerOrigin !== player.pos ||
                (entityTriggerRevision.get(source.entityId) ?? 0) !== triggerRevision
              )
                throw asyncIntentAbortError('触踏的场景、落点或触发行为已替换')
              nativeTouchBody = {
                signal: controller.signal,
                tick: motion.worldTick,
                sceneSession: triggerSession,
                step,
                presented,
              }
              return execute()
            })
      void execution
        .then(() => {
          if (
            triggerOwnerId &&
            triggerSession === currentMotionSceneSessionId() &&
            !controller.signal.aborted &&
            runner === active &&
            !pendingOnEnter &&
            !sceneChangedByScript &&
            !pendingTouchTrigger.pending
          ) {
            const moved =
              lastScriptedFoot?.signal === controller.signal &&
              lastScriptedFoot.pos === player.pos &&
              triggerOrigin !== player.pos
            const contact =
              (moved || (replacement && triggerOrigin === player.pos)) && findTrigger('touch')
            if (contact && contact.id !== triggerOwnerId) {
              const entered =
                moved &&
                !touchesRange(triggerOrigin, contact.pos, contact.pages?.[0]?.trigger?.range ?? 0)
              if (entered) releasedTouch = { target: contact, hadInputStep: false }
              else if (replacement?.(contact, moved))
                releasedTouch = {
                  target: contact,
                  hadInputStep: false,
                  replacement: () => replacement(contact, moved),
                  faceParty: !moved,
                }
            }
          }
          return paintArrivalBeforeTouch(controller.signal)
        })
        .catch((error: unknown) => {
          if (!isAbortError(error)) {
            // Keep the diagnostic label separate from dispatch.
            const label =
              source.kind === 'entry'
                ? `s:${source.sceneId}`
                : source.kind === 'defeat'
                  ? `hostile:${source.entityId}`
                  : source.entityId
            console.error('[script]', label, error)
            showToast(`脚本错误: ${String(error).slice(0, 40)}`)
          }
        })
        .finally(() => {
          active.running = false
          if (nativeTouchBody?.signal === controller.signal) nativeTouchBody = undefined
          if (runner !== active) return
          cameraSession.partyPan.reset()
          dialogBox.close()
          runner = null
          runnerTriggerOwnerId = null
          scriptAbort = null
          dismountParty()
          releaseAllAuthority()
          const finishedSceneId = source.kind === 'entry' ? source.sceneId : null
          if (
            finishedSceneId === activeScene.scene.id &&
            sceneEntrySession.active?.targetSceneId === finishedSceneId
          )
            sceneEntrySession.cancel()
          if (pendingOnEnter) {
            const pending = pendingOnEnter
            pendingOnEnter = null
            if (activeScene.scene.id === pending) {
              startScript({ kind: 'entry', sceneId: pending })
              return
            }
            sceneEntrySession.cancel()
          }
          finishEntryAutoActivation(finishedSceneId)
          if (sceneChangedByScript && !claimArrivalTouch()) {
            sceneChangedByScript = false
            void doSave('auto', captureThumbnail(canvas)).catch(() => undefined)
          }
          drainPendingTouchTrigger()
        })
        .finally(finishWork)
      return
    }
  }

  /** 强停脚本(读档/dev 切场景):abort 全树 + 兑现悬挂 driver + 清演出态。 */
  function abortScript(): void {
    sceneSwitchIntent.invalidate()
    setSourceExitFadeOwner(undefined)
    worldMutationIntent.invalidate()
    invalidatePendingScriptMutations()
    battleHost.cancel()
    hostileEncounter?.abort()
    hostileEncounter = undefined
    hostileBusy = false
    victoryFrame = undefined
    loadReveal = undefined
    scriptAbort?.abort()
    cameraSession.partyPan.reset()
    itemUseSession.cancel()
    runner = null
    authoredPartyFacing = null
    clearArrivalPose()
    runnerTriggerOwnerId = null
    inlineTriggerOwners.clear()
    scriptAbort = null
    pendingOnEnter = null
    sceneChangedByScript = false
    autoRunnersPendingForEntry = false
    pendingTouchTrigger.clear()
    preserveClosedDialogFrame = false
    scriptConfirmModal.cancelAll('脚本会话已替换')
    resumeScriptExecutionGates()
    presentation.cancelAll() // D14-2(K3):呈现收口(fade→透明/camera→(0,0)/dialog→close/动画→reset)
    dismountParty() // E7:强停同样下筏(防跟随者漏挂)
    releaseAllAuthority() // E6a:强停演出同样归还全部实体
    frames.clearWaits()
    screenHold.cancel()
    fadingSourceFrame = undefined
    presentedBattleFrame = false
    presentedWorldDialogue = false
    touchLandingSceneSession = undefined
    touchLandingStep = undefined
    visibleTouchTurn = undefined
    scriptedPartyLandingNeedsPaint = false
    lastScriptedFoot = undefined
    releasedTouch = undefined
    ditherTransition.cancel()
    sceneEntrySession.cancel()
    worldPresentation.clearEntityFrames()
    worldPresentation.clearPartyPoses()
    actorSpriteOverrides.clear()
    motion.resolvePartyMove()
    walking = false
  }

  function gridDist(a: GridPos, b: GridPos): number {
    return Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row))
  }

  // An integer reach includes the interior of its outermost diamond.
  // Explicit fractional reaches retain their authored distance in grid units.
  function touchesRange(origin: GridPos, target: GridPos, range: number): boolean {
    return Number.isInteger(range)
      ? areEntityPositionsNear(origin, target, range + 0.5)
      : gridDist(origin, target) <= range
  }

  /** 主动交互按面向搜索，接触事件按双方落点距离触发。 */
  function findTrigger(on: 'interact' | 'touch', arrivals?: EntityDef[]): EntityDef | undefined {
    let best: EntityDef | undefined
    let bestD = Number.POSITIVE_INFINITY
    for (const e of activeScene.scene.entities) {
      if (arrivals && !arrivals.includes(e)) continue
      const t = e.pages?.[0]?.trigger
      if (!t || t.on !== on) continue
      const gates = entityLifecycleGates(e, {
        hasTrigger: true,
        triggerKind: on === 'touch' ? 'touch' : 'manual',
      })
      if (on === 'touch' ? !gates.touchTriggerable : !gates.manualInteractable) continue
      const range = Math.max(t.range ?? 0, on === 'interact' ? 1 : 0)
      const d =
        on === 'interact'
          ? interactionRank(player.pos, facing, e.pos, range)
          : gridDist(player.pos, e.pos)
      if ((on === 'interact' || touchesRange(player.pos, e.pos, range)) && d < bestD) {
        best = e
        bestD = d
      }
    }
    return best
  }

  function enqueuePendingTouchTrigger(e: EntityDef): void {
    const trigger = e.pages?.[0]?.trigger
    if (!trigger || trigger.on !== 'touch') return
    pendingTouchTrigger.enqueue({
      sceneSessionId: currentMotionSceneSessionId(),
      entityId: e.id,
      // The landing has already picked its actor. Later movement is allowed, rebinding is not.
      triggerRevision: entityTriggerRevision.get(e.id) ?? 0,
    })
  }

  function drainPendingTouchTrigger(): boolean {
    const result = pendingTouchTrigger.drain({
      sceneSessionId: currentMotionSceneSessionId(),
      busy: worldTriggerDeliveryBusy(),
      disposition: (pending) => {
        const entity = activeScene.scene.entities.find(
          (candidate) => candidate.id === pending.entityId,
        )
        if (!entity || entityMotionPermanentlyRemoved(entity.id)) return 'drop'
        if ((entityTriggerRevision.get(entity.id) ?? 0) !== pending.triggerRevision) return 'drop'
        if (lifecycleEntryFor(entity.id)?.phase === 'suspended') return 'hold'
        return entityLifecycleGates(entity).visible ? 'ready' : 'drop'
      },
      fire: (pending) => {
        const entity = activeScene.scene.entities.find(
          (candidate) => candidate.id === pending.entityId,
        )
        return !!entity && fireTrigger(entity)
      },
    })
    if (typeof result === 'string') return false
    // Give the first take/hide/suspend command one turn before auto cursors resume.
    setTimeout(result.release, 0)
    return true
  }

  function worldTriggerDeliveryBusy(): boolean {
    return (
      runner !== null ||
      hostileBusy ||
      !!battleHost.active ||
      menus.active ||
      dialogBox.active ||
      presentation.busy() ||
      scriptConfirmModal.active ||
      !!shop ||
      rewardGainQueue.active
    )
  }

  function fireTrigger(e: EntityDef, from?: 'field' | 'scripted'): boolean {
    const t = e.pages?.[0]?.trigger
    if (!t || runner) return false
    // A static zone has no actor to turn. A field step still has its next scan and dispatch
    // beats ahead; a released scripted step already used the existing rescan sequence.
    const touchLeadSteps =
      'zone' in e && e.zone && t.on === 'touch' && from ? (from === 'field' ? 2 : 1) : 0
    // Only a physical landing may arm a replacement. A scripted rescan
    // cannot start a second chain even if the two actors swap back.
    const replacement =
      from === 'field' && t.on === 'touch'
        ? watchTouchReplacement(e, activeScene.scene.entities, (actor) =>
            touchesRange(player.pos, actor.pos, actor.pages?.[0]?.trigger?.range ?? 0),
          )
        : undefined
    startScript({ kind: 'trigger', entityId: e.id, touchLeadSteps, replacement })
    return runner !== null
  }

  // menuAssets 已在菜单前建(见上);menuBox 复用之。
  // 状态板数据源(P2 补缺):毒行/头像随队员/EXP 阈值查表 —— 缺一不掉功能,只回落旧行为
  const menuBox = new MenuBox(glyphs, project.locale, menuAssets, project.items, {
    poisonsById: project.poisonsById,
    actorsById: project.actorsById,
    imageCache: project.imageCache,
    palette: await getStandardPalette().catch(() => undefined),
  })
  const menus = new MenuSession(
    { items: project.items, skills: project.skills, poisonsById: project.poisonsById },
    {
      readWorld: () => world,
      replaceWorld,
      sceneId: () => activeScene.scene.id,
      executeItemUse,
      playSound: (asset) => sfx.play(asset),
      presentItemResults: showItemUseResults,
      presentPlacementFailure: (text, signal) =>
        host.dialog({ slot: 'narration', rows: [{ text }], autoAdvance: 1400 }, signal),
      showToast,
      report: (message) => host.report(message),
      audioPreferences: audio.preferences,
      setAudioPreference: audio.setPreference,
      saveMetadata: () => saveMetas,
      lastSaveSlot: () => lastSaveSlot,
      writeSlot: browserWrite,
      loadSlot: browserLoad,
      reportSaveFailure,
      quit: () => {
        location.href = `${location.pathname}?menu&skip-startup=1`
      },
    },
    itemUseSession,
  )
  /** D14-3 reward-gain 队列：逐条固定时长，Enter / Space 可只跳当前条；Esc 留给外层菜单。 */
  const rewardGainQueue = new RewardGainQueue()
  // 存档系统(D-save)：saveStore 已在菜单前建(见上,读档界面复用)；此处续浏览界面态 + 缩略图缓存 + metas 快照。
  let lastSaveSlot: SlotId | undefined // 默认槽记忆(原版 bCurrentSaveSlot:存/读过哪槽,下次浏览默认停那)
  let saveMetas: SaveMeta[] = []
  let saveThumbs = new Map<SlotId, ImageBitmap>()
  let saveSnapshotQueue: Promise<void> = Promise.resolve()
  let saveWriteQueue: Promise<void> = Promise.resolve()
  let saveMetasReady: Promise<void> = Promise.resolve()
  let saveMetasInitialized = false
  let committedSavedTimes = 0
  let lastGameThumb: Blob | undefined // 开菜单时抓的干净游戏帧(菜单内存档的缩略图源)
  let toast: { text: string; until: number } | undefined // 快速存读短提示
  const MAP_NAME = project.manifest.name

  function showToast(text: string): void {
    toast = { text, until: performance.now() + 1500 }
  }

  async function showItemUseResults(
    entries: readonly ItemUseResultEntry[],
    signal: AbortSignal,
  ): Promise<void> {
    await rewardGainQueue.present(entries.map(itemUseResultText), signal)
  }

  /** Domain/world IO adapter: the menu owns operation lifetime and UI restoration. */
  function executeItemUse(request: UseExecutionRequest, signal: AbortSignal) {
    return executeWorldItemUse({
      world,
      targetCharId: request.targetCharId,
      itemId: request.itemId,
      items: project.items,
      poisonDefs: project.poisonsById,
      host: {
        currentWorld: () => world,
        replaceWorld,
        runScript: (ref, signal) =>
          runDetachedScriptChain(signal, (runtime, runSignal) =>
            runWorldItemScript(runtime, canonicalProject.items, request.itemId, ref, {
              signal: runSignal,
            }),
          ),
        runSceneHook: (_hook, signal) => host.teleportOut(signal),
        placeEntityInFront: async (target, state, signal) => {
          signal?.throwIfAborted()
          const step = WALK_STEP[facing]
          const pos = planItemEntityPlacement({
            target,
            currentSceneId: activeScene.scene.id,
            entityIds: new Set(activeScene.scene.entities.map((candidate) => candidate.id)),
            map: activeScene.map,
            partyPos: player.pos,
            step,
          })
          // PAL 0x84 calls PAL_CheckObstacle(..., FALSE, 0): only map geometry
          // participates. Other event objects are deliberately ignored here.
          if (!pos) return false
          commitItemEntityPlacement(canonicalScript, target, state, pos)
          syncRuntimeScriptScratch(target.scene)
          applyWorldEntityGatesToScene()
          if (target.scene === activeScene.scene.id) {
            applyWorldEntityPositionToScene(target.entity)
            // An item may be the write that finally opens entityState after a lifecycle hide.
            // Consume lifecycle restart markers through the same effective-gate path as scripts.
            maybeResumeLifecycleHiddenMotion(target.entity)
          }
          return true
        },
      },
      signal,
    })
  }

  /** 读 metas + 解码缩略图(开界面/存档后刷新)。 */
  async function refreshSaveMetas(): Promise<void> {
    const nextMetas = await saveStore.listMeta()
    const nextThumbs = new Map<SlotId, ImageBitmap>()
    // 读完一轮再交给绘制端。失败时只清本轮暂存，已发布的其它槽继续使用。
    try {
      for (const { slotId } of nextMetas) {
        const blob = await saveStore.getThumb(slotId)
        if (blob) nextThumbs.set(slotId, await createImageBitmap(blob))
      }
    } catch (error) {
      for (const thumb of nextThumbs.values()) thumb.close()
      throw error
    }
    saveMetas = nextMetas
    for (const thumb of saveThumbs.values()) thumb.close()
    saveThumbs = nextThumbs
    committedSavedTimes = Math.max(
      committedSavedTimes,
      ...nextMetas.map((meta) => meta.savedTimes ?? 0),
    )
    saveMetasInitialized = true
  }

  function captureSceneRuntime(captured: WorldState): SceneRuntimeState {
    const saved: SceneRuntimeState = {
      entities: {},
      automatic: {},
      chaseClaims: [],
      actions: entityActions.capture({
        includeCompleted: (entity, binding, signal, owner) => {
          const action = signal ? automaticActions.get(signal) : undefined
          if (action)
            return (
              action.awaited &&
              action.target === entity &&
              action.binding.sprite === binding.sprite &&
              action.binding.action === binding.action &&
              action.binding.loop === binding.loop &&
              (action.binding.startAtMs ?? 0) === (binding.startAtMs ?? 0)
            )
          // A prepared receipt may be captured again before the restored runner re-enters its leaf.
          return (
            owner !== undefined &&
            savedSceneRuntime(activeScene.scene.id)?.actions.some(
              (value) =>
                value.entity === entity &&
                value.completed?.some(
                  (track) =>
                    track.owner === owner &&
                    track.binding.sprite === binding.sprite &&
                    track.binding.action === binding.action &&
                    track.binding.loop === binding.loop &&
                    (track.binding.startAtMs ?? 0) === (binding.startAtMs ?? 0),
                ),
            ) === true
          )
        },
      }),
    }
    // Capture the in-flight position into the supplied world at this synchronous boundary.
    // The caller supplies a save copy or commits the position to the live world on scene exit.
    if (activeScene.scene.entities.length > 0) {
      captured.script ??= emptyWorldScriptState()
      captured.script.entityPos ??= {}
      const positions = captured.script.entityPos
      const sceneId = activeScene.scene.id
      const poses = new Map<string, SceneRuntimeState['entities'][string]>()
      for (const entity of activeScene.scene.entities) {
        writeSceneEntityValue(positions, { scene: sceneId, entity: entity.id }, entity.pos)
        const fixedFrame = worldPresentation.entityFrame(entity.id)
        poses.set(entity.id, {
          ...(entity.facing !== undefined ? { facing: entity.facing } : {}),
          ...(fixedFrame !== undefined ? { fixedFrame } : {}),
          motion: motion.captureEntity(entity.id),
        })
      }
      saved.entities = Object.fromEntries(poses)
    }
    // Entity IDs can be any non-blank string. Build own keys just as for saved poses.
    const behaviors = readOwnEntry(captured.script?.behaviors.entities, activeScene.scene.id)
    const automatic = new Map<string, SceneRuntimeState['automatic'][string]>()
    for (const [id, behavior] of Object.entries(behaviors ?? {})) {
      const cursor = behavior.auto?.cursor
      if (!cursor) continue
      const activation = autoActivations.get(id)
      const wait = activation ? automaticWaits.get(activation.controller.signal) : undefined
      const remaining = wait
        ? {
            kind: wait.kind,
            durationMs: wait.durationMs,
            remainingMs: wait.timer.remainingMs,
          }
        : restoredWaits.get(id)
      automatic.set(id, {
        cursor: structuredClone(cursor),
        ...(remaining ? { wait: { ...remaining } } : {}),
      })
    }
    saved.automatic = Object.fromEntries(automatic)
    for (const [entityId, pending] of pendingChaseTerminal) {
      if (pending.source !== 'auto' || !hasLivePendingChaseTerminal(entityId)) continue
      const ownerId = pending.activationOwnerId
      if (!ownerId) continue
      const behavior = automatic.get(ownerId)?.cursor.behavior
      if (!behavior) continue
      saved.chaseClaims.push({
        owner: { scene: activeScene.scene.id, entity: ownerId },
        target: { scene: activeScene.scene.id, entity: entityId },
        behavior,
      })
    }
    return saved
  }

  function captureCurrentSavePayload(): StoredSavePayload {
    const position = {
      sceneId: activeScene.scene.id,
      pos: structuredClone(player.pos),
      facing,
    }
    const captured = currentWorldSnapshot()
    const scenes = structuredClone(sceneRuntimeStates)
    scenes[activeScene.scene.id] = captureSceneRuntime(captured)
    const payload = buildCurrentSavePayload(captured, position, inputProject.manifest.id, scenes)
    // A following party cannot be reconstructed from a leader's facing at a
    // corner. Preserve the actual departures, including a newly joined party.
    if (captured.party.length > 1 && trail.length && authority.get('party')?.kind !== 'mount') {
      payload.formation = {
        trail: structuredClone(trail),
        frozen: structuredClone(Array.from(followerFrozen, (f) => f ?? null)),
      }
    }
    return payload
  }

  /** 槽保存与DEV检查点共用同一安全快照队列；存储/缩略图I/O不持有barrier。 */
  function enqueueSaveSnapshot<T>(
    capture: () => T extends PromiseLike<unknown> ? never : T,
  ): Promise<T> {
    const snapshot = saveSnapshotQueue.then(() =>
      expectDefined(scriptRuntime).withSaveBarrier<T>(capture),
    )
    saveSnapshotQueue = snapshot.then(
      () => undefined,
      () => undefined,
    )
    return snapshot
  }

  function doSave(slotId: SlotId, thumb: Blob | Promise<Blob>): Promise<void> {
    const thumbReady = Promise.resolve(thumb)
    // 写队列可能仍在等待前一笔事务；立刻挂 rejection handler，避免缩略图先失败时冒出
    // unhandledrejection。scheduled 后续仍 await 原 promise，并把失败交还本次调用方。
    void thumbReady.catch(() => undefined)
    const snapshot = enqueueSaveSnapshot(() =>
      structuredClone({
        meta: buildMeta(
          slotId,
          world,
          MAP_NAME,
          (c) => lookupText(`name.${c.template}`, project.locale),
          Date.now(),
        ),
        payload: captureCurrentSavePayload(),
      }),
    )

    const scheduled = saveWriteQueue.then(async () => {
      const prepared = await snapshot
      await saveMetasReady
      if (!saveMetasInitialized) {
        const persisted = await saveStore.listMeta()
        committedSavedTimes = Math.max(
          committedSavedTimes,
          ...persisted.map((meta) => meta.savedTimes ?? 0),
        )
        saveMetasInitialized = true
      }
      // wSavedTimes 跨槽单调计数；只在三 store 原子事务成功后推进，失败不消费编号。
      const savedTimes = committedSavedTimes + 1
      const meta = { ...prepared.meta, savedTimes }
      const capturedThumb = await thumbReady
      await saveStore.putSlot(meta, prepared.payload, capturedThumb)
      committedSavedTimes = savedTimes
      try {
        await refreshSaveMetas()
      } catch (error) {
        // 三 store 已提交即视为存档成功；浏览缓存失败只降级当前 UI，不反报“存档失败”。
        console.warn('[save] 存档已写入，但浏览缓存刷新失败:', error)
        saveMetas = [...saveMetas.filter((entry) => entry.slotId !== slotId), structuredClone(meta)]
        saveThumbs.get(slotId)?.close()
        saveThumbs.delete(slotId)
        try {
          saveThumbs.set(slotId, await createImageBitmap(capturedThumb))
        } catch {
          // 缩略图解码失败不影响 payload/meta 的成功提交。
        }
      }
    })
    // auto/quick/manual 写入保持请求顺序；每个调用方仍收到自己的失败，不让一次失败毒死队尾。
    saveWriteQueue = scheduled.catch(() => undefined)
    return scheduled
  }

  function reportSaveFailure(error: unknown): void {
    console.error('[save] 存档失败:', error)
    showToast('存档失败')
  }

  function payloadBelongsToProject(
    p: Pick<StoredSavePayload, 'projectId'>,
    where: string,
  ): boolean {
    if (p.projectId !== project.manifest.id) {
      console.warn(
        `[save] ${where} 属工程 "${p.projectId}",与当前 "${project.manifest.id}" 不匹配,拒绝读档`,
      )
      return false
    }
    return true
  }

  async function normalizeStoredPayload(
    raw: StoredSavePayload,
    signal?: AbortSignal,
    origin?: { scenes: unknown; enter?: EnterCheckpoint },
  ): Promise<StoredSavePayload> {
    const resolver = await preflightCurrentSave({
      manifest: inputProject.manifest,
      payload: raw,
    })
    const normalized = normalizeCurrentSave(raw, resolver, await getLifecycleReferences())
    const checkpoint = origin
      ? await verifyCheckpointSource(canonicalProject, canonicalScenes, normalized, origin.scenes)
      : undefined
    const runtime = checkpoint?.preflight ?? expectDefined(scriptRuntime)
    const continuationSignal = signal ?? new AbortController().signal
    await runtime.validateAutomaticContinuations(
      normalized.world,
      continuationSignal,
      readOwnEntry(normalized.sceneRuntime, normalized.position.sceneId)?.chaseClaims ?? [],
      normalized.position.sceneId,
    )
    for (const [sceneId, scene] of Object.entries(normalized.sceneRuntime)) {
      if (sceneId !== normalized.position.sceneId)
        await runtime.validateAutomaticContinuations(
          normalized.world,
          continuationSignal,
          scene.chaseClaims,
          sceneId,
        )
      await runtime.validateSceneRuntimeContinuations(
        normalized.world,
        continuationSignal,
        sceneId,
        scene,
      )
      if (scene.actions.length > 0) {
        const def = runtimeSceneView(
          await sceneResources.canonical(sceneId),
          normalized.world.script ?? emptyWorldScriptState(),
        )
        const sprites = new Map<string, SpriteDef>()
        await Promise.all(
          scene.actions.map(async (action) => {
            const entity = def.entities.find((value) => value.id === action.entity)
            if (!entity) throw new Error(`scene runtime action: ${sceneId}/${action.entity} 不存在`)
            const sprite = requireSpriteDef(
              resolveEntitySpriteId(entity, project.actorsById),
              `scene runtime ${sceneId}/${entity.id}`,
            )
            await spriteCache.load(project.assetResolver, sprite.asset)
            sprites.set(entity.id, sprite)
          }),
        )
        prepareSceneActions(def, sprites, scene)
      }
    }
    if (origin && checkpoint) origin.enter = checkpoint.enter
    return normalized
  }

  /** 已归一化 payload 的统一恢复事务；槽读档与 E2E 文件恢复必须共路。 */
  async function restorePayload(
    payload: StoredSavePayload,
    token: number,
    where: string,
    signal?: AbortSignal,
    reveal?: 'fade-in',
    enter?: EnterCheckpoint,
  ): Promise<boolean> {
    assertRunnerActive(signal, `${where} 的 runner 已取消`)
    if (!payloadBelongsToProject(payload, where)) return false
    const candidate = structuredClone(payload.world)
    candidate.script ??= emptyWorldScriptState()
    candidate.entityLifecycles ??= {}
    if (!candidate.party[0]) {
      showToast(`${where}: 存档队伍为空`)
      return false
    }
    // 读档解毒(原版真值:毒/定时状态/装备临时抗性在 GLOBALVARS 不入 SAVEDGAME → 读档即净身;
    // reforge 全量 world 入档,故读回后主动清 runtime-only 三件)
    clearRestoredWorldActorConditions(candidate)
    // 同场景也走 switchScene:场景实体运行时已被演出污染(位置/触发),读档必须回
    // def 初态再由 applyWorldToScene 重放世界态(X1;getSceneDef 已返回 pristine 拷贝)。
    let plan: SceneSwitchPlan
    let restoreActions: (() => void) | undefined
    try {
      plan = await scriptWorkIO(
        prepareSceneSwitch(
          payload.position.sceneId,
          candidate,
          { pos: payload.position.pos, facing: payload.position.facing },
          false,
          candidate.script,
        ),
        signal,
      )
      assertRunnerActive(signal, `${where} 的 runner 已取消`)
      loadIntent.assertCurrent(token, `${where} 已被更新读档请求取代`)
      assertSceneSwitchPlanCurrent(plan, candidate)
      restoreActions = prepareSceneActions(
        plan.def,
        plan.entityDefs,
        payload.sceneRuntime[plan.sceneId],
      )
    } catch (error) {
      if (isAbortError(error)) {
        if (signal?.aborted) throw error
        return false
      }
      console.warn(`[save] ${where} 场景预检失败:`, error)
      if (!loadIntent.isCurrent(token)) return false
      showToast(error instanceof Error ? error.message : '存档场景无法读取')
      return false
    }

    // 从这里开始没有 await：强停旧演出、world 与 scene 在同一个任务中同步提交。
    assertRunnerActive(signal, `${where} 的 runner 已取消`)
    const music = resolveRestoredMusic(candidate.audio?.currentMusic, plan.def.music)
    stopAutoRunners(false)
    abortScript()
    replaceWorld(candidate)
    sceneRuntimeStates = structuredClone(payload.sceneRuntime)
    enter?.(world, sceneRuntimeStates)
    screenShake.start(0, 4)
    const restored = ['sys:partyLayer', 'sys:screenWave', 'sys:waveProgression'].map((key) => ({
      key,
      value: canonicalScript.vars[key],
    }))
    const arrival = canonicalScript.vars['sys:arrivalGesture']
    commitSceneSwitch(plan, world, false, restoreActions, structuredClone(payload.formation))
    if (typeof arrival === 'number' && Number.isInteger(arrival) && arrival > 0)
      presentArrivalPose(arrival)
    for (const { key, value } of restored) {
      if (value !== undefined) canonicalScript.vars[key] = value
    }
    syncRuntimeScriptScratch(activeScene.scene.id)
    refreshCurrentCanonicalBindings()
    syncAmbience() // W6:读档瞬时还原氛围(夜档回夜;旧档缺省昼),不播过渡
    applyWorldToScene() // 实体隐现/挡路按存档世界态重放(读档不重跑 onEnter,对齐原版)
    world.audio ??= {}
    if (music.currentMusic === undefined) delete world.audio.currentMusic
    else world.audio.currentMusic = music.currentMusic
    if (music.action === 'stop') bgm.stop()
    else bgm.play(expectDefined(music.currentMusic))
    if (reveal === 'fade-in') loadReveal = {}
    startAutoRunners()
    return true
  }

  /** doLoad 的结果态：absent=槽空；rejected=损坏/工程不符/被更新请求取代（失败提示已由具体分支显示或归新请求）；loaded=恢复成功。 */
  type LoadOutcome = 'loaded' | 'absent' | 'rejected'
  async function doLoad(
    slotId: SlotId,
    signal?: AbortSignal,
    reveal?: 'fade-in',
  ): Promise<LoadOutcome> {
    assertRunnerActive(signal, `存档槽 ${slotId} 的 runner 已取消`)
    const token = loadIntent.begin()
    let raw: StoredSavePayload | null
    try {
      raw = await awaitRunner(
        saveStore.getPayload(slotId),
        signal,
        `存档槽 ${slotId} 的 runner 已取消`,
      )
    } catch (err) {
      // 存储读取失败（IndexedDB 异常等）与“无存档”不同：保留 AbortError 协议，其余给稳定反馈。
      if (isAbortError(err) || signal?.aborted) throw err
      console.warn(`[save] 槽 ${slotId} 读取失败:`, err)
      if (!loadIntent.isCurrent(token)) return 'rejected'
      showToast(`存档槽 ${slotId} 读取失败`)
      return 'rejected'
    }
    assertRunnerActive(signal, `存档槽 ${slotId} 的 runner 已取消`)
    if (!loadIntent.isCurrent(token)) return 'rejected'
    if (!raw) return 'absent'
    const where = `存档槽 ${slotId}`
    // 工程身份先于当前工程专属的 portrait/follower 映射，错误必须稳定指向 projectId。
    if (!payloadBelongsToProject(raw, where)) {
      showToast(`${where} 属于其他工程，已拒绝读取`)
      return 'rejected'
    }
    let p: StoredSavePayload
    try {
      p = await scriptWorkIO(normalizeStoredPayload(raw, signal), signal)
    } catch (err) {
      // 只有调用者取消才结束脚本。存档自身的校验错误仍归当前读档请求。
      assertRunnerActive(signal, `存档槽 ${slotId} 的 runner 已取消`)
      console.warn(`[save] 槽 ${slotId} 归一化拒绝:`, err)
      if (!loadIntent.isCurrent(token)) return 'rejected'
      showToast(
        err instanceof CurrentSaveStructureError
          ? err.shortMessage
          : err instanceof Error
            ? err.message
            : '存档无法读取',
      )
      return 'rejected'
    }
    return (await restorePayload(p, token, where, signal, reveal)) ? 'loaded' : 'rejected'
  }

  async function quickSave(): Promise<void> {
    await doSave('quick', captureThumbnail(canvas))
    showToast('已快速存档')
  }
  async function quickLoad(): Promise<void> {
    // rejected 时具体失败提示已由 doLoad 分支显示，不用「无快速存档」覆盖损坏/队伍为空等原因。
    const outcome = await doLoad('quick')
    if (outcome === 'loaded') showToast('已读取快速存档')
    else if (outcome === 'absent') showToast('无快速存档')
  }

  /** 浏览界面写槽:菜单内 canvas 是菜单画面 → 用开菜单时抓的干净帧;存完刷新浏览显示。 */
  async function browserWrite(slotId: SlotId): Promise<void> {
    const thumb = lastGameThumb ?? captureThumbnail(canvas)
    await doSave(slotId, thumb)
    lastSaveSlot = slotId // bCurrentSaveSlot(uigame.c:718 存档选槽即记)
    menus.refreshSaveBrowser(saveMetas)
  }
  /** 浏览界面读槽:成功 → 关菜单回大世界。 */
  async function browserLoad(slotId: SlotId): Promise<void> {
    if ((await doLoad(slotId, undefined, 'fade-in')) === 'loaded') {
      lastSaveSlot = slotId
      menus.close()
    }
  }

  function drawFadeCurtain(): void {
    drawScriptFade(ctx, fadeDriver.value, fadeCurtain, fadeDirection)
  }

  function drawPaletteFade(alpha: number, direction: 'out' | 'in'): void {
    if (direction === 'in' && alpha <= 0) return
    // PAL scales each palette entry by a step in 0..60 over 64, then restores the full scene palette.
    const shade = 1 - Math.trunc(60 * (1 - alpha)) / 64
    ctx.save()
    ctx.globalAlpha = shade
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.restore()
  }

  /**
   * 主呈现栈：World Layer → Cinematic Layer(RNG)→ fade → UI Layer → 输出特效(dither)。
   * RNG 是不透明的中间层，不改写/暂停世界渲染；对话始终由 UI Layer 最后叠加。
   */
  function drawDialogue(): void {
    if (!dialogBox.needsRender) return
    ctx.save()
    ctx.scale(WORLD_SCALE, WORLD_SCALE)
    ctx.imageSmoothingEnabled = false
    dialogBox.render(performance.now())
    ctx.restore()
  }

  function render(frameAt: number): void {
    worldOutputComposed = false
    // The next actual paint supersedes a just-confirmed dialogue's canvas.
    preserveClosedDialogFrame = false
    const scriptConfirm = scriptConfirmModal.view
    if (scriptConfirm) {
      ctx.putImageData(scriptConfirm.frame, 0, 0)
      ctx.save()
      ctx.scale(WORLD_SCALE, WORLD_SCALE)
      ctx.imageSmoothingEnabled = false
      drawConfirmBox(
        ctx,
        menuAssets.scroll,
        {
          leftText: lookupText('menu.system.no', project.locale),
          rightText: lookupText('menu.system.yes', project.locale),
          rightSelected: scriptConfirm.selectedYes,
        },
        glyphs,
        performance.now(),
      )
      ctx.restore()
      scriptConfirmModal.presented()
      return
    }
    const showingGameOver = gameOverPresentation.draw(ctx, frames.now)
    const onBlackMatte = ownedBlackMatte()
    let cinematicLayerDrawn = false
    if (!showingGameOver) {
      // SceneEntry Prepare 从 preflight 起冻结上一张完整 presented frame。fade-out 也在这张
      // 冻结帧上加幕布；目标世界可在背后切换/准备，直到 reveal 原子提交。
      const heldFrame = sceneEntrySession.heldFrame ?? fadingSourceFrame
      if (heldFrame) {
        ctx.putImageData(heldFrame, 0, 0)
        drawFadeCurtain()
        syncDitherDebugDataset()
        return
      }
      if (victoryFrame && !victoryFrame.signal.aborted) {
        const returning = victoryFrame.returning
        if (!returning?.revealingWorld) {
          ctx.putImageData(victoryFrame.frame, 0, 0)
          // fadeFromVictory freezes the fully composited canvas, including any last notice.
          if (returning) drawPaletteFade(returning.fade.advance(frames.now), 'out')
          else {
            drawDialogue()
            compositeAmbienceTint(ctx, victoryFrame.tint, canvas.width, canvas.height)
          }
          return
        }
      }
      presentedBattleFrame = false
      updateCamera() // 相机跟随玩家
      // trail 只在真实 player position commit 点推进；render 必须保持纯读，尤其 sidestep 的
      // 离格方向与 visual facing 不同，不能在这里用当前 facing 猜测。
      deriveFollowers()
      // Mounted travel updates steering and trail without replacing a leader's authored pose.
      const renderedFacing =
        authority.get('party')?.kind === 'mount' && authoredPartyFacing?.owner === runner
          ? authoredPartyFacing.facing
          : facing
      const partyLayer = canonicalScript.vars['sys:partyLayer'] ?? 0
      const touchTurn = visibleTouchTurn
      const landedStep =
        touchTurn &&
        touchTurn.signal === scriptAbort?.signal &&
        !touchTurn.signal.aborted &&
        touchTurn.sceneSession === currentMotionSceneSessionId()
          ? touchTurn.step
          : undefined
      const awareness = world.hostileAwareness
      const repelWalkPhase =
        awareness?.rangeMultiplier === 0 && awareness.remainingMs > 0
          ? -Math.ceil(awareness.remainingMs / STEP_MS)
          : undefined
      const { partyPan } = cameraSession
      const sprites = worldPresentation.sprites({
        entities: activeScene.scene.entities,
        visible: (entity) => entityLifecycleGates(entity).visible,
        entitySprite: (id) => activeScene.entitySpriteDefs.get(id),
        loadedSprite: (definition) => spriteCache.get(project.assetResolver, definition.asset),
        // User choice: a taken automatic walk draws idle while its phase is retained for release.
        entityGait: (id) =>
          motion.gaitOwner(id)?.source === 'auto' && authority.has(id)
            ? undefined
            : motion.gaitPhase(id),
        entityGaitSource: (id) => motion.gaitOwner(id)?.source,
        entityExplicitAnimation: (id) => motion.explicitAnimation(id),
        entityActionFrame: (id) => entityActions.frame(id),
        entityIdleWalkPhase: (entity) =>
          repelWalkPhase !== undefined &&
          entity.hostile?.chase &&
          !pendingChaseTerminal.has(entity.id) &&
          hostileControlAvailable(entity)
            ? repelWalkPhase
            : undefined,
        entityLayer: (id) => readOwnEntry(runtimeScript.entityLayer, id),
        party: world.party,
        partyVisual,
        player: {
          pos: partyPan.project(player.pos),
          facing: renderedFacing,
          walking: walking || landedStep !== undefined,
          stepFrame: landedStep?.stepFrame ?? stepFrame,
          layer: partyLayer,
        },
        followers: partyPan.active
          ? followerPos.map((f) => f && { ...f, pos: partyPan.project(f.pos) })
          : followerPos,
        extraFollowerSpriteIds: runtimeScript.followers ?? [],
        extraFollowerPosition: (slot) => {
          const entry = guestTrailEntry(trail, slot)
          return entry && { pos: partyPan.project(entry.pos), facing: entry.dir }
        },
        spriteById: (id) => project.spritesById[id],
        now: () => performance.now(),
      })
      worldPresentation.renderWorld({
        scene: activeScene,
        camera,
        sprites,
        vars: runtimeScript.vars,
        advanceWaveFrame: motion.worldTicksThisFrame > 0,
      })
      // debug 碰撞叠加层(reforge 自己的 dev 拐杖;非编辑器叠加层)—— 在底图之上、独立变换块。
      if (debugLayers.collision || debugLayers.triggers) {
        ctx.save()
        ctx.scale(WORLD_SCALE, WORLD_SCALE)
        ctx.imageSmoothingEnabled = false
        drawCollisionOverlay()
        ctx.restore()
      }
      // Presentation Pass 2:Cinematic Layer(RNG)。不活动时 World Layer 原样可见。
      cinematicLayerDrawn = drawCinematicLayer()
      // Presentation Pass 3:fade 遮罩；Presentation Pass 4 的对话/菜单仍在它之上。
      drawFadeCurtain()
      // A held black matte isolates the narration from the hidden world's ambient color.
      if (onBlackMatte && !cinematicLayerDrawn) applyAmbienceTint()
      // 商店/当铺(openShop;320 逻辑坐标 ×WORLD_SCALE,同菜单)
      if (shop) {
        ctx.save()
        ctx.scale(WORLD_SCALE, WORLD_SCALE)
        ctx.imageSmoothingEnabled = false
        drawShop(ctx, shop.ui, world, project.items, menuAssets, glyphs, performance.now(), {
          no: lookupText('menu.system.no', project.locale),
          yes: lookupText('menu.system.yes', project.locale),
        })
        ctx.restore()
      }
    }
    // 对话框(UI)同样在 320 逻辑坐标画 + ×WORLD_SCALE 放大:POS 常量、字模 drawImage、
    // 折行 usable 全是 320 系,scale 后统一 ×4 —— 字模点阵整数倍放大锐利、版面比例不变(D16)。
    // Dialogue uses 320 logical pixels and the same integer scale as the world.
    if (!showingGameOver) presentedWorldDialogue = dialogBox.visible
    if (dialogBox.visible) {
      ctx.save()
      ctx.scale(WORLD_SCALE, WORLD_SCALE)
      ctx.imageSmoothingEnabled = false
      dialogBox.render(performance.now())
      ctx.restore()
    }
    if (showingGameOver) return
    // 菜单(UI,最上层)同样 320 逻辑坐标 + ×4 高清(D17)
    if (menus.active) {
      const {
        menu,
        magicMenu,
        equipMenu,
        useMenu,
        systemMenu,
        saveBrowser,
        statusIdx,
        overwriteYes,
      } = menus.view
      ctx.save()
      ctx.scale(WORLD_SCALE, WORLD_SCALE)
      ctx.imageSmoothingEnabled = false
      if (saveBrowser.active) {
        // 存档浏览界面 = 隐藏整个菜单,卷轴横向铺满全宽
        drawSaveBrowser(
          ctx,
          saveBrowser,
          menuAssets,
          glyphs,
          performance.now(),
          project.locale,
          saveThumbs,
          overwriteYes,
        )
      } else if (menu.openPanel === 'magic') {
        drawMagicMenu(ctx, magicMenu, world, menuAssets, glyphs, performance.now(), {
          faceFor: (template) => {
            const asset = project.actorsById[template]?.face
            return asset ? faceImages.get(asset) : undefined
          },
          nameFor: (tpl) => lookupText(`name.${tpl}`, project.locale),
        })
      } else if (menu.openPanel === 'equip') {
        drawEquipMenu(
          ctx,
          equipMenu,
          world,
          menuAssets,
          glyphs,
          performance.now(),
          project.locale,
          project.items,
          itemEquipDescribeCtx,
        )
      } else if (menu.openPanel === 'use') {
        drawUseMenu(
          ctx,
          useMenu,
          world,
          menuAssets,
          glyphs,
          performance.now(),
          project.locale,
          project.items,
          itemEquipDescribeCtx,
        )
      } else {
        // 级联(主菜单常驻;status 全屏分流在 render 内)。系统菜单 = 叠在主菜单级联上的子层。
        menuBox.render(ctx, menu, world, performance.now(), statusIdx)
        if (menu.openPanel === 'system') {
          drawSystemMenu(ctx, systemMenu, menuAssets, glyphs, performance.now(), project.locale)
        }
      }
      ctx.restore()
    }
    const rewardGain = rewardGainQueue.current
    if (rewardGain) {
      ctx.save()
      ctx.scale(WORLD_SCALE, WORLD_SCALE)
      ctx.imageSmoothingEnabled = false
      drawRewardGainLine(ctx, menuAssets, glyphs, rewardGain.text, 96)
      ctx.restore()
    }
    // 快速存读短提示(置顶,~1.5s)
    if (toast && performance.now() < toast.until) {
      ctx.save()
      ctx.scale(WORLD_SCALE, WORLD_SCALE)
      ctx.imageSmoothingEnabled = false
      renderSpans(ctx, [{ text: toast.text }], 120, 6, {
        glyphs,
        shadow: true,
        forceRgba: [231, 223, 195],
      })
      ctx.restore()
    }
    // 普通场景沿用环境全帧配色。RNG 和持黑期间的 UI 有独立呈现色。
    if (!onBlackMatte && !cinematicLayerDrawn) applyAmbienceTint()
    // 0x73 是壳层整屏输出特效，必须放在氛围滤镜之后：backup 来自上一张最终 canvas，
    // target 也取本帧最终 canvas，避免夜景旧像素被重复 multiply。首帧强制 pr=0。
    const dither = ditherTransition.active
    if (dither) {
      let pr = 0
      const isZeroFrame = !dither.target
      if (!dither.target) {
        dither.target = ctx.getImageData(0, 0, canvas.width, canvas.height)
        dither.output = new ImageData(
          dither.backup.data.slice(),
          dither.backup.width,
          dither.backup.height,
        )
        const prepareStartedAt = performance.now()
        dither.plan = buildDitherPalettePlan(
          dither.backup.data,
          dither.target.data,
          activeScene.palette.colors,
          canvas.width * canvas.height,
        )
        dither.prepareMs = performance.now() - prepareStartedAt
        // 索引计划预计算期间屏幕仍保持 backup；从计算完成后起算，不吞掉首趟错相替换。
        dither.startedAt = performance.now()
      } else {
        pr =
          dither.durationMs <= 0
            ? 1
            : Math.max(
                0,
                Math.min(
                  1,
                  (performance.now() - expectDefined(dither.startedAt)) / dither.durationMs,
                ),
              )
      }
      const elapsedStep = Math.floor(pr * DITHER_TOTAL_STEPS)
      const step = ditherStepForDraw(elapsedStep, dither.durationMs, dither.lastStep)
      if (dither.plan && dither.output && dither.lastStep !== step) {
        const newSteps = step - Math.max(0, dither.lastStep)
        applyDitherPaletteTransition(
          dither.backup.data,
          dither.target.data,
          dither.output.data,
          step,
          canvas.width * canvas.height,
          dither.plan,
          { width: canvas.width, pixelScale: WORLD_SCALE, previousStep: dither.lastStep },
        )
        if (newSteps > 0) screenShake.advance(newSteps)
        dither.lastStep = step
      }
      if (dither.output) ctx.putImageData(dither.output, 0, 0)
      if (import.meta.env.DEV && isZeroFrame) {
        const shown = ctx.getImageData(0, 0, canvas.width, canvas.height).data
        const equals = (a: Uint8ClampedArray, b: Uint8ClampedArray): boolean => {
          if (a.length !== b.length) return false
          for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
          return true
        }
        ditherZeroFrameMatchesBackup = equals(shown, dither.backup.data)
        ditherZeroFrameDiffersFromTarget = !equals(shown, dither.target.data)
      }
    } else if (!cinematicLayerDrawn) {
      screenShake.advanceWorld(motion.worldTicksThisFrame > 0)
    }
    // Shift the blended output as a whole. Step zero already contains the previous display.
    const frozenOutput = cinematicLayerDrawn && frameAnimationPresentation.showingCapturedOutput
    if (!frozenOutput && (!dither || dither.lastStep > 0)) {
      screenShake.apply(ctx, WORLD_SCALE)
    }
    if (dither?.lastStep === DITHER_TOTAL_STEPS) {
      screenShake.clearOffset()
      ditherTransition.finish()
    }
    const returning = victoryFrame?.returning
    if (returning?.revealingWorld && !victoryFrame?.signal.aborted) {
      // The first frame of the new endpoint is actually drawn under an opaque curtain.
      returning.worldStartedAt ??= frames.now
      const alpha = Math.max(0, 1 - (frames.now - returning.worldStartedAt) / paletteFadeMs)
      drawPaletteFade(alpha, 'in')
      const finishFrame = returning.finishFrame
      if (alpha === 0 && finishFrame) {
        delete returning.finishFrame
        finishFrame()
      }
    }
    if (loadReveal) {
      // Use the presentation frame timestamp while the restored world's gameplay clock is held.
      loadReveal.fadeAt ??= frameAt + loadBlackMs
      const elapsed = Math.max(0, frameAt - loadReveal.fadeAt)
      const alpha = Math.max(0, 1 - elapsed / paletteFadeMs)
      drawPaletteFade(alpha, 'in')
      if (alpha === 0) {
        loadReveal = undefined
        startAutoRunners()
      }
    }
    syncDitherDebugDataset()
    worldOutputComposed = true
  }

  /** 调试层（将来可移入编辑器）：iso 菱形网格 + 每站立点 isBlocked(绿走/红禁) + 玩家脚点。 */
  function drawCollisionOverlay(): void {
    ctx.save()
    // iso 菱形网格（h=0 地格，中心 = col*32,row*16）
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'
    ctx.lineWidth = 1
    for (let r = activeScene.room.row; r <= activeScene.room.row + activeScene.room.rows; r++) {
      for (let c = activeScene.room.col; c <= activeScene.room.col + activeScene.room.cols; c++) {
        const cx = c * TILE_W - camera.x
        const cy = r * TILE_H - camera.y
        ctx.beginPath()
        ctx.moveTo(cx, cy - TILE_H / 2) // 上
        ctx.lineTo(cx + TILE_W / 2, cy) // 右
        ctx.lineTo(cx, cy + TILE_H / 2) // 下
        ctx.lineTo(cx - TILE_W / 2, cy) // 左
        ctx.closePath()
        ctx.stroke()
      }
    }
    // 站立点：isBlocked 判（绿走/红禁），点也正好落在格中心
    for (let r = activeScene.room.row; r < activeScene.room.row + activeScene.room.rows; r++) {
      for (let c = activeScene.room.col; c < activeScene.room.col + activeScene.room.cols; c++) {
        const pts = [
          { x: c * TILE_W, y: r * TILE_H },
          { x: c * TILE_W + TILE_W / 2, y: r * TILE_H + TILE_H / 2 },
        ]
        for (const pt of pts) {
          const g = pixelToGrid(pt.x, pt.y)
          ctx.fillStyle = isBlocked({ col: g.col, row: g.row, height: 0 })
            ? 'rgba(255,40,40,0.95)'
            : 'rgba(50,255,50,0.7)'
          ctx.fillRect(pt.x - camera.x - 1, pt.y - camera.y - 1, 2, 2)
        }
      }
    }
    ctx.fillStyle = '#ffff00' // 玩家脚点
    const ppp = gridToPixel(player.pos)
    ctx.fillRect(ppp.x - camera.x - 2, ppp.y - camera.y - 2, 4, 4)
    // D13-1 触发区叠加层(?debug overlay 开关):实体 trigger 范围框 + 标签;auto 实体标签。
    if (debugLayers.triggers) {
      for (const e of activeScene.scene.entities) {
        const page = e.pages?.[0]
        const t = page?.trigger
        const gates = entityLifecycleGates(e, {
          hasTrigger: true,
          triggerKind: t?.on === 'touch' ? 'touch' : 'manual',
        })
        if (!gates.visible) continue
        if (t && 'on' in t && t.on) {
          const range = Math.max(t.range ?? 0, t.on === 'interact' ? 1 : 0)
          const p = gridToPixel(e.pos)
          const size = TILE_W * (range * 2 + 1)
          ctx.strokeStyle = t.on === 'touch' ? 'rgba(255,170,0,0.9)' : 'rgba(0,200,255,0.9)'
          ctx.strokeRect(p.x - camera.x - size / 2, p.y - camera.y - TILE_H, size, size)
          ctx.fillStyle = 'rgba(255,255,255,0.85)'
          ctx.font = '8px monospace'
          ctx.fillText(`${e.id} [${t.on}]`, p.x - camera.x, p.y - camera.y - TILE_H - 2)
        } else if (page?.auto) {
          const p = gridToPixel(e.pos)
          ctx.fillStyle = 'rgba(180,120,255,0.9)'
          ctx.font = '8px monospace'
          ctx.fillText(`${e.id} [auto]`, p.x - camera.x, p.y - camera.y - TILE_H - 2)
        }
      }
    }
    ctx.restore()
  }

  // Scripted substeps place the follower off the grid. A collidable actor
  // occupies the interior of the half-tile diamond, excluding its boundary.
  const isBlocked = (pos: GridPos): boolean =>
    isBlockedAt(activeScene.map, pos) ||
    activeScene.scene.entities.some(
      (e) => entityLifecycleGates(e).collidable && areEntityPositionsNear(pos, e.pos, 0.5),
    )
  const keyboard = new Keyboard()

  // 调试 / 验证：暴露活动态
  ;(window as unknown as { __reforge?: unknown }).__reforge = {
    player,
    get followerPos() {
      return followerPos // E7 调试:跟随者派生落位(idx 1..)
    },
    // M2c:切场景后 scene/room 会整体重赋 → 必须 getter 活引用(值捕获曾致 dev 传送用错场景坐标)
    get sceneId() {
      return activeScene.scene.id
    },
    get entities() {
      return activeScene.scene.entities
    },
    get room() {
      return activeScene.room
    },
    get dialogue() {
      return dialogBox.active
    },
    get script() {
      return { running: !!runner, world: canonicalScript }
    },
    /** dev:直开一场战斗(M4c 验证/编辑器试打入口)。 */
    startBattle: (enemyTeamId: string) =>
      expectDefined(scriptRuntime).host.startBattle({ enemyTeamId }, new AbortController().signal),
    /** dev:按稳定 AssetId 播过场视频。 */
    playVideo: (asset: string) => host.playVideo(asset),
    /** dev:按稳定 AssetId 播帧动画。 */
    playFrameAnimation: (asset: string, opts?: Parameters<ScriptHost['playFrameAnimation']>[1]) =>
      host.playFrameAnimation(asset, opts),
    clearFrameAnimation: () => host.clearFrameAnimation(),
    get battleLog() {
      return battleHost.active?.debugLog() ?? []
    },
    /** dev:渲染层诊断(fade 卡黑/战斗态排查)。 */
    get renderDebug() {
      return {
        fadeBlack: fadeDriver.value,
        inBattle: !!battleHost.active,
        menuActive: menus.active,
        frameAnimationLayerMode: frameAnimationPresentation.mode,
        frameAnimationLayerVisible: frameAnimationPresentation.visibleFrame !== undefined,
      }
    },
    /** dev:活动战斗队员态快照(护体符/毒携带验证:status.protect / poisons)。无战斗 = []。 */
    get battlePlayers() {
      return battleHost.active?.debugPlayers() ?? []
    },
    /** dev:世界态只读观测(B7a 入账验证:money / party exp/level)。 */
    get world() {
      return world
    },
  }

  /** 当前按下的方向键 → 朝向(后按优先:按住一个再按另一个,新方向立即生效;一阶段同语义)。 */
  const ARROW_TO_FACING: Record<string, Facing> = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
  }
  const ARROW_KEYS = Object.keys(ARROW_TO_FACING)
  function heldDir(): Facing | null {
    const k = keyboard.lastDownOf(ARROW_KEYS)
    return k ? (ARROW_TO_FACING[k] ?? null) : null
  }

  const inputPorts: RuntimeInputPorts = {
    confirm: {
      active: () => scriptConfirmModal.active,
      toggle: () => scriptConfirmModal.toggle(),
      yes: () => scriptConfirmModal.submit(),
      no: () => scriptConfirmModal.submitNo(),
    },
    consumeShop: (pressed) => {
      if (!shop) return false
      const r = shopInput(shop.ui, pressed, world, project.items, replaceWorld)
      if (r === 'close') {
        shop.resolve()
        shop = null
      }
      return true
    },
    consumeReward: (pressed) => handleRewardGainInput(rewardGainQueue, pressed),
    menu: {
      active: () => menus.active,
      input: (pressed) => menus.input(pressed),
      open: () => {
        menus.open()
        // 抓当前干净游戏帧(此刻菜单尚未画)→ 菜单内存档的缩略图源
        void captureThumbnail(canvas)
          .then((b) => {
            lastGameThumb = b
          })
          .catch((error: unknown) => {
            console.warn('[save] 菜单缩略图捕获失败:', error)
          })
      },
    },
    dialogue: {
      active: () => dialogBox.active,
      dismissOnKey: (realNow) => dialogBox.dismissTimedNarration(realNow),
      advance: (realNow) => dialogBox.advance(realNow),
    },
    scriptRunning: () => runner !== null || victoryFrame !== undefined,
    hostileBusy: () => hostileBusy,
    quickSave: () => {
      void quickSave().catch(reportSaveFailure)
    },
    quickLoad: () => {
      void quickLoad().catch((error) => {
        console.warn('[save] 快速读档失败:', error)
        showToast('快速读档失败')
      })
    },
    interact: () => {
      const trig = findTrigger('interact')
      if (trig) fireTrigger(trig)
    },
    changeDebugScene: (pressed) => {
      const ids = project.sceneIds
      const cur = ids.indexOf(activeScene.scene.id)
      const nextId = expectDefined(
        ids[(cur + (pressed.has(']') ? 1 : ids.length - 1)) % ids.length],
      )
      void switchScene(
        nextId,
        undefined,
        () => {
          stopAutoRunners()
          abortScript()
        },
        false,
      )
        .then(() => {
          applyWorldToScene()
          startAutoRunners()
          showToast(`${nextId}(${ids.indexOf(nextId) + 1}/${ids.length})`)
          startSceneEntry()
        })
        .catch((err: unknown) => showToast(`切场景失败: ${String(err).slice(0, 40)}`))
    },
  }
  const framePorts: RuntimeFramePorts = {
    async afterScriptWork(action) {
      let complete = false
      while (!complete) {
        await scriptWork.whenIdle(() => {
          if (yieldingToTrigger.size) {
            // Recheck surviving routines within this same frame. Any work
            // they resume must settle before the actual frame operation.
            yieldingToTrigger.clear()
            autoWakeGate.notify()
          } else {
            complete = true
            action()
          }
        })
      }
    },
    settleMotionContinuations: () => {
      for (const resume of motionContinuations.splice(0)) resume()
      if (motion.worldTicksThisFrame) touchBeatGate.notify()
    },
    activateConfirm: activateScriptConfirm,
    resumeScriptGates: resumeScriptExecutionGates,
    gameplayFrozen: () => scriptConfirmModal.active || loadReveal !== undefined,
    advanceFade: (now) => fadeDriver.advance(now),
    settleClosedDialogue: () => {
      if (!dialogBox.active && scriptDialogResolve) {
        const r = scriptDialogResolve
        scriptDialogResolve = null
        preserveClosedDialogFrame = true
        r()
        // A fade or scene transfer can consume the last paint during this script
        // continuation. The next actual paint or explicit clear invalidates it.
      }
    },
    consumePressed: () => keyboard.consumePressed(),
    tickHostiles,
    advanceMoves,
    deriveMounts,
    advanceLifecycle: advanceLifecycleWorldStepIfEligible,
    advanceEntityActions: (dt) => {
      const sourceExitHeld = sourceExitFadeOwner !== undefined
      // Native contact and source reveal hold actions owned by automatic runners. Base page
      // animations, authored gestures and modern fades keep their normal timing.
      const entryHeld =
        autoRunnersPendingForEntry &&
        sceneEntrySession.active?.targetSceneId === activeScene.scene.id
      entityActions.advance(dt, (id, source, owner) => {
        const entity = activeScene.scene.entities.find((candidate) => candidate.id === id)
        const slot = scriptMotionSlots.get(id)
        // Transport owns coordinates, not the carrier's page/base animation. Its auto script
        // remains paused; ordinary script takes and automatic override owners still pause actions.
        const transporting = slot?.kind === 'move' && slot.preserveFacing
        return (
          sourceExitHeld ||
          battleOwnsScene() ||
          !entity ||
          !entityLifecycleGates(entity).visible ||
          worldPresentation.hasEntityFrame(id) ||
          motion.hasGait(id) ||
          motion.hasExplicitAnimation(id) ||
          (source === 'automatic' &&
            ((owner !== undefined &&
              (autoRunnersGatePending === 'source' || touchOwnsAutoSafePoint())) ||
              entryHeld ||
              (authority.get(id)?.kind === 'script' && !transporting) ||
              (owner !== undefined && authority.get(owner)?.kind === 'script')))
        )
      })
    },
    clearWorldTicks: () => {
      motion.clearWorldTicks()
    },
    presentBattle: (dt, pressed, now) => {
      if (worldBattleEntry) {
        worldBattleEntry.draw(ctx, now)
        return true
      }
      if (!battleHost.active) return false
      battleHost.active.tick(dt, pressed, now)
      battleHost.active.render(ctx, WORLD_SCALE)
      if (battleHost.active.victorySettled) {
        const frame = ctx.getImageData(0, 0, canvas.width, canvas.height)
        victoryBackdrops.set(battleHost.active, frame)
      }
      applyAmbienceTint()
      presentedBattleFrame = true
      return true
    },
    routeInput: (pressed, realNow) => {
      if (!loadReveal) routeRuntimeInput(pressed, realNow, inputPorts)
    },
    presentWorld: (frameAt, reportVisibleWorldPaint) => {
      motion.clearScriptGaitHandoffs()
      const canExposeWorld = canPaintUncoveredWorld()
      runWithPresentationFinalizer(() => render(frameAt), abortScript)
      const entry = sceneEntrySession.active
      if (worldOutputComposed && fadeDriver.value < 1 && entry?.phase === 'revealing')
        lastRevealedEntry = entry.token
      if (canExposeWorld && worldOutputComposed) {
        const launch = nativeTouchLaunch
        if (
          launch?.position === player.pos &&
          launch.facing === facing &&
          launch.stepFrame === stepFrame &&
          launch.walking === walking
        )
          launch.presented = true
        reportVisibleWorldPaint?.()
      }
      touchLandingSceneSession = undefined
      touchLandingStep = undefined
      automaticContactPose = undefined
      scriptedPartyLandingNeedsPaint = false
    },
  }
  let worldMenuPaused = false
  async function tick(t: number): Promise<void> {
    // Item use and save loading can also close the menu asynchronously.
    // Synchronize before the clock charges the next elapsed interval.
    if (worldMenuPaused !== menus.active) {
      worldMenuPaused = menus.active
      syncAutomaticWaits()
    }
    await frames.tick(t, framePorts)
    requestAnimationFrame(tick)
  }
  saveMetasReady = refreshSaveMetas().catch((error: unknown) => {
    console.warn('[save] 初始存档浏览缓存加载失败:', error)
  }) // 预载已有存档 metas + 缩略图(浏览界面首开即有内容)
  const captureRegisteredMotion = (entityId: string, slot: EntityMotionSlot | undefined) =>
    slot
      ? {
          source: slot.source,
          kind: slot.kind,
          commandEpoch: slot.commandEpoch,
          sceneSessionId: slot.sceneSessionId,
          ...(slot.activationOwnerId !== undefined
            ? { activationOwnerId: slot.activationOwnerId }
            : {}),
          ...(slot.activationEpoch !== undefined ? { activationEpoch: slot.activationEpoch } : {}),
          ...('authorityEpochAtEnqueue' in slot && slot.authorityEpochAtEnqueue !== undefined
            ? { authorityEpochAtEnqueue: slot.authorityEpochAtEnqueue }
            : {}),
          pausedByAuthority: slot.source === 'auto' && authority.has(entityId),
        }
      : undefined
  const captureAuthority = (id: string) => {
    const owner = authority.get(id)
    return owner?.kind === 'mount'
      ? { kind: 'mount' as const, parent: owner.parent, dx: owner.dx, dy: owner.dy }
      : { kind: owner?.kind ?? ('world' as const) }
  }
  const captureMotionState = () => {
    const leader = expectDefined(world.party[0])
    return {
      scene: activeScene.scene.id,
      worldTick: motion.worldTick,
      player: {
        id: leader.id,
        template: leader.template,
        pos: { ...player.pos },
        facing,
        walking,
        authority: captureAuthority('party'),
        authorityEpoch: motionRuntime.epoch('party'),
        ...(motion.partyMove
          ? { partyMove: { to: { ...motion.partyMove.to }, speed: motion.partyMove.speed } }
          : {}),
      },
      followers: world.party.slice(1).map((member, offset) => {
        const partyIndex = offset + 1
        const mount = followerAuth.get(partyIndex)
        const current = followerPos[partyIndex]
        return {
          partyIndex,
          id: member.id,
          template: member.template,
          pos: { ...(current?.pos ?? player.pos) },
          facing: current?.facing ?? facing,
          authority: mount ? { ...mount } : { kind: 'follow' as const },
        }
      }),
      extraFollowers: (runtimeScript.followers ?? []).map((spriteId, runtimeSlot) => {
        const derived = guestTrailEntry(trail, runtimeSlot)
        const definition = project.spritesById[spriteId]
        return {
          runtimeSlot,
          spriteId,
          pos: { ...(derived?.pos ?? player.pos) },
          facing: derived?.dir ?? facing,
          authority: { kind: 'follow' as const },
          renderable:
            derived !== undefined &&
            definition !== undefined &&
            spriteCache.get(project.assetResolver, definition.asset) !== undefined,
        }
      }),
      entities: activeScene.scene.entities
        .map((entity) => {
          const scriptMotion = captureRegisteredMotion(entity.id, scriptMotionSlots.get(entity.id))
          const autoMotion = captureRegisteredMotion(entity.id, autoMotionSlots.get(entity.id))
          return {
            id: entity.id,
            pos: { ...entity.pos },
            facing: entity.facing ?? ('down' as const),
            gates: {
              ...entityLifecycleGates(entity, {
                hasAuto: !!entity.pages?.[0]?.auto,
                hasHostile: !!entity.hostile,
              }),
            },
            authority: captureAuthority(entity.id),
            authorityEpoch: motionRuntime.epoch(entity.id),
            ...(scriptMotion ? { scriptMotion } : {}),
            ...(autoMotion ? { autoMotion } : {}),
            gait: motion.gaitPhase(entity.id) ?? null,
          }
        })
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
      pendingTouch: pendingTouchTrigger.pending,
      pendingChase: [...pendingChaseTerminal.keys()].sort(),
      hostileBusy,
      runnerActive: runner !== null,
    }
  }
  function captureRuntimeObservation() {
    return Object.freeze({
      projectId: inputProject.manifest.id,
      sceneId: activeScene.scene.id,
      position: Object.freeze({ ...player.pos }),
      facing,
      dialogue: dialogBox.observe(),
      dialogueSlots: dialogBox.observeSlots(),
      scriptRunning: runner !== null,
      presentationBusy: presentation.busy(),
      menuActive: menus.active,
      battleActive: !!battleHost.active,
      fadeBlack: fadeDriver.value,
      ditherActive: ditherTransition.active !== null,
    })
  }
  if (import.meta.env.DEV) runtimeObservationReady = true
  // e2e checkpoint / D15 motion trace：collision 模式才采样，避免普通 DEV 游戏积累诊断数据。
  if (import.meta.env.DEV) {
    ;(window as unknown as { __tpE2e: unknown }).__tpE2e = {
      dumpSave: (onSnapshot?: () => void) =>
        enqueueSaveSnapshot(() => {
          const payload = captureCurrentSavePayload()
          onSnapshot?.()
          return payload
        }),
      dumpMotionTrace: () => motion.dumpTrace(),
      dumpMotionState: captureMotionState,
      clearMotionTrace: () => {
        motion.clearTrace()
      },
    }
  }
  // Development transfers use the same foreground slot as console commands. The animation
  // frames scheduled by boot must keep running until the destination hook has settled.
  async function transferCheckpoint(scene: string): Promise<void> {
    const controller = new AbortController()
    scriptAbort = controller
    try {
      const coordinates = params.get('e2e-load-pos')?.split(',').map(Number)
      const pos =
        coordinates?.length === 2 && coordinates.every(Number.isFinite)
          ? { col: expectDefined(coordinates[0]), row: expectDefined(coordinates[1]), height: 0 }
          : undefined
      await runDetachedScriptChain(controller.signal, (runtime, signal) =>
        runtime.runCommands(
          [pos ? { kind: 'loadScene', scene, pos } : { kind: 'loadScene', scene }],
          { signal },
        ),
      )
      controller.signal.throwIfAborted()
      checkpointLoad = 'loaded'
    } catch (error) {
      checkpointLoad = 'failed'
      if (!isAbortError(error)) console.warn('[e2e-load] 已恢复存档，但未能切换到指定场景', error)
    } finally {
      if (scriptAbort === controller) scriptAbort = null
    }
  }

  // 普通检查点恢复存档位置。只有开发时显式指定另一场景才追加切图指令。
  const e2eLoadUrl = params.get('e2e-load')
  if (e2eLoadUrl) {
    checkpointLoad = 'loading'
    try {
      const token = loadIntent.begin()
      const raw = (await fetch(e2eLoadUrl).then((r) => r.json())) as StoredSavePayload
      loadIntent.assertCurrent(token, `E2E 存档 ${e2eLoadUrl} 已被更新读档请求取代`)
      const where = `E2E 存档 ${e2eLoadUrl}`
      if (!payloadBelongsToProject(raw, where)) throw new Error(`${where}: projectId 不匹配`)
      const url = import.meta.env.DEV && params.get('e2e-origin')
      const origin: { scenes: unknown; enter?: EnterCheckpoint } | undefined = url
        ? { scenes: await fetch(url).then((r) => r.json()) }
        : undefined
      const payload = await normalizeStoredPayload(raw, undefined, origin)
      if (!(await restorePayload(payload, token, where, undefined, undefined, origin?.enter)))
        throw new Error(`${where}: 恢复事务失败`)
      const e2eLoadScene = params.get('e2e-load-scene')
      if (import.meta.env.DEV && e2eLoadScene && project.sceneIds.includes(e2eLoadScene))
        void transferCheckpoint(e2eLoadScene)
      else checkpointLoad = 'loaded'
      requestAnimationFrame(tick)
      return
    } catch (err) {
      checkpointLoad = 'failed'
      console.warn('[e2e-load] 恢复失败,落回当前已选入口新局:', err)
    }
  }
  // 主菜单「读取进度」开局:doLoad 还原存档世界 + 落存档场景,跳过 onEnter 开场演出 + dev 参数后即入主循环。
  if (bootLoadSlot) {
    // SAVE-PREFLIGHT-1：开局读档顶层兜底——槽空/损坏/工程不符按既有语义落回新局；
    // 未预期异常（存储/提交期错误）也不让 boot 崩溃，同样落回并记录。
    let outcome: 'loaded' | 'absent' | 'rejected'
    try {
      outcome = await doLoad(bootLoadSlot, undefined, 'fade-in')
    } catch (err) {
      console.warn(`[save] 开局读档槽 ${bootLoadSlot} 失败:`, err)
      showToast('开局读档失败，已落回新局')
      outcome = 'rejected'
    }
    if (outcome !== 'loaded') {
      // 读档失败(槽空/归一化拒/工程不符)→ 落回当前已选入口新局:应用世界态 + 跑入口 onEnter。
      applyWorldToScene()
      startAutoRunners()
      startSceneEntry()
    }
    requestAnimationFrame(tick)
    return
  }
  // M3a boot:应用世界脚本态 + 跑入口场景 onEnter(演出/音乐/战场配置)+ auto 巡逻
  applyWorldToScene()
  startAutoRunners()
  // ?battle=<enemyTeamId>:直开一场战斗(编辑器「试打」入口;跳过 onEnter 演出)
  const battleRaw = params.get('battle')
  // ?give=<itemId>:dev 塞道具进背包(验投掷/使用;如 ?give=144 食妖虫)
  const giveParam = params.get('give')
  if (giveParam) {
    const ex = world.inventory.find((x) => x.itemId === giveParam)
    if (ex) ex.count += 5
    else world.inventory.push({ itemId: giveParam, count: 5 })
  }
  // ?field=<战场号>:dev 覆写战场(验屏波/换背景;#32 常驻波 128 最猛)—— 直传参数,不落 world
  const fieldParam = params.get('field')
  const battleParam = battleRaw?.trim() ?? ''
  if (battleParam.length > 0) {
    // ?battle-scene=<场景>:从该场景脚本取此 team 的 startBattle.choreography(遭遇绑定对话;
    // dev 试打默认不带剧情对话,加此参数验证 boss 遭遇台词)
    const choreoScene = params.get('battle-scene')
    const findChoreo = async (): Promise<
      import('@type-pal/content').BattleChoreography[] | undefined
    > => {
      if (!choreoScene) return undefined
      const def = await getCanonicalScene(choreoScene).catch(() => undefined)
      let found: import('@type-pal/content').BattleChoreography[] | undefined
      const visitedScripts = new Set<string>()
      const walk = (o: unknown): void => {
        if (Array.isArray(o)) o.forEach(walk)
        else if (o && typeof o === 'object') {
          const c = o as {
            kind?: string
            enemyTeamId?: string
            choreography?: unknown
            script?: string
          }
          if (c.kind === 'startBattle' && c.enemyTeamId === battleParam && c.choreography)
            found = c.choreography as import('@type-pal/content').BattleChoreography[]
          if (c.kind === 'callScript' && c.script && !visitedScripts.has(c.script)) {
            visitedScripts.add(c.script)
            walk(canonicalProject.sharedScripts[c.script]?.body)
          }
          for (const v of Object.values(o)) walk(v)
        }
      }
      if (def) walk(def)
      return found
    }
    void findChoreo().then((choreography) => {
      const options = {
        ...(fieldParam !== null ? { fieldId: Number(fieldParam) } : {}),
        ...(choreography ? { choreography } : {}),
      }
      const battle = expectDefined(scriptRuntime).host.startBattle(
        { enemyTeamId: battleParam, ...options },
        new AbortController().signal,
      )
      return battle
        .then((r) => showToast(`试打结束:${r}`))
        .catch((error: unknown) => {
          if (!isAbortError(error)) showToast(`试打失败:${String(error).slice(0, 48)}`)
        })
    })
  } else if (spawnPos) {
    // X5 跳转预览(?pos 落点):dev 跳转意图 = 落地即自由,跳过 onEnter 剧情垫
    //   (同一阶段 dev 跳场景语义;onEnter 的队伍瞬移会劫持落点)。要看进场演出 → 不带 pos。
    showToast(`已跳至 ${activeScene.scene.id} (${spawnPos.col},${spawnPos.row}) — onEnter 已跳过`)
  } else {
    startSceneEntry()
  }
  requestAnimationFrame(tick)

  // D13-1:?debug 打开 DEV overlay(K4——动态 import,主包静态链不触及 debug 模块;
  // 生产构建 vite 把 import.meta.env.DEV 换 false + tree-shake 掉本分支)。
  if (import.meta.env.DEV && params.has('debug')) {
    try {
      const { installDebugTools } = await import('./debug-tools.js')
      installDebugTools({
        world: () => world,
        motionState: captureMotionState,
        scene: () => sceneResources.peek(activeScene.scene.id),
        canonicalProject,
        runnerBusy: () => runner !== null,
        dialogBusy: () => dialogBox.active,
        presentationBusy: () => presentation.busy(),
        runDetached: (signal, invoke) => runDetachedScriptChain(signal, invoke),
        startBattleDev,
        buildPresetParty: (actorIds, seedStats) => {
          const built = buildWorld(
            { party: actorIds, money: 0, inventory: [], seedStats },
            project.actorsById,
          )
          return { party: built.party, learnedSkills: built.learnedSkills }
        },
        setParty: (actorIds) => {
          // ?party 语义(内存态,不落档):覆写 world.party + 满血满蓝。
          const built = buildWorld(
            { party: actorIds, money: 0, inventory: [], seedStats: {} },
            project.actorsById,
          )
          authoredPartyFacing = null
          clearArrivalPose()
          worldPresentation.clearPartyPoses()
          world.party = built.party
          for (const [actorId, skillIds] of Object.entries(built.learnedSkills))
            if (world.learnedSkills[actorId] === undefined)
              world.learnedSkills[actorId] = [...skillIds]
          for (const c of world.party) {
            c.hp = c.maxHP
            c.mp = c.maxMP
          }
        },
        grantSkill: (actorId, skillId) => {
          // ?skill 语义(内存态,不落档):临时授技 + MP 拉满。
          if (!project.skills[skillId]) throw new Error(`技能 ${skillId} 不在技能表`)
          const cur = world.learnedSkills[actorId] ?? []
          if (!cur.includes(skillId)) world.learnedSkills[actorId] = [...cur, skillId]
          const inst = world.party.find((c) => c.id === actorId || c.template === actorId)
          if (inst) {
            inst.maxMP = Math.max(inst.maxMP, 999)
            inst.mp = inst.maxMP
          }
        },
        frameStep: {
          get active() {
            return frames.stepActive
          },
          setActive: (active: boolean) => {
            frames.setStepActive(active)
          },
          requestStep: () => {
            frames.requestStep()
          },
          reset: () => {
            frames.resetStep()
          },
        },
        layers: debugLayers,
      })
    } catch (error) {
      console.warn('[debug-tools] 安装失败:', error)
    }
  }

  /** A scripted transfer is a landing. Its destination hook can still place, hide or arm the actor. */
  function paintArrivalBeforeTouch(signal: AbortSignal): Promise<void> | undefined {
    if (sceneChangedByScript === 'arrival' && !pendingOnEnter && findTrigger('touch'))
      return frames.waitForWorldPaint(signal)
  }

  function claimArrivalTouch(): boolean {
    if (sceneChangedByScript !== 'arrival') return false
    sceneChangedByScript = 'settling'
    const touched = findTrigger('touch')
    if (!touched) return false
    if (!pendingTouchTrigger.pending) enqueuePendingTouchTrigger(touched)
    // Finish the native autosave when this arrival trigger has released the foreground.
    return true
  }
}

// 页面入口壳(loadProject + bootGame + 错误画屏)在 boot.ts —— 本模块只导出可复用启动函数。
