import {
  type ActorDef,
  type AssetId,
  type BaseSceneEntryPresentation,
  collectCommandSpriteTaggedReferences,
  emptyWorldScriptState,
  type RuntimeSceneDef,
  type RuntimeScriptBinding,
  resolveEntitySpriteId,
  type SceneDef,
  type SpriteDef,
  type WorldScriptState,
  type WorldState,
} from '@type-pal/content'
import type { Palette } from '@type-pal/shared'
import type { LoadedSprite } from './assets.js'
import { type EntityActionSeed, resolveSpriteActionBinding } from './entity-action-player.js'
import { runtimeSceneEntry, runtimeSceneView } from './runtime-project-view.js'
import { readOwnEntry } from './scene-entity-values.js'
import type { SceneMapAssets } from './scene-map.js'
import {
  assertSceneSwitchDependenciesCurrent,
  captureSceneSwitchDependencies,
  type SceneSwitchDependencies,
} from './scene-switch-transaction.js'
import { type RuntimeSceneSpawn, resolveSceneSpawn } from './scene-transition.js'

export interface PreparedScene<TRenderer> {
  sceneId: string
  canonicalDef: RuntimeSceneDef
  def: SceneDef
  assets: SceneMapAssets
  palette: Palette
  renderer: TRenderer
  entityDefs: Map<string, SpriteDef>
  pageActions: EntityActionSeed[]
  neededSprites: Set<AssetId>
  spawn: ReturnType<typeof resolveSceneSpawn>
  dependencies: SceneSwitchDependencies
  useActorOverrides: boolean
  onEnterBinding: RuntimeScriptBinding | undefined
  onEnterEntry: BaseSceneEntryPresentation | undefined
  onEnterMusic?: AssetId
}
export interface SceneSpriteOverride {
  def: SpriteDef
  frames: LoadedSprite
}
export interface ScenePreparationPorts<TRenderer> {
  actorOverrides(): ReadonlyMap<string, SceneSpriteOverride>
  canonicalScene(id: string): Promise<RuntimeSceneDef>
  map(id: string): Promise<SceneMapAssets>
  palette(): Promise<Palette>
  requireSprite(id: string | undefined, where: string): SpriteDef
  loadSprite(asset: AssetId): Promise<LoadedSprite>
  prepareSounds(scene: SceneDef, world: WorldState): Promise<void>
  createRenderer(palette: Palette, assets: SceneMapAssets): TRenderer
}

/** Owns a snapshot of world, script, and override definitions; the host checks it before commit. */
export class ScenePreparer<TRenderer> {
  constructor(
    private readonly actors: Readonly<Record<string, ActorDef>>,
    private readonly ports: ScenePreparationPorts<TRenderer>,
  ) {}

  // Only warm project-owned immutable visual assets. Never retain a spawn,
  // renderer, selection or world snapshot across an interactive dialogue.
  async prefetchVisuals(
    sceneId: string,
    script: WorldScriptState,
    signal: AbortSignal,
  ): Promise<void> {
    if (signal.aborted) return
    const canonical = await this.ports.canonicalScene(sceneId)
    if (signal.aborted) return
    const def = runtimeSceneView(canonical, script)
    const map = readOwnEntry(script.mapOverride, sceneId) ?? def.mapId
    const assets = new Set<AssetId>()
    for (const entity of def.entities) {
      const id = resolveEntitySpriteId(entity, this.actors)
      if (id) assets.add(this.ports.requireSprite(id, `实体 ${entity.id}`).asset)
    }
    await Promise.all([
      this.ports.map(map),
      ...Array.from(assets, (asset) => this.ports.loadSprite(asset)),
    ])
  }

