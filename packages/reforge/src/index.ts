/**
 * 编辑器的工程读写、场景预览和试玩共用此入口。
 * 各模块自行管理运行态，导入时不创建试玩宿主。
 */

export type {
  IsometricMapContent,
  IsometricMapLayer,
  ProjectMap,
  ProjectMapAuthoringV1,
  StampPlacementGridPointV1,
  StampPlacementGroupV1,
  StampPlacementVisualSlotV1,
  StampTemplate,
  TilesetDef,
} from '@type-pal/content'
export {
  isProjectMap,
  mapInstanceHeight,
  mapInstanceTilesetId,
  resolveTilesetAsset,
  validateProjectMap,
  validateStampTemplates,
  validateTilesets,
} from '@type-pal/content'
export type { Palette, RleFrame } from '@type-pal/shared'
export {
  encodeSpriteChunk,
  INDEXED_RLE_MAX_FRAME_SLOTS,
  parseSpriteChunk,
  parseSpriteChunkStrict,
} from '@type-pal/shared'
export {
  type AmbienceTint,
  compositeAmbienceTint,
} from './ambience-compositor.js'
export { AssetResolver } from './asset-resolver.js'
export type {
  AssetBase,
  BattleSpriteAssetReader,
  LoadedBattleSprite,
  LoadedBattleSpriteDefinition,
  LoadedSprite,
  LoadedWorldSprite,
  SpriteAssetReader,
} from './assets.js'
export {
  BattleSpriteAssetCache,
  compressGzip,
  decodeBattleSpriteAssetBytes,
  decodeWorldSpriteAssetBytes,
  decompressGzip,
  loadBattleBg,
  loadBattleSpriteAsset,
  loadBattleSpriteDefinition,
  loadFireSprite,
  loadProjectMap,
  loadSpriteAsset,
  loadStandardPalette,
  loadTileset,
  loadTilesetAsset,
  SpriteAssetCache,
  tilesFromChunkBytes,
} from './assets.js'
export type { AudioAssetReader, BgmPlayer } from './audio/bgm.js'
export { createBgmPlayer } from './audio/bgm.js'
export {
  analyzeMidiBytes,
  createBrowserMidiPreviewRuntime,
  createMidiNoteActivity,
  createMidiPreviewTransport,
  type MidiNoteActivity,
  type MidiPreviewRuntimeAdapter,
  type MidiPreviewSequencerAdapter,
  type MidiPreviewSnapshot,
  type MidiPreviewTransport,
} from './audio/midi-preview.js'
export type {
  SfxAssetReader,
  SfxAudioAdapter,
  SfxPlaybackSource,
} from './audio/sfx.js'
export {
  SFX_DECODE_BUDGET,
  SfxPlayer,
  SfxReadinessBudgetError,
  SfxReadinessCollectionError,
  SfxReadinessFatalError,
  SfxReadinessResourceError,
} from './audio/sfx.js'
export type {
  BattleBaseSoundInput,
  PoisonSoundSide,
  TurnActionSoundInput,
} from './audio/sfx-readiness.js'
export {
  collectBattleBaseSounds,
  collectSceneSoundAssets,
  collectScriptSoundAssets,
  collectTurnActionSounds,
} from './audio/sfx-readiness.js'
export type { BattleResult } from './battle/battle-result.js'
export type {
  BattleTrialConfig,
  TrialBag,
  TrialEnemies,
  TrialMember,
  TrialMusic,
  TrialParty,
  TrialPool,
  TrialStats,
} from './battle-trial-config.js'
export {
  parseBattleTrialConfig,
  parseTrialBag,
  parseTrialEnemies,
  parseTrialMusic,
  parseTrialParty,
  TRIAL_MAX_PARTY_MEMBERS,
  trialArray,
  trialBoolean,
  trialId,
  trialInteger,
  trialObject,
} from './battle-trial-config.js'
// 碰撞判定(编辑器画禁入格复用,与游戏同一套 → 不漂移)
export { buildIsBlocked, isBlockedAt, sameGrid, sameLatticeCell } from './collision.js'
export {
  EntityActionPlayer,
  type EntityActionSeed,
  type ResolvedEntityAction,
  resolveSpriteActionBinding,
  resolveSpriteActionPosition,
  type SpriteActionPosition,
} from './entity-action-player.js'
export {
  advanceEntityLifecycleWorldStep,
  applyEntityLifecycleMutation,
  deriveEntityLifecycleGates,
  type EntityLifecycleWorldStepContext,
  type EntityLifecycleWorldStepResult,
  footAnchorOutsideReappearRect,
  restoreAwaitingExitIfOutside,
  tickEntityLifecycles,
} from './entity-lifecycle.js'
export {
  commitEntityLifecycleCommand,
  type EntityLifecycleCommandCommit,
} from './entity-lifecycle-command.js'
export { areEntityPositionsNear, scriptFacingToward } from './entity-proximity.js'
export { facingToward, interactionFacingToward, partyWalkTick } from './entity-walk.js'
// 文件源抽象(内容 + 素材统一「从哪读」;httpSource=dev/种子,fsaSource=本地工程)
export { type FileSource, httpSource } from './file-source.js'
export type {
  FrameAnimationFrameSnapshot,
  FrameSequenceAssetReader,
  PlayFrameAnimationOptions,
} from './frame-animation-player.js'
export { FrameSequenceReader, playFrameAnimation } from './frame-animation-player.js'
export { fsaSource } from './fsa-source.js'
export * from './item-use-executor.js'
export { bootGame } from './main.js'
export type {
  CurrentAuthorContent,
  CurrentContentJsons,
  LoadedCurrentProject,
  LoadedCurrentProjectCore,
} from './project-loader.js'
export {
  assembleCurrentProject,
  loadAllAuthorScenes,
  loadAllScenes,
  loadAuthorScene,
  loadCurrentProject,
  loadCurrentProjectFrom,
  loadProjectMapById,
  loadScene,
  loadStampTemplates,
} from './project-loader.js'
export type {
  LatticePos,
  ProjectMapCollisionEdit,
  ProjectMapTileDraw,
  ProjectMapTileEdit,
} from './project-map.js'
// 工程地图(ProjectMap):构造/编辑 + 错排 lattice 纯逻辑
export {
  buildBlankProjectMap,
  buildProjectMapLayer,
  floodFillProjectMapTiles,
  insertProjectMapLayer,
  isLatticeInside,
  latticeCenter,
  latticeInMapRect,
  latticeInRect,
  moveProjectMapLayer,
  nextProjectMapLayerId,
  paintProjectMapCollision,
  paintProjectMapTiles,
  pixelToLattice,
  projectMapStampPlacements,
  projectMapTileBlitRect,
  projectMapTilesInView,
  removeProjectMapLayer,
  resizeProjectMap,
  updateProjectMapLayer,
  withProjectMapStampPlacements,
} from './project-map.js'
export * from './project-save-state.js'
// 上传素材量化 + 图集网格切片
export { quantizeToRleFrame, sliceAtlasGrid } from './quantize.js'
export type {
  Camera,
  CellRect,
  Renderer,
  RenderLayerOpts,
  SpriteDraw,
  TilesetFrameRegistry,
} from './render.js'
export { bakeFrame, Canvas2DRenderer, spriteBlitRect } from './render.js'
export type { RenderSceneFrameArgs } from './render-scene.js'
export { renderSceneFrame } from './render-scene.js'
export {
  baseSceneView,
  isRuntimeItemPrivateScriptRef,
  isRuntimeScriptRef,
  projectItemsView,
  runtimeItemPrivateScriptRef,
  runtimeProjectView,
  runtimeSceneView,
  runtimeScriptRef,
} from './runtime-project-view.js'
export * from './runtime-script-compiler.js'
export * from './runtime-script-project.js'
export * from './runtime-script-runner.js'
export type { SaveScope } from './save/scope.js'
export type { SceneMapAssets } from './scene-map.js'
export { loadSceneMap } from './scene-map.js'
export * from './script-compiler-core.js'
export type { ScriptHost } from './script-host.js'
export * from './script-host-adapter.js'
export * from './script-project-core.js'
export * from './script-runner-core.js'
export * from './script-world.js'
export {
  actualFrameIndex,
  animFrameIndex,
  deriveStepCycle,
  FACING_TO_DIR,
  idleFrameIndex,
  loopFrameIndex,
  settleWalkAnimation,
  walkFrameIndex,
} from './sprite-anim.js'
export type { PlayVideoOptions } from './video-player.js'
export { playVideo } from './video-player.js'
export { PartyPan, WorldCamera } from './world-camera.js'
/** 仅在启动试打时加载独立的 DOM 宿主。 */
export async function runBattleTrial(
  ...args: Parameters<typeof import('./battle-trial-host.js').runBattleTrial>
): Promise<void> {
  const host = await import('./battle-trial-host.js')
  return host.runBattleTrial(...args)
}
export type { BattleTrialIssue, TrialCatalog } from './battle-trial-prepare.js'
export {
  battleTrialRevision,
  collectBattleTrialIssues,
  prepareBattleTrial,
  previewBattleTrialParty,
} from './battle-trial-prepare.js'
export { drawScriptFade } from './fade-driver.js'
export { resolveSceneSpawn } from './scene-transition.js'
export { dialogColorRgb } from './text/palette-color.js'
