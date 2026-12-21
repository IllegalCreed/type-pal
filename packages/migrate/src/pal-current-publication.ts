import type { CurrentManifest, SceneIndexV1 } from '@type-pal/content'
import {
  CONTENT_VERSION,
  CURRENT_PROJECT_MINIMUM_SAVE_VERSION,
  collectAssetReferences,
  mapAssetById,
  resolveAuthorDialogueTree,
  validateActors,
  validateAmbiences,
  validateAssetCatalog,
  validateAssetReferenceClosure,
  validateAuthorDialogueReferences,
  validateAuthorEnemies,
  validateAuthorItems,
  validateAuthorScenes,
  validateAuthorSharedScripts,
  validateBattleFields,
  validateBattleSprites,
  validateCurrentManifestStartup,
  validateEnemyTeams,
  validateEquipBattleSpriteReferences,
  validateLocale,
  validateManifestAssetConfig,
  validateMapIndex,
  validateMigrationDiagnostics,
  validatePoisons,
  validateProjectMap,
  validateReferences,
  validateSceneIndex,
  validateShops,
  validateSkills,
  validateSprites,
  validateStampTemplates,
  validateTilesets,
  validateWorldVariableRegistryV1,
} from '@type-pal/content'
import type { MigrationJson } from './migration-files.js'
import type { TransactionPrecondition } from './migration-transaction.js'
import type { buildPalContentSupply, PalContentSupplySources } from './pal-content-supply.js'
import { assertPalInPartyActorIdInvariant } from './pal-inparty-actor-id-invariant.js'
import { assertPalItemMessages } from './pal-item-message-source.js'
import {
  expectedPalAuthorItemSchemes,
  inspectPalItemSchemeRoots,
} from './pal-item-scheme-labels.js'
import { assertPalStoreBoundaryInvariant } from './pal-store-boundary.js'
import { PAL_WORLD_SCENE_SEMANTIC_SPRITE_ALIASES } from './pal-world-sprite-layouts.js'
import { assertPalWorldSpriteBindings } from './pal-world-sprite-semantic-alias.js'
export interface PalCurrentPublication {
  files: Map<string, MigrationJson>
  managedFiles: Set<string>
  supply: ReturnType<typeof buildPalContentSupply>
}

export interface PalCurrentPublicationValidation {
  scenes: number
  maps: number
  assets: number
  managedFiles: number
  referenceWarnings: number
  assetWarnings: number
}

const FORBIDDEN_CURRENT_PATH = /^(?:_transitions\/|content\/migrations\/|content\/scripts\/)/
function required(files: ReadonlyMap<string, MigrationJson>, path: string): unknown {
  if (!files.has(path)) throw new Error(`PAL current publication 缺文件 ${path}`)
  return files.get(path)
}

function requiredPath(path: string | undefined, label: string): string {
  if (!path) throw new Error(`PAL current manifest 缺 ${label} 路径`)
  return path
}

