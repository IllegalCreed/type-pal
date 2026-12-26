import {
  buildEntityLifecycleReferenceIndex,
  emptyWorldScriptState,
  type Facing,
  type GridPos,
  type WorldState,
} from '@type-pal/content'
import ts from 'typescript'
import { expect, vi } from 'vitest'
import { ActiveScene } from '../active-scene.js'
import { clearRestoredWorldActorConditions } from '../actor-condition-lifecycle.js'
import { AsyncIntentController, isAbortError } from '../async-intent.js'
import { expectDefined } from '../defined.js'
import { seedFormationTrail } from '../follower.js'
import { buildBlankProjectMap } from '../project-map.js'
import { projectedWorldScriptScratch, runtimeSceneView } from '../runtime-project-view.js'
import { type ProjectScriptHostOptions, ScriptProjectRuntime } from '../runtime-script-project.js'
import { normalizeCurrentSave, preflightCurrentSave } from '../save/current-codec.js'
import {
  buildCurrentSavePayload,
  buildMeta,
  captureThumbnail,
  resolveRestoredMusic,
} from '../save/ops.js'
import { MemorySaveStore } from '../save/store.js'
import type { SaveMeta, StoredSavePayload } from '../save/types.js'
import { readOwnEntry, writeSceneEntityValue } from '../scene-entity-values.js'
import { ScreenShakePresentation } from '../screen-shake-presentation.js'
import { scriptWorkIO } from '../script-work-queue.js'
import { installWorldSnapshot } from '../world-snapshot.js'
import { instantiateMainBindings, mainSource } from './main-binding-fixture.js'
import { digest, hostOptions, sceneFixture, worldFixture } from './script-world-fixture.js'

interface Hooks {
  dumpSave(): Promise<StoredSavePayload>
  dumpMotionTrace(): unknown[]
  dumpMotionState(): unknown
  clearMotionTrace(): void
}
interface Api {
  quickSave(): Promise<void>
  doSave(slot: string, thumb: Blob | Promise<Blob>): Promise<void>
  normalizeStoredPayload(raw: StoredSavePayload, signal?: AbortSignal): Promise<StoredSavePayload>
  restorePayload(raw: StoredSavePayload, token: number, where: string): Promise<boolean>
}

let registerDevFactory: ((env: object) => void) | undefined

/** Compile the actual immutable source once; execute it afresh against every fixture environment. */
function compileDevRegistration() {
  const ast = ts.createSourceFile('main.ts', mainSource, ts.ScriptTarget.Latest, true)
  const matches: ts.IfStatement[] = []
  const walk = (node: ts.Node) => {
    if (ts.isIfStatement(node) && node.thenStatement.getText(ast).includes('.__tpE2e ='))
      matches.push(node)
    ts.forEachChild(node, walk)
  }
  walk(ast)
  expect(matches).toHaveLength(1)
  const source = expectDefined(matches[0]).getText(ast)
  expect(source.match(/import\.meta\.env\.DEV/g)).toHaveLength(1)
  const js = ts.transpileModule(source.replace('import.meta.env.DEV', 'dev'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
  }).outputText
  const compiled = new Function('env', `with(env) { ${js} }`)
  return (env: object): void => compiled(env)
}

/** Execute the actual DEV statement, not a test reconstruction of its property bindings. */
function registerDev(env: object) {
  registerDevFactory ??= compileDevRegistration()
  registerDevFactory(env)
}

