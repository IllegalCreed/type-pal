import type {
  ActorDef,
  AmbienceDef,
  AssetCatalogV1,
  AuthorEnemyDef,
  AuthorItemCoreMap,
  AuthorItemData,
  AuthorSceneDef,
  AuthorScriptLibrary,
  BattleFieldDef,
  BattleSpriteDef,
  CurrentManifest,
  EnemyDef,
  EnemyTeamDef,
  LevelUpSkill,
  Locale,
  MapIndexV1,
  MigrationDiagnosticsV1,
  PoisonDef,
  ProjectMap,
  RuntimeSceneDef,
  RuntimeScriptLibrary,
  SceneIndexV1,
  ShopDef,
  SkillData,
  SkillDataMap,
  SpriteDef,
  TilesetDef,
  WorldVariableRegistryV1,
} from '@type-pal/content'
import {
  CONTENT_VERSION,
  CURRENT_PROJECT_MINIMUM_SAVE_VERSION,
  mapAssetById,
  resolveAuthorDialogueTree,
  sceneAssetById,
  validateActorConditionCommandReferences,
  validateActorInitialMagicReferences,
  validateActors,
  validateAssetCatalog,
  validateAuthorDialogueReferences,
  validateAuthorEnemies,
  validateAuthorItems,
  validateAuthorScenes,
  validateAuthorSharedScripts,
  validateBattleFields,
  validateBattleSprites,
  validateCurrentManifestStartup,
  validateEnemyTeams,
  validateEntryPointStartWorldReferences,
  validateEquipBattleSpriteReferences,
  validateLocale,
  validateManifestAssetConfig,
  validateMapIndex,
  validateMigrationDiagnostics,
  validatePoisons,
  validateSceneIndex,
  validateShops,
  validateSkills,
  validateSprites,
  validateStampTemplates,
  validateTilesets,
  validateWorldVariableRegistryV1,
} from '@type-pal/content'
import { AssetResolver } from './asset-resolver.js'
import type { AssetBase } from './assets.js'
import { BattleSpriteAssetCache, loadProjectMap } from './assets.js'
import { type FileSource, httpSource } from './file-source.js'
import { ProjectImageCache } from './project-image-cache.js'
import { withStableProjectRead } from './project-save-state.js'

export interface CurrentContentJsons {
  actors: unknown
  sceneIndex: unknown
  entryScenes: Record<string, unknown>
  skills: unknown
  items: unknown
  locale: unknown
  sprites: unknown
  battleSprites: unknown
  enemies?: unknown
  enemyTeams?: unknown
  battleFields?: unknown
  poisons?: unknown
  ambiences?: unknown
  shops?: unknown
  tilesets: unknown
  maps: unknown
  sharedScripts: unknown
  migrationDiagnostics?: unknown
  assetCatalog: unknown
  worldVariables: unknown
}

export interface CurrentAuthorContent {
  /** 所有真实入口所引用的作者场景，以 scene id 去重。 */
  entryScenes: Record<string, AuthorSceneDef>
  /** 从 manifest.defaultEntryId 派生的只读缓存；不得序列化为 manifest 顶层字段。 */
  entryScene: AuthorSceneDef
  /** Retain authored order for tables that also have runtime lookup indexes. */
  actors: readonly ActorDef[]
  skills: readonly SkillData[]
  sprites: readonly SpriteDef[]
  battleSprites: readonly BattleSpriteDef[]
  enemyTeams: readonly EnemyTeamDef[]
  items: AuthorItemData[]
  enemies: AuthorEnemyDef[]
  sharedScripts: AuthorScriptLibrary
}

export interface LoadedCurrentProjectCore {
  manifest: CurrentManifest
  projectRoot: string
  sceneIds: string[]
  /** 场景发现、显示名与正文路径的唯一真值；sceneIds 仅为其派生只读视图。 */
  sceneIndex: SceneIndexV1
  /** 从 manifest.defaultEntryId 派生的运行时缓存；不得回写 manifest。 */
  entryScene: RuntimeSceneDef
  authorContent: CurrentAuthorContent
  mapIndex: MapIndexV1
  actorsById: Record<string, ActorDef>
  skills: SkillDataMap
  levelUp: Record<string, LevelUpSkill[]>
  items: AuthorItemCoreMap
  locale: Locale
  spritesById: Record<string, SpriteDef>
  battleSpritesById: Record<string, BattleSpriteDef>
  enemiesById: Record<string, EnemyDef>
  enemyTeamsById: Record<string, EnemyTeamDef>
  battleFields: BattleFieldDef[]
  poisonsById: Record<number, PoisonDef>
  poisons: PoisonDef[]
  ambiences: AmbienceDef[]
  shops: ShopDef[]
  tilesets: TilesetDef[]
  sharedScripts: RuntimeScriptLibrary
  migrationDiagnostics: MigrationDiagnosticsV1
  assetCatalog: AssetCatalogV1
  worldVariables: WorldVariableRegistryV1
}

