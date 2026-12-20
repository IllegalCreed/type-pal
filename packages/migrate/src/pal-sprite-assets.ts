import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { palBattleSpriteAssetId, palSpriteAssetId } from '@type-pal/content'
import { parseIndexedRleChunk, parseWorldSpriteChunk } from '@type-pal/shared'
import { isJsonObject } from './migration-files.js'
import { sha256 } from './migration-hash.js'
import { fileSource, type PalBinaryAssetSource } from './pal-asset-source.js'

interface PalWorldSpriteLegacyTailAnomaly {
  sprite: number
  frames: number
  malformedTailSlots: number
  trailingSentinel: boolean
}

interface PalBattleSpriteLegacyTailAnomaly {
  channel: 'player' | 'enemy'
  sprite: number
  frames: number
  declaredSlots: number
  malformedTailSlots: number
  trailingSentinel: boolean
}

/**
 * PAL 源数据的历史坏尾事实只冻结在迁移门禁；运行时不得按这些资源 id 特判。
 * 571使用PAL特殊offset后有两幅完整帧；正常零sentinel不属于坏尾。
 */
export const PAL_WORLD_SPRITE_LEGACY_TAIL_ANOMALIES = [
  { sprite: 23, frames: 12, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 35, frames: 5, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 79, frames: 16, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 110, frames: 12, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 112, frames: 12, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 114, frames: 12, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 116, frames: 12, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 133, frames: 4, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 139, frames: 12, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 141, frames: 12, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 143, frames: 12, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 241, frames: 7, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 360, frames: 12, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 384, frames: 24, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 414, frames: 12, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 418, frames: 1, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 419, frames: 1, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 422, frames: 1, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 442, frames: 4, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 450, frames: 23, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 483, frames: 2, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 509, frames: 4, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 510, frames: 4, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 538, frames: 12, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 552, frames: 12, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 575, frames: 12, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 579, frames: 6, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 609, frames: 12, malformedTailSlots: 1, trailingSentinel: false },
  { sprite: 631, frames: 7, malformedTailSlots: 1, trailingSentinel: false },
] as const satisfies readonly PalWorldSpriteLegacyTailAnomaly[]

export const PAL_WORLD_SPRITE_TUPLE_DIGEST =
  'c92c14b5dac5abc39006d94fdefaa699eb0bffddb925447ceb4070c32bb45d03'

export const PAL_BATTLE_SPRITE_PLAYER_TUPLE_DIGEST =
  '163f7282309fce5699c1c9a15e4142c219f692de97ac0d2e6d20e941c8dcd7b5'
export const PAL_BATTLE_SPRITE_ENEMY_TUPLE_DIGEST =
  'dd3b00f6f925c78ff5a3aa60cc7909fbee3924375c07a2c661bcb0bcf75f4302'
export const PAL_BATTLE_SPRITE_TUPLE_DIGEST =
  'ecbec106c6540de74adeec799bad19a22e7198272245c98b130522b0ac37a685'

export const PAL_BATTLE_SPRITE_LEGACY_TAIL_ANOMALIES = [
  {
    channel: 'enemy',
    sprite: 24,
    frames: 4,
    declaredSlots: 5,
    malformedTailSlots: 1,
    trailingSentinel: false,
  },
  {
    channel: 'enemy',
    sprite: 25,
    frames: 5,
    declaredSlots: 6,
    malformedTailSlots: 1,
    trailingSentinel: false,
  },
  {
    channel: 'enemy',
    sprite: 30,
    frames: 3,
    declaredSlots: 4,
    malformedTailSlots: 1,
    trailingSentinel: false,
  },
  {
    channel: 'enemy',
    sprite: 59,
    frames: 4,
    declaredSlots: 5,
    malformedTailSlots: 1,
    trailingSentinel: false,
  },
  {
    channel: 'enemy',
    sprite: 71,
    frames: 2,
    declaredSlots: 3,
    malformedTailSlots: 1,
    trailingSentinel: false,
  },
  {
    channel: 'enemy',
    sprite: 86,
    frames: 5,
    declaredSlots: 6,
    malformedTailSlots: 1,
    trailingSentinel: false,
  },
] as const satisfies readonly PalBattleSpriteLegacyTailAnomaly[]