/** Real runtime/codec/store/main bodies; only browser and resource preparation boundaries are substituted. */
export function checkpointHarness(overrides: Partial<ProjectScriptHostOptions> = {}, dev = true) {
  const world = worldFixture(),
    definition = sceneFixture()
  const project = {
    manifest: { id: 'checkpoint', name: 'checkpoint', contentVersion: 23, minimumSaveVersion: 12 },
    locale: {},
  }
  const store = new MemorySaveStore({ kind: 'project', projectId: 'checkpoint' })
  const io = {
    put: vi.spyOn(store, 'putSlot'),
    list: vi.spyOn(store, 'listMeta'),
    payload: vi.spyOn(store, 'getPayload'),
    thumb: vi.spyOn(store, 'getThumb'),
  }
  const runtime = new ScriptProjectRuntime(
    { sharedScripts: {} },
    world,
    digest,
    hostOptions(definition, overrides),
  )
  const capture = vi.fn(buildCurrentSavePayload),
    effects = vi.fn(),
    motionTrace = [{ step: 1 }]
  const activeScene = new ActiveScene(
    runtimeSceneView(definition, expectDefined(world.script)),
    () => {},
  )
  const env = {
    dev,
    installWorldSnapshot,
    scriptWorkIO,
    window: {} as { __tpE2e?: Hooks },
    world,
    canonicalScript: expectDefined(world.script),
    displacedParty: null,
    runtimeScript: {},
    sceneRuntimeStates: {},
    screenShake: new ScreenShakePresentation(),
    automaticWaits: new Map(),
    automaticActions: new Map(),
    restoredWaits: new Map(),
    autoActivations: new Map(),
    frames: { now: 0 },
    worldPresentation: {
      entityFrame: () => undefined,
      clearPartyPoses: effects,
    },
    authoredPartyFacing: null,
    definition,
    activeScene,
    get scene() {
      return this.activeScene.scene
    },
    player: { pos: { col: 1.5, row: 2.5, height: 0 } },
    facing: 'down' as Facing,
    inputProject: project,
    project,
    scriptRuntime: runtime,
    saveSnapshotQueue: Promise.resolve(),
    saveWriteQueue: Promise.resolve(),
    saveMetasReady: Promise.resolve(),
    saveMetasInitialized: false,
    committedSavedTimes: 0,
    saveMetas: [] as SaveMeta[],
    saveThumbs: new Map(),
    saveStore: store,
    pendingChaseTerminal: new Map(),
    hasLivePendingChaseTerminal: () => false,
    MAP_NAME: 'checkpoint',
    lookupText: (key: string) => key,
    buildMeta,
    buildCurrentSavePayload: capture,
    expectDefined,
    createImageBitmap: vi.fn(async () => ({ width: 64, height: 40 })),
    captureThumbnail: vi.fn(captureThumbnail),
    canvas: { width: 320, height: 200 } as HTMLCanvasElement,
    motionTrace,
    motion: {
      captureEntity: () => ({}),
      resetCadence: effects,
      dumpTrace: () => structuredClone(motionTrace),
      clearTrace: () => {
        motionTrace.length = 0
      },
    },
    captureMotionState: () => ({ scene: 'target' }),
    preflightCurrentSave,
    normalizeCurrentSave,
    isAbortError,
    readOwnEntry,
    writeSceneEntityValue,
    emptyWorldScriptState,
    projectedWorldScriptScratch,
    clearRestoredWorldActorConditions,
    resolveRestoredMusic,
    seedFormationTrail,
    loadIntent: new AsyncIntentController(),
    worldMutationIntent: new AsyncIntentController(),
    getLifecycleReferences: async () => buildEntityLifecycleReferenceIndex([definition]),
    // No substitute restore algorithm: real restore/replaceWorld/commit consume this resource plan.
    prepareSceneSwitch: vi.fn(
      async (id: string, _world: WorldState, spawn: { pos: GridPos; facing: Facing }) => ({
        def: runtimeSceneView(sceneFixture(id), _world.script ?? emptyWorldScriptState()),
        sceneId: id,
        spawn,
        neededSprites: new Set(),
        assets: { map: buildBlankProjectMap(10, 10, 'tiles'), tilesets: new Map() },
        palette: { colors: [], cycles: [] },
        renderer: {},
        entityDefs: new Map(),
        pageActions: [],
      }),
    ),
    assertSceneSwitchPlanCurrent: effects,
    assertRunnerActive: (signal?: AbortSignal) => signal?.throwIfAborted(),
    abortScript: effects,
    stopAutoRunners: effects,
    refreshCurrentCanonicalBindings: effects,
    syncAmbience: effects,
    applyWorldToScene: effects,
    startAutoRunners: effects,
    showToast: effects,
    bgm: { play: effects, stop: effects },
    spriteCache: { prune: effects },
    resetFrameAnimationPresentation: effects,
    entityStaticBaseline: activeScene.entityStaticBaseline,
    entityActions: activeScene.actions,
    partyLayer: 0,
    walking: false,
    stepFrame: 0,
    trail: [],
    followerFrozen: [],
    followerPos: [],
    followerAuth: new Map(),
    updateCamera: effects,
  }
  const api = instantiateMainBindings<Api>(
    [
      'currentWorldSnapshot',
      'captureCurrentSavePayload',
      'captureSceneRuntime',
      'prepareSceneActions',
      'enqueueSaveSnapshot',
      'doSave',
      'quickSave',
      'refreshSaveMetas',
      'payloadBelongsToProject',
      'normalizeStoredPayload',
      'restorePayload',
      'replaceWorld',
      'syncRuntimeScriptScratch',
      'commitSceneSwitch',
      'clearArrivalPose',
    ],
    [],
    env,
  )
  Object.assign(env, api)
  registerDev(env)
  return {
    api,
    get hooks() {
      return expectDefined(env.window.__tpE2e)
    },
    env,
    world,
    runtime,
    capture,
    store,
    io,
  }
}