  async prepare(
    sceneId: string,
    worldView: WorldState,
    spawn?: RuntimeSceneSpawn,
    useActorOverrides = true,
    scriptState?: WorldScriptState,
  ): Promise<PreparedScene<TRenderer>> {
    const preparedWorld = structuredClone(worldView)
    const currentScript =
      scriptState === undefined
        ? (preparedWorld.script ?? emptyWorldScriptState())
        : structuredClone(scriptState)
    preparedWorld.script = currentScript
    const preparedActorOverrides = useActorOverrides
      ? new Map(
          [...this.ports.actorOverrides()].map(([id, { def }]) => [
            id,
            { def: structuredClone(def) },
          ]),
        )
      : new Map<string, Pick<SceneSpriteOverride, 'def'>>()
    const canonicalDef = await this.ports.canonicalScene(sceneId)
    const def = runtimeSceneView(canonicalDef, currentScript)
    const dependencies = captureSceneSwitchDependencies(
      preparedWorld,
      currentScript,
      canonicalDef,
      preparedActorOverrides,
      useActorOverrides,
    )
    const mapId = dependencies.mapOverride ?? def.mapId
    const { entityDefs, needed } = this.spriteDefinitions(
      def,
      preparedWorld,
      currentScript,
      preparedActorOverrides,
    )
    for (const reference of collectCommandSpriteTaggedReferences(canonicalDef, `场景 ${sceneId}`)) {
      if (reference.kind !== 'battle-sprite') {
        needed.add(this.ports.requireSprite(reference.sprite, reference.where).asset)
      }
    }
    const [assets, palette, loadedSprites] = await Promise.all([
      this.ports.map(mapId),
      this.ports.palette(),
      Promise.all(
        [...needed].map(async (asset) => [asset, await this.ports.loadSprite(asset)] as const),
      ),
      this.ports.prepareSounds(def, preparedWorld),
    ])
    const pageActions = this.pageActions(def, entityDefs, new Map(loadedSprites))
    const onEnterBinding = def.onEnter
    return {
      sceneId,
      canonicalDef,
      def,
      assets,
      palette,
      renderer: this.ports.createRenderer(palette, assets),
      entityDefs,
      pageActions,
      neededSprites: needed,
      spawn: resolveSceneSpawn(sceneId, def, spawn),
      dependencies,
      useActorOverrides,
      onEnterBinding,
      ...runtimeSceneEntry(canonicalDef, currentScript),
    }
  }

  assertCurrent(plan: PreparedScene<TRenderer>, world: WorldState): void {
    assertSceneSwitchDependenciesCurrent(
      plan.dependencies,
      captureSceneSwitchDependencies(
        world,
        world.script ?? emptyWorldScriptState(),
        plan.canonicalDef,
        this.ports.actorOverrides(),
        plan.useActorOverrides,
      ),
      `切场景 ${plan.sceneId} 的预检依赖已变化`,
    )
  }

  private spriteDefinitions(
    scene: SceneDef,
    world: WorldState,
    script: WorldScriptState,
    overrides: ReadonlyMap<string, Pick<SceneSpriteOverride, 'def'>>,
  ) {
    const entityDefs = new Map<string, SpriteDef>()
    for (const entity of scene.entities) {
      const id = resolveEntitySpriteId(entity, this.actors)
      if (id) entityDefs.set(entity.id, this.ports.requireSprite(id, `实体 ${entity.id}`))
    }
    const partyDefs = world.party.map((character) => {
      const override = overrides.get(character.template)
      if (override) return override.def
      return this.ports.requireSprite(
        character.appearance?.spriteId ?? this.actors[character.template]?.spriteId,
        `队员 ${character.template}`,
      )
    })
    const followers = (script.followers ?? []).map((id) =>
      this.ports.requireSprite(id, `编外跟随者 ${id}`),
    )
    const needed = new Set(
      [...entityDefs.values(), ...partyDefs, ...followers].map((sprite) => sprite.asset),
    )
    return { entityDefs, needed }
  }

  private pageActions(
    scene: SceneDef,
    sprites: ReadonlyMap<string, SpriteDef>,
    loaded: ReadonlyMap<string, LoadedSprite>,
  ): EntityActionSeed[] {
    const actions: EntityActionSeed[] = []
    for (const entity of scene.entities) {
      const binding = entity.pages?.[0]?.animation
      if (!binding) continue
      const sprite = sprites.get(entity.id)
      if (!sprite)
        throw new Error(
          `reforge: 场景 ${scene.id} 实体 ${entity.id} 声明页动作但没有可解析的大世界精灵`,
        )
      const resolved = resolveSpriteActionBinding(
        sprite,
        binding,
        loaded.get(sprite.asset)?.frames.length,
        `reforge: 场景 ${scene.id} 实体 ${entity.id} pages[0].animation`,
      )
      actions.push({ entity: entity.id, ...resolved })
    }
    return actions
  }
}