export function loadPalWorldSprites(repo: string) {
  const root = resolve(repo, 'data/extracted/data/sprite')
  const expectedFiles = Array.from({ length: 636 }, (_, index) => `${index + 1}.rle`)
  const actualFiles = readdirSync(root)
    .filter((file) => file.endsWith('.rle'))
    .sort((left, right) => Number.parseInt(left, 10) - Number.parseInt(right, 10))
  if (
    actualFiles.length !== expectedFiles.length ||
    actualFiles.some((file, index) => file !== expectedFiles[index])
  )
    throw new Error('PAL 大世界精灵源集合期望完整 1..636')

  const binaries: PalBinaryAssetSource[] = []
  const spriteLegacyTailAnomalies: PalWorldSpriteLegacyTailAnomaly[] = []
  const frameCounts: number[] = []
  let spriteBytes = 0
  let spriteFrames = 0
  let spriteMalformedTailSlots = 0
  const spriteTuples: string[] = []
  for (let sprite = 1; sprite <= 636; sprite++) {
    const sourcePath = resolve(root, `${sprite}.rle`)
    const compressed = readFileSync(sourcePath)
    if (compressed[0] !== 0x1f || compressed[1] !== 0x8b)
      throw new Error(`PAL 大世界精灵 ${sprite} 必须是 gzip RLE`)
    const parsed = parseWorldSpriteChunk(gunzipSync(compressed), 'legacy-migrated')
    if (parsed.frames.length === 0) throw new Error(`PAL 大世界精灵 ${sprite} 不含有效帧`)
    frameCounts.push(parsed.frames.length)
    spriteBytes += compressed.byteLength
    spriteFrames += parsed.frames.length
    spriteMalformedTailSlots += parsed.skippedLegacyTailSlots
    spriteTuples.push(`${sprite}\0${compressed.byteLength}\0${sha256(compressed)}`)
    if (parsed.skippedLegacyTailSlots > 0)
      spriteLegacyTailAnomalies.push({
        sprite,
        frames: parsed.frames.length,
        malformedTailSlots: parsed.skippedLegacyTailSlots,
        trailingSentinel: parsed.trailingSentinel,
      })

    const padded = String(sprite).padStart(3, '0')
    binaries.push(
      fileSource(palSpriteAssetId(sprite), sourcePath, {
        kind: 'sprite',
        path: `assets/migrated/sprites/${padded}.rle`,
        mediaType: 'application/vnd.type-pal.rle',
        label: `PAL 大世界精灵 ${padded}`,
        origin: { kind: 'legacy-migrated', ref: `sprite/${sprite}.rle` },
      }),
    )
  }

  if (spriteBytes !== 1_332_725)
    throw new Error(`PAL 大世界精灵字节期望 1332725，收到 ${spriteBytes}`)
  if (spriteFrames !== 4_134) throw new Error(`PAL 大世界精灵帧数期望 4134，收到 ${spriteFrames}`)
  if (spriteMalformedTailSlots !== 29)
    throw new Error(`PAL 大世界精灵坏尾槽期望 29，收到 ${spriteMalformedTailSlots}`)
  const spriteTupleDigest = sha256(spriteTuples.join('\n'))
  if (spriteTupleDigest !== PAL_WORLD_SPRITE_TUPLE_DIGEST)
    throw new Error(
      `PAL 大世界精灵 tuple digest 漂移，期望 ${PAL_WORLD_SPRITE_TUPLE_DIGEST}，收到 ${spriteTupleDigest}`,
    )
  if (
    JSON.stringify(spriteLegacyTailAnomalies) !==
    JSON.stringify(PAL_WORLD_SPRITE_LEGACY_TAIL_ANOMALIES)
  )
    throw new Error('PAL 大世界精灵 legacy 坏尾集合或结构发生漂移')

  return {
    binaries,
    frameCounts,
    report: {
      sprites: binaries.length,
      spriteBytes,
      spriteFrames,
      spriteMalformedTailSlots,
      spriteTupleDigest,
      spriteLegacyTailAnomalies,
    },
  }
}

/**
 * F.MKF/ABC.MKF 提取后的战斗精灵逐字节登记。player 0 是合法资源，player/enemy
 * 同号必须保留 channel；只有 legacy-migrated 允许连续有效前缀后的历史坏尾。
 */
