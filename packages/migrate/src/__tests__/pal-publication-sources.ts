/** 模拟提取器交给发布器的内存数据。资源记录只用于引用检查，不伪造可解码的实体文件。 */
import {
  type AssetCatalogV1,
  type AssetRecordV1,
  palFaceAssetId,
  palSpriteAssetId,
} from '@type-pal/content'
import type { PalContentSupplySources } from '../pal-content-supply.js'
import type { SourceItem, SourceScene } from '../pal-source-types.js'
import {
  PAL_WORLD_SCENE_SEMANTIC_SPRITE_ALIASES,
  PAL_WORLD_SPRITE_LAYOUT_OVERLAYS,
} from '../pal-world-sprite-layouts.js'
import { ROLE_SLUGS } from '../source-facts.js'
import { casualtyFixture } from './pal-casualty-fixture.js'
import { role } from './pal-source-fixtures.js'

const FAKE_SHA = 'a1'.padEnd(64, '0')
const FAKE_SHA_B = 'b2'.padEnd(64, '1')

export const ROLE_SPRITE_NUM_BY_SLUG = {
  'li-xiaoyao': 2,
  'zhao-linger': 3,
  'lin-yueru': 7,
  'wu-hou': 525,
  anu: 5,
  'gai-luojiao': 26,
} as const

type RoleSlugKey = keyof typeof ROLE_SPRITE_NUM_BY_SLUG

function spriteIdForSlug(slug: RoleSlugKey): string {
  return palSpriteAssetId(ROLE_SPRITE_NUM_BY_SLUG[slug])
}

/** 最小合法 catalog 记录；bytes/hash 是合成的，不指向真实文件。 */
function assetRecord(
  id: string,
  kind: AssetRecordV1['kind'],
  sha: string = FAKE_SHA,
): AssetRecordV1 {
  return {
    kind,
    path: `assets/generated/${id.replaceAll('.', '-')}.bin`,
    mediaType: 'application/octet-stream',
    bytes: 16,
    sha256: sha,
    origin: { kind: 'generated' },
  }
}

/** 合成 catalog：manifest 角色、六角色精灵、瓦片集、战斗精灵与片头视频所需资源全部就位。 */
export function syntheticCatalog(): AssetCatalogV1 {
  const assets: Record<string, AssetRecordV1> = {
    'soundfont.default': assetRecord('soundfont.default', 'soundfont', FAKE_SHA_B),
    'sound.pal.212': assetRecord('sound.pal.212', 'sound'),
    'color.project-standard': assetRecord('color.project-standard', 'color-table'),
    'video.pal.001': assetRecord('video.pal.001', 'video'),
    'video.pal.002': assetRecord('video.pal.002', 'video'),
    'video.pal.003': assetRecord('video.pal.003', 'video'),
    'tileset.pal.001': assetRecord('tileset.pal.001', 'tileset'),
    'battle-sprite.pal.player.000': assetRecord('battle-sprite.pal.player.000', 'battle-sprite'),
  }
  for (const track of [2, 3, 4, 37])
    assets[`music.pal.0${String(track).padStart(2, '0')}`] = assetRecord(
      `music.pal.${track}`,
      'music',
    )
  for (const track of [28, 29, 45, 47])
    assets[`sound.pal.0${String(track).padStart(2, '0')}`] = assetRecord(
      `sound.pal.${track}`,
      'sound',
    )
  for (const slug of ROLE_SLUGS)
    assets[spriteIdForSlug(slug)] = assetRecord(spriteIdForSlug(slug), 'sprite')
  // 角色 0..4 的小头像（PAL_PLAYER_FACE_FRAME_BY_ROLE_ID；角色 5 刻意无 face）。
  for (const slug of ROLE_SLUGS.slice(0, 5))
    assets[palFaceAssetId(slug)] = assetRecord(palFaceAssetId(slug), 'face')
  return { version: 1, assets }
}

export const STORE0_REWARD_IDS = [100, 105, 95, 112, 72, 131, 97, 102, 111] as const

/** 源商店：0 号奖励档 + 1..20 真实商店（与 Store0 边界断言的顺序合同一致）。 */
function syntheticStores() {
  return [
    { id: 0, items: [...STORE0_REWARD_IDS] },
    ...Array.from({ length: 20 }, (_unused, index) => ({ id: index + 1, items: [141] })),
  ]
}

