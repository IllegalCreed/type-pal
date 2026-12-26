import type {
  AssetId,
  AuthorItemCoreMap,
  AuthorItemDataMap,
  BaseSceneDef,
  BaseSceneEntity,
  BaseSceneEntityDef,
  BaseSceneEntryPresentation,
  BaseScriptFlow,
  EntityDef,
  EntityPage,
  FlowCursor,
  ItemData,
  ItemDataMap,
  ProjectedWorldScriptState,
  RuntimeSceneDef,
  SceneDef,
  ScriptRef,
  ScriptStage,
  WorldScriptState,
} from '@type-pal/content'
import { runtimeItemPrivateScriptRef } from '@type-pal/content'
import type { LoadedCurrentProject } from './project-loader.js'
import { readOwnEntry } from './scene-entity-values.js'
import {
  resolveBaseEntityPage,
  resolveEntityBehavior,
  resolveEntityTriggerActivation,
  resolveSceneHook,
} from './script-world.js'

export { isRuntimeItemPrivateScriptRef, runtimeItemPrivateScriptRef } from '@type-pal/content'

const AUTHOR_RUNTIME_SCRIPT_CHUNK = '__author-script-runtime'

/** 当前 canonical 工程供尚未改写的渲染/菜单宿主消费的只读投影。 */
export interface RuntimeProjectView extends Omit<LoadedCurrentProject, 'entryScene' | 'items'> {
  entryScene: SceneDef
  items: ItemDataMap
  scriptStore?: undefined
}

function emptyProjectedStages(): ScriptStage[] {
  return [{ body: [] }]
}

export function runtimeScriptRef(id: string): ScriptRef {
  return { chunk: AUTHOR_RUNTIME_SCRIPT_CHUNK, id }
}

function projectRuntimeItem(item: AuthorItemCoreMap[string] | AuthorItemDataMap[string]): ItemData {
  const snapshot = structuredClone(item)
  const use = snapshot.use
  const effects = use?.effects.map((effect) => {
    if (effect.kind === 'runScript')
      return { kind: 'runScript' as const, script: runtimeScriptRef(effect.script) }
    if (effect.kind === 'itemPrivateScript')
      return {
        kind: 'runScript' as const,
        script: runtimeItemPrivateScriptRef(snapshot.id),
      }
    return effect
  })
  return {
    ...snapshot,
    ...(use && effects ? { use: { ...use, effects } } : {}),
  } as ItemData
}

export function projectItemsView(items: AuthorItemCoreMap | AuthorItemDataMap): ItemDataMap {
  return Object.fromEntries(
    Object.entries(items).map(([id, item]) => [id, projectRuntimeItem(item)]),
  )
}

function entryAtCursor(
  flow: BaseScriptFlow,
  cursor: FlowCursor,
): BaseSceneEntryPresentation | undefined {
  if (cursor.kind !== 'stage') return
  return flow.stages.find((stage) => stage.id === cursor.stage)?.entry
}

function projectRuntimeHookBinding(
  scene: BaseSceneDef,
  world: WorldScriptState,
  slot: 'onEnter' | 'onTeleport',
): ScriptStage[] | undefined {
  const resolved = resolveSceneHook(scene, world, slot)
  if (!resolved || resolved.cursor.kind === 'completed') return
  const entry = entryAtCursor(resolved.hook.flow, resolved.cursor)
  return [
    {
      ...(entry ? { entry: { prepare: [], reveal: structuredClone(entry.reveal) } } : {}),
      body: [],
    },
  ]
}

function projectRuntimePage(
  sceneId: string,
  entity: BaseSceneEntity,
  world: WorldScriptState,
): EntityPage | undefined {
  const target = { scene: sceneId, entity: entity.id }
  const page = resolveBaseEntityPage(
    entity,
    readOwnEntry(readOwnEntry(world.behaviors.entities, sceneId), entity.id),
  )
  const trigger = resolveEntityBehavior(entity, world, target, 'trigger')
  const auto = resolveEntityBehavior(entity, world, target, 'auto')
  const activation = resolveEntityTriggerActivation(entity, world, target)
  if (!page && !trigger && !auto) return
  return {
    ...(trigger && trigger.cursor.kind !== 'completed' && activation
      ? {
          trigger: {
            ...structuredClone(activation),
            stages: emptyProjectedStages(),
          },
        }
      : {}),
    ...(auto && auto.cursor.kind !== 'completed'
      ? { auto: { stages: emptyProjectedStages() } }
      : {}),
    ...(page?.animation ? { animation: structuredClone(page.animation) } : {}),
  }
}

function projectRuntimeEntity(
  sceneId: string,
  entity: BaseSceneEntityDef,
  world: WorldScriptState,
): EntityDef {
  const { behaviors: _behaviors, initialPage: _initialPage, pages: _pages, ...appearance } = entity
  const base = structuredClone(appearance)
  const page = projectRuntimePage(sceneId, entity, world)
  const hostile =
    base.hostile?.onLose && base.hostile.onLose !== 'gameOver'
      ? { ...base.hostile, onLose: [] }
      : base.hostile
  return {
    ...base,
    ...(page ? { pages: [page] } : {}),
    ...(hostile ? { hostile } : {}),
  } as EntityDef
}

export function baseSceneView(scene: BaseSceneDef, world: WorldScriptState): SceneDef {
  const { hooks: _hooks, entities: _entities, ...base } = scene
  const onEnter = projectRuntimeHookBinding(scene, world, 'onEnter')
  const onTeleport = projectRuntimeHookBinding(scene, world, 'onTeleport')
  return {
    ...structuredClone(base),
    entities: scene.entities.map((entity) => projectRuntimeEntity(scene.id, entity, world)),
    ...(onEnter ? { onEnter } : {}),
    ...(onTeleport ? { onTeleport } : {}),
  }
}

