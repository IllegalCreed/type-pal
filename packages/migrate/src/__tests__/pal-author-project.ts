/** Synthetic author project for resource and reference validation. Each call owns its full JSON tree. */
import { readFileSync } from 'node:fs'
import {
  type BattleSpriteDef,
  type ItemData,
  palSpriteAssetId,
  palTilesetAssetId,
  type SpriteDef,
  validateCurrentManifestStartup,
  validateSceneIndex,
} from '@type-pal/content'
import type { MigrationSnapshot } from '../migration-baseline.js'
import type { MigrationJson } from '../migration-files.js'
import { applyPalCasualtyOverlays } from '../pal-casualty-scripts.js'
import { buildPalContentSupply } from '../pal-content-supply.js'
import { mapActor } from '../pal-role-mapping.js'
import type { SourceScene } from '../pal-source-types.js'
import { ROLE_SLUGS, sceneSlug } from '../source-facts.js'
import {
  ROLE_SPRITE_NUM_BY_SLUG,
  STORE0_REWARD_IDS,
  syntheticSupply,
} from './pal-publication-sources.js'

function assignedSchemes() {
  const names = syntheticItemNames()
  const rootIds = ['268', '270', ...STORE0_REWARD_IDS.map(String)]
  let n = 0
  return rootIds.map((itemId) => ({
    itemId,
    schemes: Array.from({ length: itemId === '268' ? 9 : 4 }, (_, order) => ({
      id: `scheme-${String(n++).padStart(2, '0')}`,
      order,
      label: `${names[itemId]}剧情方案${order === 0 ? '' : ` ${order + 1}`}`,
    })),
  }))
}

// A single buy/sell pair exercises both reference paths. Script command totals are author-owned.
function syntheticEntryScene() {
  const behaviors = Object.fromEntries(
    assignedSchemes().flatMap((entry) =>
      entry.schemes.map(({ id, label, order }) => [
        id,
        {
          label,
          order,
          flow: { kind: 'stages', initial: 'main', stages: [{ id: 'main', body: [] }] },
        },
      ]),
    ),
  )
  const openShops = [
    { kind: 'openShop', shop: 1, mode: 'buy' },
    { kind: 'openShop', shop: 0, mode: 'sell' },
  ]
  return {
    id: 's000',
    mapId: 'map-001',
    entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
    entities: [
      {
        id: 'e1',
        pos: { col: 1, row: 1, height: 0 },
        sprite: 'li-xiaoyao',
        facing: 'down',
        behaviors: {
          trigger: {
            ...behaviors,
            'shop-counter': {
              label: '出售与购买',
              order: 0,
              flow: { kind: 'stages', initial: 'main', stages: [{ id: 'main', body: openShops }] },
            },
          },
        },
      },
    ],
  }
}

function syntheticGeneratedSceneBodies(scenes: readonly SourceScene[]): Map<string, unknown> {
  const bodies = new Map<string, unknown>()
  for (const scene of scenes) {
    const id = sceneSlug(scene.sceneId)
    bodies.set(id, {
      id,
      mapId: 'map-001',
      entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
      entities: scene.eventObjects.map((entity) => ({
        id: `e${entity.id}`,
        pos: { col: 0, row: 0, height: 0 },
        sprite:
          ROLE_SLUGS.find((slug) => ROLE_SPRITE_NUM_BY_SLUG[slug] === entity.spriteNum) ??
          `sprite-${entity.spriteNum}`,
        facing: 'down',
      })),
    })
  }
  return bodies
}

function syntheticAuthorSprites(): SpriteDef[] {
  const semantic: SpriteDef[] = ROLE_SLUGS.map((slug) => ({
    id: slug,
    asset: palSpriteAssetId(ROLE_SPRITE_NUM_BY_SLUG[slug]),
    label: `${slug}(大世界)`,
    layout: { kind: 'directional', framesPerDir: 3 },
  }))
  return semantic
}

function syntheticItemNames(): Record<string, string> {
  const names: Record<string, string> = {
    268: '炼蛊皿',
    270: '紫金葫芦',
    112: '试炼果',
    72: '舍利子',
  }
  const rewardIds = STORE0_REWARD_IDS.filter((id) => id !== 112 && id !== 72)
  for (const [index, id] of rewardIds.entries()) names[String(id)] = `储物袋${index + 1}`
  return names
}

function priorMechanism(id: string) {
  if (id === '268')
    return {
      kind: 'craftRecipe',
      recipes: [117, 118, 119, 120, 121].map((n) => ({
        ingredients: [{ itemId: String(n), count: 1 }],
        products: [{ itemId: '148', count: 1 }],
      })),
      unavailableMessage: '炼蛊的材料不足',
    }
  if (id === '270')
    return {
      kind: 'drawFromResourcePool',
      resource: 'collectValue',
      maxRoll: 9,
      rewards: STORE0_REWARD_IDS.map((n) => ({ itemId: String(n), count: 1 })),
      unavailableMessage: '无任何效果',
    }
}