/** current canonical 内容的内存发布门；在资源写入和事务 journal 创建之前执行。 */
export function validatePalCurrentPublication(args: {
  publication: PalCurrentPublication
  manifest: CurrentManifest
  sources: PalContentSupplySources
}): PalCurrentPublicationValidation {
  const { files, managedFiles, supply } = args.publication
  const { manifest } = args
  if (
    manifest.contentVersion !== CONTENT_VERSION ||
    manifest.minimumSaveVersion !== CURRENT_PROJECT_MINIMUM_SAVE_VERSION
  )
    throw new Error(
      `PAL current publication 只接受 content${CONTENT_VERSION} / SAVE${CURRENT_PROJECT_MINIMUM_SAVE_VERSION}`,
    )
  validateCurrentManifestStartup(manifest)
  if ('migrations' in manifest || manifest.content.scripts !== undefined)
    throw new Error('PAL current manifest 禁止 migrations/content.scripts')
  const forbidden = [...managedFiles].filter((path) => FORBIDDEN_CURRENT_PATH.test(path))
  if (forbidden.length)
    throw new Error(`PAL current publication 含历史路径 ${forbidden.join(', ')}`)

  const catalog = validateAssetCatalog(required(files, manifest.assets.catalog))
  validateManifestAssetConfig(manifest.assets, catalog)
  const actors = validateActors(required(files, requiredPath(manifest.content.actors, 'actors')))
  const actorsById = Object.fromEntries(actors.map((actor) => [actor.id, actor]))
  const skills = validateSkills(required(files, requiredPath(manifest.content.skills, 'skills')))
  const authorItems = validateAuthorItems(
    required(files, requiredPath(manifest.content.items, 'items')),
  )
  const authorEnemies = validateAuthorEnemies(
    required(files, requiredPath(manifest.content.enemies, 'enemies')),
  )
  const locale = validateLocale(required(files, requiredPath(manifest.content.locale, 'locale')), {
    allowSoftWrap: true,
  })
  const sprites = validateSprites(
    required(files, requiredPath(manifest.content.sprites, 'sprites')),
    catalog,
  )
  const battleSprites = validateBattleSprites(
    required(files, requiredPath(manifest.content.battleSprites, 'battleSprites')),
    catalog,
  )
  const battleFields = validateBattleFields(
    required(files, requiredPath(manifest.content.battleFields, 'battleFields')),
  )
  const enemyTeams = validateEnemyTeams(
    required(files, requiredPath(manifest.content.enemyTeams, 'enemyTeams')),
    new Set(authorEnemies.map((enemy) => enemy.id)),
  )
  const tilesets = validateTilesets(
    required(files, requiredPath(manifest.content.tilesets, 'tilesets')),
    catalog,
  )
  const tilesetIds = new Set(tilesets.map((tileset) => tileset.id))
  const stamps = validateStampTemplates(
    required(files, requiredPath(manifest.content.stamps, 'stamps')),
  )
  for (const stamp of stamps)
    for (const tileset of stamp.tilesetRefs)
      if (!tilesetIds.has(tileset)) throw new Error(`组合 ${stamp.id} 引用未知瓦片集 ${tileset}`)
  const mapIndex = validateMapIndex(required(files, requiredPath(manifest.content.maps, 'maps')))
  if (mapIndex.maps.length !== args.sources.tilemaps.length)
    throw new Error(
      `PAL current 地图数量 ${mapIndex.maps.length} != 源 ${args.sources.tilemaps.length}`,
    )
  for (const entry of mapIndex.maps) {
    const map = validateProjectMap(required(files, entry.path))
    for (const tileset of map.tilesetRefs)
      if (!tilesetIds.has(tileset)) throw new Error(`${entry.path} 引用未知瓦片集 ${tileset}`)
  }

  const scenesDir = `${requiredPath(manifest.content.scenes, 'scenes').replace(/\/?$/, '/')}`
  const sceneIndexPath = `${scenesDir}index.json`
  const sceneIndex: SceneIndexV1 = validateSceneIndex(
    required(files, sceneIndexPath),
    sceneIndexPath,
  )
  const sceneIds = sceneIndex.scenes.map((entry) => entry.id)
  validateCurrentManifestStartup(manifest, sceneIds)
  const authorScenes = validateAuthorScenes(
    sceneIndex.scenes.map((entry) => required(files, entry.path)),
  )
  authorScenes.forEach((scene, index) => {
    if (scene.id !== sceneIndex.scenes[index]?.id)
      throw new Error(`场景 index/id 不符 ${String(sceneIndex.scenes[index]?.id)}`)
    if (!mapAssetById(mapIndex, scene.mapId))
      throw new Error(`场景 ${scene.id} 引用未知地图 ${scene.mapId}`)
  })
  const currentScenes = new Map(authorScenes.map((scene) => [scene.id, scene]))
  const missing = supply.scenes.filter((scene) => !currentScenes.has(scene.id))
  if (missing.length)
    throw new Error(
      `PAL SceneIndex 缺 raw-owned 场景: ${missing.map((scene) => scene.id).join(', ')}`,
    )
  assertPalWorldSpriteBindings({
    currentSprites: sprites,
    currentScenes,
    generatedSprites: supply.roleDefinitions,
    generatedScenes: new Map(supply.scenes.map((scene) => [scene.id, scene])),
    roleSpritesByNumber: supply.roleSpritesByNumber,
    aliases: PAL_WORLD_SCENE_SEMANTIC_SPRITE_ALIASES,
  })
  inspectPalItemSchemeRoots({
    items: authorItems,
    scenes: authorScenes,
    expectedSchemes: expectedPalAuthorItemSchemes(authorItems, authorScenes),
    expectedItemRoots: 11,
  })
  const sharedScripts = validateAuthorSharedScripts(
    required(files, requiredPath(manifest.content.sharedScripts, 'sharedScripts')),
  )
  assertPalInPartyActorIdInvariant({
    actors,
    commandRoots: [authorScenes, authorItems, authorEnemies, sharedScripts],
  })
  validateAuthorDialogueReferences({
    scenes: authorScenes,
    items: authorItems,
    sharedScripts,
    enemies: authorEnemies,
    actors,
  })
  const scriptContext = { items: authorItems }
  const scenes = resolveAuthorDialogueTree(authorScenes, actorsById, 'scenes', scriptContext)
  const items = resolveAuthorDialogueTree(authorItems, actorsById, 'items', scriptContext)
  const enemies = resolveAuthorDialogueTree(authorEnemies, actorsById, 'enemies', scriptContext)
  const runtimeSharedScripts = resolveAuthorDialogueTree(
    sharedScripts,
    actorsById,
    'sharedScripts',
    scriptContext,
  )
  const equipIssues = validateEquipBattleSpriteReferences(items, actors, battleSprites)
  if (equipIssues.length) throw new Error(`${equipIssues[0]!.where}: ${equipIssues[0]!.message}`)
  const poisons = validatePoisons(
    required(files, requiredPath(manifest.content.poisons, 'poisons')),
  )
  const shops = validateShops(required(files, requiredPath(manifest.content.shops, 'shops')))
  const ambiencePath = requiredPath(manifest.content.ambiences, 'ambiences')
  const ambiences = validateAmbiences(required(files, ambiencePath), ambiencePath)
  const migrationDiagnostics = validateMigrationDiagnostics(
    required(files, requiredPath(manifest.content.migrationDiagnostics, 'migrationDiagnostics')),
  )
  validateWorldVariableRegistryV1(
    required(files, requiredPath(manifest.content.worldVariables, 'worldVariables')),
  )
  // Check original stock before author edits. Reference validation uses the merged shops below.
  assertPalStoreBoundaryInvariant({
    shops: validateShops(required(supply.files, 'content/shops.json')),
    sourceStores: args.sources.stores,
    items: authorItems,
  })
  assertPalItemMessages(authorItems, supply.itemMessages)
  const referenceIssues = validateReferences({
    scenes,
    actors,
    skills: skills.skills,
    levelUp: skills.levelUp,
    items,
    locale,
    sprites,
    battleSprites,
    entryPoints: manifest.entryPoints,
    enemies,
    enemyTeams: enemyTeams,
    battleFields,
    poisons,
    ambiences,
    shops,
    tilesets,
    stamps,
    mapIndex,
    sharedScripts: runtimeSharedScripts,
    migrationDiagnostics,
  })
  const referenceErrors = referenceIssues.filter((issue) => issue.severity === 'error')
  if (referenceErrors.length)
    throw new Error(
      `PAL current 跨引用失败:\n${referenceErrors
        .slice(0, 50)
        .map((issue) => `${issue.where}: ${issue.message}`)
        .join('\n')}`,
    )
  const assetIssues = validateAssetReferenceClosure(
    catalog,
    collectAssetReferences({
      assets: manifest.assets,
      entryPoints: manifest.entryPoints,
      scenes,
      sharedScripts: runtimeSharedScripts,
      actors,
      enemies,
      items,
      skills: skills.skills,
      battleFields,
      tilesets,
      sprites,
      battleSprites,
    }),
  )
  const assetErrors = assetIssues.filter((issue) => issue.severity === 'error')
  if (assetErrors.length)
    throw new Error(
      `PAL current 资源闭包失败:\n${assetErrors
        .slice(0, 50)
        .map((issue) => `${issue.where}: ${issue.message}`)
        .join('\n')}`,
    )
  return {
    scenes: authorScenes.length,
    maps: mapIndex.maps.length,
    assets: Object.keys(catalog.assets).length,
    managedFiles: managedFiles.size,
    referenceWarnings: referenceIssues.length,
    assetWarnings: assetIssues.length,
  }
}

/** 资源目录是事务最后一项；每个 catalog 二进制必须先按目标 hash 物化。 */
export function palAssetPreconditions(
  publication: Pick<PalCurrentPublication, 'files'>,
): TransactionPrecondition[] {
  const catalog = validateAssetCatalog(required(publication.files, 'assets/index.json'))
  return Object.values(catalog.assets)
    .map((record) => ({ target: `projects/pal/${record.path}`, hash: record.sha256 }))
    .sort((left, right) => left.target.localeCompare(right.target))
}