export interface LoadedCurrentProject extends LoadedCurrentProjectCore {
  assetBase: AssetBase
  source: FileSource
  assetResolver: AssetResolver
  imageCache: ProjectImageCache
  battleSpriteCache: BattleSpriteAssetCache
}

function indexById<T extends { id: string }>(values: readonly T[]): Record<string, T> {
  return Object.fromEntries(values.map((value) => [value.id, value]))
}

function scenesDir(manifest: CurrentManifest): string {
  const dir = manifest.content.scenes
  if (!dir) throw new Error(`工程 "${manifest.id}": manifest 缺 scenes 目录`)
  return dir.endsWith('/') ? dir : `${dir}/`
}

function validateAuthorScene(
  value: unknown,
  actors: readonly ActorDef[],
  poisons: readonly PoisonDef[],
  mapIndex: MapIndexV1,
  path: string,
): AuthorSceneDef {
  const [scene] = validateAuthorScenes([value])
  if (!scene) throw new Error(`${path}: 场景为空`)
  if (!mapAssetById(mapIndex, scene.mapId))
    throw new Error(`${path}: mapId "${scene.mapId}" 不在地图索引`)
  validateAuthorDialogueReferences({
    scenes: [scene],
    items: [],
    sharedScripts: {},
    enemies: [],
    actors,
  })
  const conditionIssue = validateActorConditionCommandReferences(scene, actors, poisons, path)[0]
  if (conditionIssue) throw new Error(`${conditionIssue.where}: ${conditionIssue.message}`)
  return scene
}

function assertAmbience(value: unknown, where: string): asserts value is AmbienceDef {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error(`${where}: 期望对象`)
  if (!('id' in value) || typeof value.id !== 'string' || !value.id.trim())
    throw new Error(`${where}.id: 期望非空字符串`)
  if (!('name' in value) || typeof value.name !== 'string')
    throw new Error(`${where}.name: 期望字符串`)
  if (!('tint' in value) || !Array.isArray(value.tint) || value.tint.length !== 3)
    throw new Error(`${where}.tint: 期望三个颜色通道`)
  for (const [index, channel] of value.tint.entries()) {
    if (typeof channel !== 'number' || !Number.isFinite(channel) || channel < 0 || channel > 255)
      throw new Error(`${where}.tint[${index}]: 期望 0 到 255 之间的有限数值`)
  }
}

function validateAmbiences(value: unknown, where: string): AmbienceDef[] {
  if (value === undefined) return []
  if (!Array.isArray(value)) throw new Error(`${where}: 期望数组`)
  return value.map((entry: unknown, index) => {
    assertAmbience(entry, `${where}[${index}]`)
    return entry
  })
}