function syntheticAuthorItems() {
  const names = syntheticItemNames()
  const assignment = assignedSchemes()
  const items: ItemData[] = [
    // 商店 1..20 的公共货单物品。
    { id: '141', name: '隐蛊', desc: [], buyPrice: 0, sellPrice: 0, sellable: false },
    // 炼蛊配方材料 117..121 与产物 148。
    ...[117, 118, 119, 120, 121, 148].map((id, index) => ({
      id: String(id),
      name: `炼蛊材料${index + 1}`,
      desc: [],
      buyPrice: 0,
      sellPrice: 0,
      sellable: false,
    })),
  ]
  for (const id of Object.keys(names)) {
    items.push({
      id,
      name: names[id]!,
      desc: [],
      buyPrice: id === '112' || id === '72' ? 0 : 10,
      sellPrice: 0,
      sellable: false,
    })
  }
  return items.map((item) => {
    const entry = assignment.find((candidate) => candidate.itemId === item.id)
    if (!entry) return item
    const selectCommands = entry.schemes.map(({ id: behaviorId }) => ({
      kind: 'selectEntityBehavior' as const,
      target: { scene: 's000', entity: 'e1' },
      channel: 'trigger' as const,
      selection: { kind: 'use' as const, value: behaviorId },
    }))
    const privateScript = {
      kind: 'itemPrivateScript' as const,
      script: { id: 'use' as const, label: `${item.name}用途`, body: selectCommands },
    }
    const use = {
      target: 'scene' as const,
      consuming: true,
      effects: [privateScript],
    }
    const mechanism = priorMechanism(item.id)
    return mechanism
      ? { ...item, use: { ...use, effects: [mechanism, privateScript] } }
      : { ...item, use }
  })
}

/** player-fighter 0..5 战斗精灵定义（与角色 spriteNumInBattle 对齐）。 */
function syntheticBattleSprites(): BattleSpriteDef[] {
  return Array.from({ length: 6 }, (_unused, index) => ({
    id: `player-fighter-${index}`,
    label: `战斗精灵 ${index}`,
    asset: 'battle-sprite.pal.player.000',
    profile: {
      kind: 'player-fighter' as const,
      frames: {
        idle: 0,
        dying: 1,
        dead: 2,
        defend: 3,
        hurt: 4,
        preMagic: 5,
        magic: 6,
        attackWindup: 7,
        attackRush: 8,
        attackStrike: 9,
      },
      castEffectBase: 0,
      attackEffectBase: 0,
    },
  }))
}

export function syntheticAuthorFiles(): Map<string, unknown> {
  const sources = syntheticSupply()
  const { roles, commands, levelUpExp } = sources.migrate
  const { actors, locale } = applyPalCasualtyOverlays(
    roles.map((role) => mapActor(role, levelUpExp)),
    commands,
    sources.objectPlayers,
  )
  const bodies = syntheticGeneratedSceneBodies(sources.scenes)
  bodies.set('s000', syntheticEntryScene())
  const index = validateSceneIndex({
    version: 1,
    scenes: [...bodies.keys()].map((id) => ({
      id,
      name: `场景 ${id}`,
      path: `content/scenes/${id}.json`,
    })),
  })
  const files = new Map<string, unknown>()
  files.set('assets/index.json', sources.assetCatalog)
  files.set('content/actors.json', actors)
  files.set('content/sprites.json', syntheticAuthorSprites())
  files.set('content/scenes/index.json', index)
  for (const [id, body] of bodies) files.set(`content/scenes/${id}.json`, body)
  files.set('content/items.json', syntheticAuthorItems())
  files.set(
    'content/shops.json',
    Array.from({ length: 20 }, (_, i) => ({ id: i + 1, items: ['141'] })),
  )
  files.set('content/enemies.json', [])
  files.set('content/shared-scripts.json', {})
  files.set('content/skills.json', { version: 1, skills: [], levelUp: {} })
  files.set('content/locale.json', {
    ...locale,
    ...Object.fromEntries(ROLE_SLUGS.map((slug) => [`name.${slug}`, `名字${slug}`])),
  })
  files.set('content/battle-sprites.json', syntheticBattleSprites())
  files.set('content/battle-fields.json', [])
  files.set('content/enemy-teams.json', [])
  files.set('content/stamps.json', [])
  files.set('content/poisons.json', [])
  files.set('content/ambiences.json', [])
  files.set('content/migration-diagnostics.json', { version: 1, diagnostics: [] })
  files.set('content/world-variables.json', {})
  files.set('content/tilesets.json', [
    {
      id: 'tileset-001',
      name: 'PAL 瓦片集 1',
      category: 'builtin',
      asset: palTilesetAssetId(1),
    },
  ])
  return files
}

// The production merge loader works on independent JSON documents, with no shared object identities.
export function authorSnapshot(entries = syntheticAuthorFiles()): MigrationSnapshot {
  const files = new Map<string, MigrationJson>()
  for (const [path, value] of entries) files.set(path, JSON.parse(JSON.stringify(value)))
  return { files, managedFiles: new Set(files.keys()) }
}

export function syntheticPublication(entries = syntheticAuthorFiles()) {
  const sources = syntheticSupply()
  const supply = buildPalContentSupply(sources)
  const { manifest } = validateCurrentManifestStartup(
    JSON.parse(
      readFileSync(new URL('../../../../projects/pal/manifest.json', import.meta.url), 'utf8'),
    ),
  )
  // The synthetic source omits the optional defeat music.
  delete manifest.assets.roles['audio.defeatMusic']
  const files = new Map([...authorSnapshot(entries).files, ...structuredClone(supply.files)])
  return { manifest, sources, publication: { files, managedFiles: new Set(files.keys()), supply } }
}