/** 只刷新行为页投影，保留场景活体的走位、显隐、朝向和碰撞变化。 */
export function refreshSceneViewBindings(
  target: SceneDef,
  canonical: BaseSceneDef,
  world: WorldScriptState,
): void {
  const definitions = new Map(canonical.entities.map((entity) => [entity.id, entity]))
  for (const entity of target.entities) {
    const definition = definitions.get(entity.id)
    if (!definition) continue
    const page = projectRuntimePage(canonical.id, definition, world)
    if (page) entity.pages = [page]
    else delete entity.pages
  }
  const onEnter = projectRuntimeHookBinding(canonical, world, 'onEnter')
  const onTeleport = projectRuntimeHookBinding(canonical, world, 'onTeleport')
  if (onEnter) target.onEnter = onEnter
  else delete target.onEnter
  if (onTeleport) target.onTeleport = onTeleport
  else delete target.onTeleport
}

/** 当前运行时 scene 到渲染 scene 的显式只读投影。 */
export function runtimeSceneView(scene: RuntimeSceneDef, world: WorldScriptState): SceneDef {
  return baseSceneView(scene as unknown as BaseSceneDef, world)
}

/** Entry preflight reads the selected author step, including its preparation commands. */
export function runtimeSceneEntry(
  scene: RuntimeSceneDef,
  world: WorldScriptState,
): { onEnterEntry: BaseSceneEntryPresentation | undefined; onEnterMusic?: AssetId } {
  const selected = resolveSceneHook(scene as unknown as BaseSceneDef, world, 'onEnter')
  if (!selected || selected.cursor.kind !== 'stage') return { onEnterEntry: undefined }
  const { stage } = selected.cursor
  const current = selected.hook.flow.stages.find((s) => s.id === stage)
  // A music-only stage describes the arriving scene. Do not move a cue
  // across a wait, a condition, an explicit entry or any other command.
  const cue = current?.body[0]
  if (!current?.entry && current?.body.length === 1 && cue?.kind === 'playMusic')
    return { onEnterEntry: undefined, onEnterMusic: cue.asset }
  return { onEnterEntry: structuredClone(current?.entry) }
}

/** Resolved inputs consumed by the target scene view, not the entire mutable behavior store. */
export function captureRuntimeSceneBehaviorDependencies(
  scene: RuntimeSceneDef,
  world: WorldScriptState,
) {
  const base = scene as unknown as BaseSceneDef
  const hook = (slot: 'onEnter' | 'onTeleport') => {
    const resolved = resolveSceneHook(base, world, slot)
    if (!resolved) return null
    const cursor = resolved.cursor
    return {
      hookId: resolved.hookId,
      cursor: cursor.kind === 'completed' ? ['completed'] : ['stage', cursor.stage],
    }
  }
  return {
    onEnter: hook('onEnter'),
    onTeleport: hook('onTeleport'),
    entities: base.entities
      .map((entity) => {
        const target = { scene: base.id, entity: entity.id }
        const page = resolveBaseEntityPage(
          entity,
          readOwnEntry(readOwnEntry(world.behaviors.entities, base.id), entity.id),
        )
        const trigger = resolveEntityBehavior(entity, world, target, 'trigger')
        const auto = resolveEntityBehavior(entity, world, target, 'auto')
        const activation = trigger
          ? resolveEntityTriggerActivation(entity, world, target)
          : undefined
        const animation = page?.animation
        return {
          id: entity.id,
          page: page?.id ?? null,
          trigger: trigger?.behaviorId ?? null,
          auto: auto?.behaviorId ?? null,
          triggerCompleted: trigger?.cursor.kind === 'completed',
          autoCompleted: auto?.cursor.kind === 'completed',
          activation: activation ? { on: activation.on, range: activation.range ?? null } : null,
          animation: animation
            ? {
                sprite: animation.sprite,
                action: animation.action,
                loop: animation.loop,
                startAtMs: animation.startAtMs ?? 0,
              }
            : null,
        }
      })
      .sort((a, b) => a.id.localeCompare(b.id)),
  }
}

export function runtimeProjectView(
  project: LoadedCurrentProject,
  world: WorldScriptState,
): RuntimeProjectView {
  return {
    ...project,
    entryScene: runtimeSceneView(project.entryScene, world),
    items: projectItemsView(project.items),
    scriptStore: undefined,
  }
}

/** 把 canonical 嵌套世界态投影成当前场景宿主可消费的平面 scratch；绝不用于保存。 */
export function projectedWorldScriptScratch(
  world: WorldScriptState,
  sceneId: string,
): ProjectedWorldScriptState {
  const entityState = readOwnEntry(world.entityState, sceneId)
  const entityPos = readOwnEntry(world.entityPos, sceneId)
  const entityLayer = readOwnEntry(world.entityLayer, sceneId)
  return {
    vars: structuredClone(world.vars),
    entityState: structuredClone(entityState ?? {}),
    ...(entityPos ? { entityPos: structuredClone(entityPos) } : {}),
    ...(entityLayer ? { entityLayer: structuredClone(entityLayer) } : {}),
    ...(world.followers ? { followers: [...world.followers] } : {}),
  }
}

export function isRuntimeScriptRef(ref: ScriptRef): boolean {
  return ref.chunk === AUTHOR_RUNTIME_SCRIPT_CHUNK
}