export function assembleCurrentProject(
  manifest: CurrentManifest,
  jsons: CurrentContentJsons,
): LoadedCurrentProjectCore {
  if (manifest.contentVersion !== CONTENT_VERSION)
    throw new Error(
      `工程 "${manifest.id}": current loader 只接受 contentVersion ${CONTENT_VERSION}`,
    )
  if (manifest.minimumSaveVersion !== CURRENT_PROJECT_MINIMUM_SAVE_VERSION)
    throw new Error(
      `工程 "${manifest.id}": contentVersion ${CONTENT_VERSION} 期望 minimumSaveVersion ${CURRENT_PROJECT_MINIMUM_SAVE_VERSION}`,
    )
  if (manifest.content.scripts !== undefined)
    throw new Error(`工程 "${manifest.id}": 当前 manifest 禁止 content.scripts`)
  if (!manifest.content.sharedScripts)
    throw new Error(`工程 "${manifest.id}": manifest 缺 sharedScripts 路径`)
  if (!manifest.content.worldVariables)
    throw new Error(`工程 "${manifest.id}": manifest 缺 worldVariables 注册表路径`)
  if (!manifest.content.maps) throw new Error(`工程 "${manifest.id}": manifest 缺地图索引路径`)

  const sceneIndexPath = `${scenesDir(manifest)}index.json`
  const sceneIndex = validateSceneIndex(jsons.sceneIndex, sceneIndexPath)
  const ids = sceneIndex.scenes.map((entry) => entry.id)
  const { defaultEntry } = validateCurrentManifestStartup(manifest, ids)

  const assetCatalog = validateAssetCatalog(jsons.assetCatalog)
  validateManifestAssetConfig(manifest.assets, assetCatalog)
  const mapIndex = validateMapIndex(jsons.maps)
  const actors = validateActors(jsons.actors)
  const actorsById = indexById(actors)
  const poisonList = validatePoisons(jsons.poisons ?? [])
  const poisonsById = Object.fromEntries(poisonList.map((poison) => [poison.id, poison]))
  const authorItems = validateAuthorItems(jsons.items)
  const authorEnemies = jsons.enemies === undefined ? [] : validateAuthorEnemies(jsons.enemies)
  const authorSharedScripts = validateAuthorSharedScripts(jsons.sharedScripts)
  const authorEntryScenes = new Map<string, AuthorSceneDef>()
  for (const entry of manifest.entryPoints) {
    if (authorEntryScenes.has(entry.scene)) continue
    if (!Object.hasOwn(jsons.entryScenes, entry.scene))
      throw new Error(`manifest.entryPoints[${entry.id}].scene: 缺场景文件 "${entry.scene}.json"`)
    const authorScene = validateAuthorScene(
      jsons.entryScenes[entry.scene],
      actors,
      poisonList,
      mapIndex,
      `manifest.entryPoints[${entry.id}].scene(${entry.scene})`,
    )
    if (authorScene.id !== entry.scene)
      throw new Error(
        `manifest.entryPoints[${entry.id}].scene: 场景文件 id 不符(期望 "${entry.scene}",得 "${authorScene.id}")`,
      )
    authorEntryScenes.set(entry.scene, authorScene)
  }
  validateAuthorDialogueReferences({
    scenes: [...authorEntryScenes.values()],
    items: authorItems,
    sharedScripts: authorSharedScripts,
    enemies: authorEnemies,
    actors,
  })
  for (const [value, where] of [
    [authorItems, 'items'],
    [authorEnemies, 'enemies'],
    [authorSharedScripts, 'sharedScripts'],
  ] as const) {
    const issue = validateActorConditionCommandReferences(value, actors, poisonList, where)[0]
    if (issue) throw new Error(`${issue.where}: ${issue.message}`)
  }

  const acquisitionContext = { items: authorItems }
  const items = resolveAuthorDialogueTree(authorItems, actorsById, 'items', acquisitionContext)
  const enemies = resolveAuthorDialogueTree(
    authorEnemies,
    actorsById,
    'enemies',
    acquisitionContext,
  )
  const sharedScripts = resolveAuthorDialogueTree(
    authorSharedScripts,
    actorsById,
    'sharedScripts',
    acquisitionContext,
  )
  const { skills, levelUp } = validateSkills(jsons.skills)
  const startupIssue = validateEntryPointStartWorldReferences(
    manifest.entryPoints,
    actors,
    authorItems,
    poisonList,
  )[0]
  if (startupIssue) throw new Error(`${startupIssue.where}: ${startupIssue.message}`)
  const initialMagicIssue = validateActorInitialMagicReferences(actors, skills)[0]
  if (initialMagicIssue) throw new Error(`${initialMagicIssue.where}: ${initialMagicIssue.message}`)
  const authorEntryScene = authorEntryScenes.get(defaultEntry.scene)
  if (!authorEntryScene)
    throw new Error(
      `manifest.defaultEntryId: 默认入口 "${defaultEntry.id}" 的场景 "${defaultEntry.scene}" 未加载`,
    )
  const entryScene = resolveAuthorDialogueTree(
    authorEntryScene,
    actorsById,
    `entryPoints[${defaultEntry.id}].scene`,
    acquisitionContext,
  )
  const locale = validateLocale(jsons.locale, { allowSoftWrap: true })
  const sprites = validateSprites(jsons.sprites, assetCatalog)
  const battleSprites = validateBattleSprites(jsons.battleSprites, assetCatalog)
  const equipIssue = validateEquipBattleSpriteReferences(items, actors, battleSprites)[0]
  if (equipIssue) throw new Error(`${equipIssue.where}: ${equipIssue.message}`)
  const enemyTeams =
    jsons.enemyTeams === undefined
      ? []
      : validateEnemyTeams(jsons.enemyTeams, new Set(enemies.map((enemy) => enemy.id)))
  const battleFields =
    jsons.battleFields === undefined ? [] : validateBattleFields(jsons.battleFields)
  const tilesets = validateTilesets(jsons.tilesets, assetCatalog)
  const ambiences = validateAmbiences(jsons.ambiences, manifest.content.ambiences ?? 'ambiences')
  const shops = validateShops(jsons.shops === undefined ? [] : jsons.shops)
  const migrationDiagnostics =
    jsons.migrationDiagnostics === undefined
      ? { version: 1 as const, diagnostics: [] }
      : validateMigrationDiagnostics(jsons.migrationDiagnostics)
  const worldVariables = validateWorldVariableRegistryV1(jsons.worldVariables)

  return {
    manifest,
    projectRoot: `projects/${manifest.id}`,
    sceneIds: ids,
    sceneIndex,
    entryScene,
    authorContent: {
      entryScenes: Object.fromEntries(authorEntryScenes),
      entryScene: authorEntryScene,
      actors,
      skills,
      sprites,
      battleSprites,
      enemyTeams,
      items: authorItems,
      enemies: authorEnemies,
      sharedScripts: authorSharedScripts,
    },
    mapIndex,
    actorsById,
    skills: indexById(skills),
    levelUp: levelUp as Record<string, LevelUpSkill[]>,
    items: indexById(items),
    locale,
    spritesById: indexById(sprites),
    battleSpritesById: indexById(battleSprites),
    enemiesById: indexById(enemies),
    enemyTeamsById: indexById(enemyTeams),
    battleFields,
    poisonsById,
    poisons: poisonList,
    ambiences,
    shops,
    tilesets,
    sharedScripts,
    migrationDiagnostics,
    assetCatalog,
    worldVariables,
  }
}