export function loadPalBattleSprites(repo: string) {
  const manifest: unknown = JSON.parse(
    readFileSync(resolve(repo, 'data/extracted/data/battle-sprites.json'), 'utf8'),
  )
  if (!isJsonObject(manifest) || !Array.isArray(manifest.sprites))
    throw new Error('PAL battle-sprites.json 期望 sprites 数组')
  const expected = [
    ...Array.from({ length: 19 }, (_, id) => ({ kind: 'player' as const, id })),
    ...Array.from({ length: 153 }, (_, index) => ({ kind: 'enemy' as const, id: index + 1 })),
  ]
  if (
    manifest.sprites.length !== expected.length ||
    manifest.sprites.some(
      (entry: unknown, index) =>
        !isJsonObject(entry) ||
        entry.kind !== expected[index]?.kind ||
        entry.id !== expected[index]?.id,
    )
  )
    throw new Error('PAL battle-sprites 源集合期望 player 0..18 后接 enemy 1..153')

  for (const [kind, ids] of [
    ['player', Array.from({ length: 19 }, (_, id) => id)],
    ['enemy', Array.from({ length: 153 }, (_, index) => index + 1)],
  ] as const) {
    const actualFiles = readdirSync(
      resolve(repo, `data/extracted/data/battle-sprite/${kind}`),
    ).sort((left, right) => left.localeCompare(right, 'en', { numeric: true }))
    const expectedFiles = ids.map((id) => `${id}.rle`)
    if (JSON.stringify(actualFiles) !== JSON.stringify(expectedFiles))
      throw new Error(`PAL battle-sprite/${kind} 目录集合发生漂移`)
  }

  const binaries: PalBinaryAssetSource[] = []
  const anomalies: PalBattleSpriteLegacyTailAnomaly[] = []
  const tuples: Record<'player' | 'enemy', string[]> = { player: [], enemy: [] }
  const frameCounts: Record<'player' | 'enemy', number[]> = { player: [], enemy: [] }
  let battleSpriteBytes = 0
  let battleSpriteRawBytes = 0
  let battleSpriteFrames = 0
  let battleSpriteMalformedTailSlots = 0
  for (const { kind, id } of expected) {
    const sourceRef = `battle-sprite/${kind}/${id}.rle`
    const sourcePath = resolve(repo, `data/extracted/data/${sourceRef}`)
    const compressed = readFileSync(sourcePath)
    if (compressed[0] !== 0x1f || compressed[1] !== 0x8b)
      throw new Error(`PAL ${kind} 战斗精灵 ${id} 必须是 gzip RLE`)
    const raw = gunzipSync(compressed)
    const parsed = parseIndexedRleChunk(raw, kind === 'player' ? 'canonical' : 'legacy-migrated')
    battleSpriteBytes += compressed.byteLength
    battleSpriteRawBytes += raw.byteLength
    battleSpriteFrames += parsed.frames.length
    frameCounts[kind].push(parsed.frames.length)
    battleSpriteMalformedTailSlots += parsed.skippedLegacyTailSlots
    tuples[kind].push(`${kind}\0${id}\0${compressed.byteLength}\0${sha256(compressed)}`)
    if (parsed.skippedLegacyTailSlots > 0)
      anomalies.push({
        channel: kind,
        sprite: id,
        frames: parsed.frames.length,
        declaredSlots: parsed.declaredSlots,
        malformedTailSlots: parsed.skippedLegacyTailSlots,
        trailingSentinel: parsed.trailingSentinel,
      })
    const padded = String(id).padStart(3, '0')
    binaries.push(
      fileSource(palBattleSpriteAssetId(kind, id), sourcePath, {
        kind: 'battle-sprite',
        path: `assets/migrated/battle-sprites/${kind}/${padded}.rle`,
        mediaType: 'application/vnd.type-pal.rle',
        label: `PAL ${kind === 'player' ? '我方' : '敌方'}战斗精灵 ${padded}`,
        origin: { kind: 'legacy-migrated', ref: sourceRef },
      }),
    )
  }
  if (
    battleSpriteBytes !== 900_973 ||
    battleSpriteRawBytes !== 2_313_598 ||
    battleSpriteFrames !== 775 ||
    battleSpriteMalformedTailSlots !== 6
  )
    throw new Error(
      `PAL 战斗精灵基线漂移: bytes=${battleSpriteBytes} raw=${battleSpriteRawBytes} frames=${battleSpriteFrames} bad-tail=${battleSpriteMalformedTailSlots}`,
    )
  if (JSON.stringify(anomalies) !== JSON.stringify(PAL_BATTLE_SPRITE_LEGACY_TAIL_ANOMALIES))
    throw new Error('PAL 战斗精灵 legacy 坏尾集合或结构发生漂移')
  const battleSpritePlayerTupleDigest = sha256(tuples.player.join('\n'))
  const battleSpriteEnemyTupleDigest = sha256(tuples.enemy.join('\n'))
  const battleSpriteTupleDigest = sha256([...tuples.player, ...tuples.enemy].join('\n'))
  if (
    battleSpritePlayerTupleDigest !== PAL_BATTLE_SPRITE_PLAYER_TUPLE_DIGEST ||
    battleSpriteEnemyTupleDigest !== PAL_BATTLE_SPRITE_ENEMY_TUPLE_DIGEST ||
    battleSpriteTupleDigest !== PAL_BATTLE_SPRITE_TUPLE_DIGEST
  )
    throw new Error('PAL 战斗精灵 tuple digest 漂移')
  return {
    binaries,
    report: {
      battleSprites: binaries.length,
      battleSpriteBytes,
      battleSpriteRawBytes,
      battleSpriteFrames,
      battleSpriteMalformedTailSlots,
      battleSpritePlayerTupleDigest,
      battleSpriteEnemyTupleDigest,
      battleSpriteTupleDigest,
      battleSpritePlayerFrameCounts: frameCounts.player,
      battleSpriteEnemyFrameCounts: frameCounts.enemy,
      battleSpriteLegacyTailAnomalies: anomalies,
    },
  }
}
