import * as content from '@type-pal/content'
import { expect, onTestFinished } from 'vitest'
import { ActiveScene } from '../active-scene.js'
import { clearRestoredWorldActorConditions } from '../actor-condition-lifecycle.js'
import { AsyncIntentController, asyncIntentAbortError, isAbortError } from '../async-intent.js'
import { collectSceneSoundAssets } from '../audio/sfx-readiness.js'
import { expectDefined } from '../defined.js'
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
import { validatedBaseScene } from '../runtime-scene-bindings.js'
import { type ProjectScriptHostOptions, ScriptProjectRuntime } from '../runtime-script-project.js'
import {
  normalizeCurrentSave,
  preflightCurrentSave,
  sameCursorSnapshot,
} from '../save/current-codec.js'
import { CurrentSaveStructureError } from '../save/current-structure.js'
import { buildCurrentSavePayload, resolveRestoredMusic } from '../save/ops.js'
import { SAVE_VERSION, type StoredSavePayload } from '../save/types.js'
import { readOwnEntry, writeSceneEntityValue } from '../scene-entity-values.js'
import { type PreparedScene, ScenePreparer } from '../scene-preparer.js'
import {
  assertSceneSwitchDependenciesCurrent,
  captureSceneSwitchDependencies,
} from '../scene-switch-transaction.js'
import { resolveSceneSpawn } from '../scene-transition.js'
import { ScreenShakePresentation } from '../screen-shake-presentation.js'
import { ScriptWakeGate } from '../script-wake-gate.js'
import { scriptWorkIO } from '../script-work-queue.js'
import { PartyPan } from '../world-camera.js'
import { installWorldSnapshot } from '../world-snapshot.js'
import { instantiateMainBindings } from './main-binding-fixture.js'
import { digest, hero, hostOptions } from './script-world-fixture.js'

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
  'syncRuntimeScriptScratch',
  'replaceWorld',
  'requireSpriteDef',
  'itemPrivateCommands',
  'prepareSceneSounds',
  'scenePreparation',
  'prepareSceneSwitch',
  'assertSceneSwitchPlanCurrent',
  'commitSceneSwitch',
  'switchScene',
  'abortScript',
  'clearArrivalPose',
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
  'entityLifecycleGates',
  'applyWorldEntityGatesToScene',
  'applyWorldEntityPositionToScene',
  'matchesCurrentAutoCursor',
  'applyWorldToScene',
]

export const makeWorld = () =>
  content.buildWorld({ party: ['hero'], money: 100, inventory: [] }, { hero })

export function makePayload(): StoredSavePayload {
  const world = makeWorld()
  expectDefined(world.script).flags.saved = true
  return buildCurrentSavePayload(
    world,
    { sceneId: 'saved-scene', pos: { col: 2, row: 3, height: 0 }, facing: 'down' },
    'audit',
  )
}

export const sceneDef = (id: string) => ({
  id,
  mapId: `map.${id}`,
  entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' as const },
  entities: [],
})

export const mapAssets = () => ({ map: buildBlankProjectMap(10, 10, 'tiles'), tilesets: new Map() })

/** Load the real main bindings with per-test storage, scene and presentation ports. */
export function restoreFixture(
  raw: unknown,
  {
    world = makeWorld(),
    activeScene = new ActiveScene(sceneDef('live-scene'), () => {}),
    ...ports
  }: { world?: content.WorldState; activeScene?: ActiveScene<unknown> } & Record<
    string,
    unknown
  > = {},
) {
  const warnings: unknown[][] = []
  // Every expected warning must be claimed with its slot, stage and original error.
  onTestFinished(() => {
    expect(warnings).toEqual([])
  })
  const player = { pos: { col: 0, row: 0, height: 0 } }
  const canonicalScript = expectDefined(world.script)
  canonicalScript.flags.live = true
  const events: string[] = []
  const toasts: string[] = []
  const oldAbort = new AbortController()
  const partyPan = new PartyPan()
  const spritesById: Record<string, content.SpriteDef> = {
    'sprite.hero': {
      id: 'sprite.hero',
      asset: 'sprite.asset',
      label: '队员',
      layout: { kind: 'static' },
    },
  }
  const project = {
    manifest: {
      id: 'audit',
      name: 'audit',
      contentVersion: content.CONTENT_VERSION,
      minimumSaveVersion: SAVE_VERSION,
    },
    actorsById: { hero },
    spritesById,
    items: {},
    ambiences: [],
    assetResolver: {},
    sharedScripts: {},
    sceneIds: ['live-scene', 'saved-scene', 'old-save', 'new-save'],
  }
  const cache = new Map(project.sceneIds.map((id) => [id, sceneDef(id)]))
  const empty = () => {}
  const env: Record<string, unknown> = {
    ...content,
    installWorldSnapshot,
    scriptWorkIO,
    normalizeCurrentSave,
    preflightCurrentSave,
    sameCursorSnapshot,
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
    validatedBaseScene,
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
    runtimeScript: projectedWorldScriptScratch(canonicalScript, activeScene.scene.id),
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
      content.buildEntityLifecycleReferenceIndex([...cache.values()]),
    getCanonicalScene: async (id: string) => {
      events.push(`scene-definition:${id}`)
      return structuredClone(expectDefined(cache.get(id)))
    },
    sceneResources: { peek: (id: string) => cache.get(id) },
    getMapAssets: async () => mapAssets(),
    getStandardPalette: async () => ({ colors: [], cycles: [] }),
    spriteCache: {
      load: async () => ({ frames: [] }),
      get: () => ({ frames: [] }),
      prune: () => events.push('prune'),
    },
    sfx: { prepare: async () => {} },
    bgm: { stop: () => events.push('bgm-stop'), play: () => events.push('bgm-play') },
    ctx: {},
    console: {
      warn: (...args: unknown[]) => {
        warnings.push(args)
      },
    },
    showToast: (text: string) => toasts.push(text),
    entityStaticBaseline: activeScene.entityStaticBaseline,
    entityActions: activeScene.actions,
    player,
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
    cameraSession: { partyPan },
    updateCamera: () => events.push('camera'),
    resetFrameAnimationPresentation: empty,
    ambienceShown: null,
    ambienceFx: null,
    invalidatePendingScriptMutations: () => events.push('invalidate-script'),
    scriptAbort: oldAbort,
    itemUseSession: new ItemUseSession(),
    runner: { running: true },
    displacedParty: null,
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
    ...ports,
  }
  const api = instantiateMainBindings<ChainApi>(restoreBindings, [], env)
  return {
    env,
    api,
    oldAbort,
    partyPan,
    events,
    toasts,
    spritesById,
    player,
    world,
    activeScene,
    takeWarnings: () => warnings.splice(0),
  }
}