export async function loadCurrentProjectFrom(source: FileSource): Promise<LoadedCurrentProject> {
  return withStableProjectRead(source, () => loadCurrentProjectContents(source))
}

async function loadCurrentProjectContents(source: FileSource): Promise<LoadedCurrentProject> {
  const rawManifest = await source.readJson<unknown>('manifest.json')
  const { manifest } = validateCurrentManifestStartup(rawManifest)
  if (manifest.contentVersion !== CONTENT_VERSION)
    throw new Error(
      `工程 "${manifest.id}": current loader 只接受 contentVersion ${CONTENT_VERSION}`,
    )
  const content = manifest.content
  const requiredContentPath = (key: string): string => {
    const path = content[key]
    if (!path) throw new Error(`工程 "${manifest.id}": manifest 缺 ${key} 路径`)
    return path
  }
  requiredContentPath('scenes')
  const actorsPath = requiredContentPath('actors')
  const skillsPath = requiredContentPath('skills')
  const itemsPath = requiredContentPath('items')
  const localePath = requiredContentPath('locale')
  const spritesPath = requiredContentPath('sprites')
  const battleSpritesPath = requiredContentPath('battleSprites')
  const tilesetsPath = requiredContentPath('tilesets')
  const mapsPath = requiredContentPath('maps')
  const sharedScriptsPath = requiredContentPath('sharedScripts')
  const worldVariablesPath = requiredContentPath('worldVariables')

  const dir = scenesDir(manifest)
  const sceneIndexPath = `${dir}index.json`
  const sceneIndex = validateSceneIndex(
    await source.readJson<unknown>(sceneIndexPath),
    sceneIndexPath,
  )
  const ids = sceneIndex.scenes.map((entry) => entry.id)
  validateCurrentManifestStartup(manifest, ids)

  const entryScenes = Object.fromEntries(
    await Promise.all(
      [...new Set(manifest.entryPoints.map((entry) => entry.scene))].map(async (sceneId) => {
        const owner = manifest.entryPoints.find((entry) => entry.scene === sceneId)
        if (!owner) throw new Error(`manifest.entryPoints: 场景 "${sceneId}" 缺入口 owner`)
        const asset = sceneAssetById(sceneIndex, sceneId)
        if (!asset)
          throw new Error(`manifest.entryPoints[${owner.id}].scene: 未登记场景 "${sceneId}"`)
        try {
          return [sceneId, await source.readJson(asset.path)] as const
        } catch (error) {
          const detail = error instanceof Error ? error.message : String(error)
          throw new Error(
            `manifest.entryPoints[${owner.id}].scene: 无法读取 "${asset.path}": ${detail}`,
          )
        }
      }),
    ),
  )
  const [
    actors,
    skills,
    items,
    locale,
    sprites,
    battleSprites,
    enemies,
    enemyTeams,
    battleFields,
    poisons,
    ambiences,
    shops,
    tilesets,
    maps,
    sharedScripts,
    migrationDiagnostics,
    assetCatalog,
    worldVariables,
  ] = await Promise.all([
    source.readJson(actorsPath),
    source.readJson(skillsPath),
    source.readJson(itemsPath),
    source.readJson(localePath),
    source.readJson(spritesPath),
    source.readJson(battleSpritesPath),
    content.enemies ? source.readJson(content.enemies) : Promise.resolve(undefined),
    content.enemyTeams ? source.readJson(content.enemyTeams) : Promise.resolve(undefined),
    content.battleFields ? source.readJson(content.battleFields) : Promise.resolve(undefined),
    content.poisons ? source.readJson(content.poisons) : Promise.resolve(undefined),
    content.ambiences ? source.readJson(content.ambiences) : Promise.resolve(undefined),
    content.shops ? source.readJson(content.shops) : Promise.resolve(undefined),
    source.readJson(tilesetsPath),
    source.readJson(mapsPath),
    source.readJson(sharedScriptsPath),
    content.migrationDiagnostics
      ? source.readJson(content.migrationDiagnostics)
      : Promise.resolve(undefined),
    source.readJson(manifest.assets.catalog),
    source.readJson(worldVariablesPath),
  ])
  const core = assembleCurrentProject(manifest, {
    actors,
    sceneIndex,
    entryScenes,
    skills,
    items,
    locale,
    sprites,
    battleSprites,
    enemies,
    enemyTeams,
    battleFields,
    poisons,
    ambiences,
    shops,
    tilesets,
    maps,
    sharedScripts,
    migrationDiagnostics,
    assetCatalog,
    worldVariables,
  })
  const assetResolver = new AssetResolver(
    manifest.id,
    core.assetCatalog,
    manifest.assets.roles,
    source,
  )
  return {
    ...core,
    assetBase: { source, assetResolver },
    source,
    assetResolver,
    imageCache: new ProjectImageCache(assetResolver),
    battleSpriteCache: new BattleSpriteAssetCache(),
  }
}