function buildCommands() {
  const { commands, objectPlayers } = casualtyFixture()
  // 物品 270 资源池：0x34 [失败地址] + end；失败臂为旁白三元组。
  const item270Script = commands.length
  const poolBodyStart = commands.length + 2
  commands.push({ op: 'raw', opcode: 0x34, operands: [poolBodyStart] })
  commands.push({ op: 'end' })
  commands.push({ op: 'setDialogStyleNarration' })
  commands.push({ op: 'showDialog', text: '无任何效果' })
  commands.push({ op: 'end' })

  // 物品 268 炼蛊：五条 0x20 [材料,1,失败地址] + goto 共享产物段；末条失败臂是终局旁白。
  const item268Script = commands.length
  const ingredients = [117, 118, 119, 120, 121]
  const chainLength = ingredients.length
  const productStart = item268Script + chainLength * 2 + 3
  for (const [index, ingredient] of ingredients.entries()) {
    const failureAddress =
      index + 1 < chainLength ? item268Script + (index + 1) * 2 : item268Script + chainLength * 2
    // 首条带显式 label：物品 270 失败臂的“下一块”合同要求 label 与地址一致。
    commands.push(
      index === 0
        ? {
            label: `L_${item268Script}`,
            op: 'raw',
            opcode: 0x20,
            operands: [ingredient, 1, failureAddress],
          }
        : { op: 'raw', opcode: 0x20, operands: [ingredient, 1, failureAddress] },
    )
    commands.push({ op: 'goto', to: `L_${productStart}` })
  }
  commands.push({ op: 'setDialogStyleNarration' })
  commands.push({ op: 'showDialog', text: '炼蛊的材料不足' })
  commands.push({ op: 'end' })
  // 失败三元组之后的下一块必须带显式 label（与数组地址一致）。
  commands.push({ label: `L_${productStart}`, op: 'giveItem', itemId: 148, count: 1 })

  return { commands, objectPlayers, item268Script, item270Script }
}

function syntheticSourceItems(plan: ReturnType<typeof buildCommands>): SourceItem[] {
  const flags = () => ({
    usable: true,
    equipable: false,
    throwable: false,
    consuming: true,
    applyToAll: false,
    sellable: false,
    equipableBy: [false, false, false, false, false, false],
  })
  return [
    {
      id: 268,
      _name: '炼蛊皿',
      bitmap: 1,
      price: 0,
      scriptOnUse: plan.item268Script,
      scriptOnEquip: 0,
      scriptOnThrow: 0,
      scriptDesc: 0,
      flags: flags(),
    },
    {
      id: 270,
      _name: '紫金葫芦',
      bitmap: 2,
      price: 0,
      scriptOnUse: plan.item270Script,
      scriptOnEquip: 0,
      scriptOnThrow: 0,
      scriptDesc: 0,
      flags: flags(),
    },
  ]
}

function syntheticScenes(): SourceScene[] {
  const byScene = new Map<number, SourceScene>()
  for (const { semanticId, references } of PAL_WORLD_SCENE_SEMANTIC_SPRITE_ALIASES) {
    for (const { sceneId: id, entityId } of references) {
      const sceneId = Number(id.slice(1))
      let scene = byScene.get(sceneId)
      if (!scene) {
        scene = { sceneId, mapNum: 1, eventObjects: [] }
        byScene.set(sceneId, scene)
      }
      scene.eventObjects.push({
        id: Number(entityId.slice(1)),
        x: 0,
        y: 0,
        spriteNum: ROLE_SPRITE_NUM_BY_SLUG[semanticId],
        nSpriteFrames: 3,
      })
    }
  }
  return [...byScene.values()].sort((a, b) => a.sceneId - b.sceneId)
}

function syntheticWorldSpriteFrameCounts(): number[] {
  const frameCounts = Array.from({ length: 636 }, () => 3)
  for (const overlay of PAL_WORLD_SPRITE_LAYOUT_OVERLAYS)
    frameCounts[overlay.spriteNum - 1] = overlay.expectedFrameCount
  return frameCounts
}

export function itemMessageSources() {
  const plan = buildCommands()
  return {
    items: syntheticSourceItems(plan),
    commands: plan.commands,
    objectPlayers: plan.objectPlayers,
    stores: syntheticStores(),
  }
}

export function syntheticSupply(): PalContentSupplySources {
  const { items, commands, objectPlayers, stores } = itemMessageSources()
  const roles = ROLE_SLUGS.map((slug, id) =>
    role({
      id,
      _name: slug,
      avatar: 0,
      spriteNum: ROLE_SPRITE_NUM_BY_SLUG[slug],
      spriteNumInBattle: id,
      level: 1,
      hp: 100,
      maxHP: 100,
      mp: 50,
      maxMP: 50,
      attackStrength: 10,
      magicStrength: 10,
      defense: 10,
      dexterity: 10,
      fleeRate: 10,
      equipment: [0, 0, 0, 0, 0, 0],
      magic: [0],
    }),
  )
  return {
    migrate: {
      roles,
      levelUpExp: [0, 10, 30],
      items,
      commands,
    },
    scenes: syntheticScenes(),
    tilemaps: [
      {
        mapNum: 1,
        source: {
          width: 2,
          height: 2,
          tileset: 'tileset/1.rle',
          cells: [
            [
              { lower: 0, upper: 0 },
              { lower: 0, upper: 0 },
            ],
            [
              { lower: 0, upper: 0 },
              { lower: 0, upper: 0 },
            ],
          ],
        },
        sourceJsonBytes: 64,
      },
    ],
    objectPlayers,
    musicMidi: [],
    assetCatalog: syntheticCatalog(),
    binaryAssets: [],
    worldSpriteFrameCounts: syntheticWorldSpriteFrameCounts(),
    stores,
  }
}
