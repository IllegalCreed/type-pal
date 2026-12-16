import ts from 'typescript'
import {
  pageAdvanceSource,
  sceneDeclarations,
  sceneLoadSource,
} from './scene-runtime-source-fixture.mjs'
import { createScriptCausalObserver } from './script-causal-observer.mjs'
import { tracedReforgeRuntime } from './story-runtime-test-fixture.mjs'

// Bind the real scene callback and save preparation. No recording is
// replayed here. Each call owns one observer, player and gameplay clock.
export async function pageSession(t) {
  const server = await tracedReforgeRuntime(t)
  const { EntityActionPlayer, resolveSpriteActionBinding } = await server.ssrLoadModule(
    '/src/entity-action-player.ts',
  )
  const { RuntimeFrameSession } = await server.ssrLoadModule('/src/runtime-frame-session.ts')
  const causes = [],
    errors = []
  let order = 0,
    observedScene = 's009'
  createScriptCausalObserver({
    append: (list, event) => {
      const copy = structuredClone({ ...event, order: ++order })
      list.push(copy)
      causes.push(copy)
    },
    context: () => ({ scene: observedScene, sceneVisit: 1, tick: order, poses: {} }),
    snapshotGame() {},
    fail: (e) => errors.push(e),
    scenes: ['s009'],
  })
  globalThis.__openingCauseSnapshot = () =>
    globalThis.__openingCauseWorld({ script: { behaviors: { entities: {} } } })
  const action = {
    label: '合法非均匀循环',
    steps: [
      { frame: 0, durationMs: 100 },
      { frame: 1, durationMs: 180 },
      { frame: 0, durationMs: 20 },
    ],
    loopFrom: 1,
  }
  const definitions = [
    {
      id: 'sprite-test',
      label: '向导',
      asset: 'sprite.test',
      layout: { kind: 'static' },
      poses: { cycle: action, other: action },
    },
  ]
  const binding = { sprite: 'sprite-test', action: 'cycle', loop: true, startAtMs: 40 }
  const player = new EntityActionPlayer(),
    frames = new RuntimeFrameSession(100),
    fixed = new Set()
  const entity = {
      id: 'e203',
      hidden: false,
      initialPage: 'default',
      pages: [{ id: 'default', animation: binding }],
    },
    authority = new Map()
  const sceneEntrySession = { active: null }
  const sourceExit = { owner: undefined }
  const deps = {
    entityActions: player,
    battleHost: { active: null },
    battle: { hostileBusy: false, worldBattleEntry: undefined },
    activeScene: { scene: { id: 's009', entities: [entity] } },
    sceneEntrySession,
    sourceExit,
    autoRunnersPendingForEntry: true,
    entityLifecycleGates: (e) => ({ visible: !e.hidden }),
    worldPresentation: { hasEntityFrame: (id) => fixed.has(id) },
    motion: { hasGait: () => false, hasExplicitAnimation: () => false },
    authority,
    scriptMotionSlots: new Map(),
    project: { assetResolver: {} },
    spriteCache: { get: () => ({ frames: [{}, {}] }) },
    resolveSpriteActionBinding,
  }
  const advance = new Function(
    'deps',
    ts.transpile(
      `const {${Object.keys(deps)}}=deps
       return (dt)=>{
         const sourceExitFadeOwner=sourceExit.owner
         const {hostileBusy,worldBattleEntry}=battle
         ${sceneDeclarations(['battleOwnsScene', 'battlePresentationOwnsScene'])}
         const advance=${pageAdvanceSource()}
         return advance(dt)
       }`,
      {
        target: ts.ScriptTarget.ES2022,
      },
    ),
  )(deps)
  const restoreNative = new Function(
    'deps',
    ts.transpile(
      `const {${Object.keys(deps)}}=deps
       let sceneRuntimeStates={}
       ${sceneDeclarations(['prepareSceneActions'])}
       return {prepareSceneActions,load(payload){${sceneLoadSource}},cached:()=>sceneRuntimeStates}`,
      { target: ts.ScriptTarget.ES2022 },
    ),
  )(deps)
  const scenes = { s009: deps.activeScene.scene }
  const ports = {
    activateConfirm() {},
    resumeScriptGates() {},
    gameplayFrozen: () => false,
    advanceFade() {},
    settleClosedDialogue() {},
    consumePressed: () => new Set(),
    tickHostiles() {},
    advanceMoves() {},
    deriveMounts() {},
    advanceLifecycle() {},
    advanceEntityActions: advance,
    clearWorldTicks() {},
    presentBattle: () => false,
    routeInput() {},
    presentWorld: () => player.frame('e203'),
  }
  player.replaceScene([{ entity: 'e203', binding, action }])
  return {
    causes,
    errors,
    player,
    frames,
    ports,
    fixed,
    sceneEntrySession,
    sourceExit,
    scenes,
    definitions,
    binding,
    battle: deps.battle,
    restoreNative,
    setScene: (scene) => {
      observedScene = scene
    },
    draw: () => ({ scene: observedScene, sceneVisit: 1, order: order + 0.5 }),
  }
}