export function loadCurrentProject(projectId: string): Promise<LoadedCurrentProject> {
  return loadCurrentProjectFrom(httpSource(`projects/${projectId}`))
}

export async function loadAuthorScene(
  project: LoadedCurrentProject,
  sceneId: string,
): Promise<AuthorSceneDef> {
  const asset = sceneAssetById(project.sceneIndex, sceneId)
  if (!asset) throw new Error(`loadAuthorScene: SceneId "${sceneId}" 不在 scene index`)
  const raw = await project.source.readJson(asset.path)
  const scene = validateAuthorScene(
    raw,
    Object.values(project.actorsById),
    project.poisons,
    project.mapIndex,
    asset.path,
  )
  if (scene.id !== sceneId)
    throw new Error(`loadAuthorScene: 场景文件 id 不符(期望 "${sceneId}",得 "${scene.id}")`)
  return scene
}

export async function loadScene(
  project: LoadedCurrentProject,
  sceneId: string,
): Promise<RuntimeSceneDef> {
  return resolveAuthorDialogueTree(
    await loadAuthorScene(project, sceneId),
    project.actorsById,
    `scene ${sceneId}`,
    { items: Object.values(project.items) },
  )
}

export async function loadAllAuthorScenes(
  project: LoadedCurrentProject,
): Promise<AuthorSceneDef[]> {
  const scenes: AuthorSceneDef[] = []
  for (const id of project.sceneIds) scenes.push(await loadAuthorScene(project, id))
  return scenes
}

export async function loadAllScenes(project: LoadedCurrentProject): Promise<RuntimeSceneDef[]> {
  const scenes: RuntimeSceneDef[] = []
  for (const id of project.sceneIds) scenes.push(await loadScene(project, id))
  return scenes
}

export async function loadStampTemplates(project: LoadedCurrentProject) {
  const path = project.manifest.content.stamps
  return path ? validateStampTemplates(await project.source.readJson<unknown>(path)) : []
}

export async function loadProjectMapById(
  project: Pick<LoadedCurrentProject, 'mapIndex' | 'assetBase'>,
  mapId: string,
): Promise<ProjectMap> {
  const asset = project.mapIndex.maps.find((entry) => entry.id === mapId)
  if (!asset) throw new Error(`loadProjectMapById: mapId "${mapId}" 不在 map index`)
  return loadProjectMap(project.assetBase, asset.path)
}
