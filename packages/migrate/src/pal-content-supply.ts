import type { AssetCatalogV1, MapIndexV1, SpriteDef, TilesetDef } from '@type-pal/content'
import { palTilesetAssetId } from '@type-pal/content'
import type { MigrationJson } from './migration-files.js'
import type { PalBinaryAssetSource } from './pal-asset-source.js'
import { applyPalCasualtyOverlays } from './pal-casualty-scripts.js'
import { buildPalItemMessageSources } from './pal-item-message-source.js'
import { mapNameFromSourceNumber } from './pal-map-names.js'
import { mapActor, mapRoleSpritesByNumber, mapSprites } from './pal-role-mapping.js'
import { buildPalSceneIndex } from './pal-scene-index.js'
import type { SourceStore } from './pal-shop-projection.js'
import { migratePalShops } from './pal-shop-projection.js'
import { palSoundAssetForSources } from './pal-sound-assets.js'
import type { SourceItem, SourceRole, SourceScene } from './pal-source-types.js'
import { PAL_WORLD_SCENE_SEMANTIC_SPRITE_ALIAS_IDS } from './pal-world-sprite-layouts.js'
import { createPalWorldSpriteRegistry } from './pal-world-sprite-registry.js'
import type { SourceMapAuditEntry } from './project-map-audit.js'
import { auditAndConvertSourceMaps } from './project-map-audit.js'
import { mapIdFromSourceNumber, tilesetIdFromSourceNumber } from './project-map-converter.js'
import type { SourceCmd } from './source-facts.js'
import { ROLE_SLUGS, sceneSlug } from './source-facts.js'

/** current 供应只需资源、静态布局及两个窄脚本消费者；完整转换域不在合同中。 */
export interface PalContentSupplySources {
  migrate: { roles: SourceRole[]; levelUpExp: number[]; items: SourceItem[]; commands: SourceCmd[] }
  scenes: SourceScene[]
  tilemaps: SourceMapAuditEntry[]
  objectPlayers: Array<{ scriptOnFriendDeath: number; scriptOnDying: number }>
  musicMidi: number[]
  assetCatalog: AssetCatalogV1
  binaryAssets: PalBinaryAssetSource[]
  worldSpriteFrameCounts: number[]
  stores: SourceStore[]
}

// Both PLAYERROLES and the casualty entry points use the original slot as roleId.
// This constraint only applies to extracted rows, never to the authored actor list.
function assertRoleSlots(roles: readonly SourceRole[]): void {
  if (roles.length !== ROLE_SLUGS.length) {
    const count = new Set(roles.map((role) => role.id)).size
    throw new Error(
      `PAL 原始角色分区数量漂移: actors=${count} roles=${roles.length} expected=${ROLE_SLUGS.length}`,
    )
  }
  for (const [index, role] of roles.entries()) {
    if (role.id !== index)
      throw new Error(`PAL 原始角色 roles[${index}].id 应为 ${index}，收到 ${role.id}`)
  }
}

/** 纯供应分区，场景仅给出真实静态引用证据，不产生作者正文或环境动作。 */
export function buildPalContentSupply(sources: PalContentSupplySources) {
  const convertedMaps = auditAndConvertSourceMaps(sources.tilemaps)
  const files = new Map<string, MigrationJson>()
  const put = (path: string, value: unknown): void => {
    files.set(path, JSON.parse(JSON.stringify(value)) as MigrationJson)
  }
  const soundAssetForNum = palSoundAssetForSources(sources)
  const { roles, levelUpExp, commands } = sources.migrate
  const mappedActors = roles.map((role) => mapActor(role, levelUpExp, soundAssetForNum))
  assertRoleSlots(roles)
  const actors = applyPalCasualtyOverlays(mappedActors, commands, sources.objectPlayers).actors
  const sprites = mapSprites(roles)
  const roleSpritesByNumber = mapRoleSpritesByNumber(roles, sprites)
  const registry = createPalWorldSpriteRegistry(sources.scenes, roleSpritesByNumber, {
    worldSpriteFrameCounts: sources.worldSpriteFrameCounts,
    sceneSemanticSpriteIds: PAL_WORLD_SCENE_SEMANTIC_SPRITE_ALIAS_IDS,
  })
  const seenEntities = new Set<number>()
  const scenes = [...sources.scenes]
    .sort((left, right) => left.sceneId - right.sceneId)
    .map((scene) => ({
      id: sceneSlug(scene.sceneId),
      mapId: mapIdFromSourceNumber(scene.mapNum),
      entities: scene.eventObjects.flatMap((entity) => {
        if (seenEntities.has(entity.id))
          throw new Error(`PAL EventObject ${entity.id + 1} 出现在多个场景`)
        seenEntities.add(entity.id)
        return entity.spriteNum > 0
          ? [{ id: `e${entity.id}`, sprite: registry.spriteRef(entity) }]
          : []
      }),
    }))
  // 只保留源实体实际懒取到的角色 legacy 域；未使用的 overlay 注册不是 generated 定义。
  const roleAssets = new Set(sprites.map(({ asset }) => asset))
  const roleDefinitions: SpriteDef[] = [
    ...sprites,
    ...[...registry.spriteDefs.values()].filter(({ asset }) => roleAssets.has(asset)),
  ]
  const mapIndex: MapIndexV1 = {
    version: 1,
    maps: sources.tilemaps.map(({ mapNum }) => ({
      id: mapIdFromSourceNumber(mapNum),
      name: mapNameFromSourceNumber(mapNum),
      path: `content/maps/${mapIdFromSourceNumber(mapNum)}.json`,
    })),
  }
  const tilesets: TilesetDef[] = sources.tilemaps.map(({ mapNum, source }) => {
    const expectedPath = `tileset/${mapNum}.rle`
    if (source.tileset !== expectedPath)
      throw new Error(`map ${mapNum}: tileset 路径期望 ${expectedPath}，收到 ${source.tileset}`)
    return {
      id: tilesetIdFromSourceNumber(mapNum),
      name: `PAL 瓦片集 ${mapNum}`,
      category: 'builtin',
      asset: palTilesetAssetId(mapNum),
    }
  })
  put('assets/index.json', sources.assetCatalog)
  put('content/actors.json', actors)
  put('content/shops.json', migratePalShops(sources.stores))
  put('content/maps/index.json', mapIndex)
  put('content/tilesets.json', tilesets)
  for (const { mapNum } of sources.tilemaps) {
    const map = convertedMaps.maps.get(mapNum)
    if (!map) throw new Error(`地图转换结果缺 map ${mapNum}`)
    put(`content/maps/${mapIdFromSourceNumber(mapNum)}.json`, map)
  }
  return {
    files,
    managedFiles: new Set(files.keys()),
    mapReport: convertedMaps.report,
    sceneIndex: buildPalSceneIndex(scenes, mapIndex),
    scenes,
    roleDefinitions,
    roleSpritesByNumber,
    itemMessages: buildPalItemMessageSources(
      sources.migrate.items,
      sources.migrate.commands,
      sources.stores,
    ),
  }
}
