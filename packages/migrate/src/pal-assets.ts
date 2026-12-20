import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import {
  type AssetCatalogV1,
  palMusicAssetId,
  palTilesetAssetId,
  palVideoAssetId,
  validateAssetCatalog,
} from '@type-pal/content'
import { parsePalSpriteChunkStrict } from '@type-pal/shared'
import { PAL_ASSET_ROLES } from './pal-asset-roles.js'
import { fileSource, type PalBinaryAssetSource } from './pal-asset-source.js'
import { loadPalEffectSprites } from './pal-effect-sprites.js'
import { loadPalFrameAnimations } from './pal-frame-animations.js'
import { loadPalSoundAssets } from './pal-sound-files.js'
import { loadPalBattleSprites, loadPalWorldSprites } from './pal-sprite-assets.js'
import { loadPalStaticImages } from './pal-static-images.js'

/** PAL 工程资源汇总入口。按全部分区校验编号、总字节与发布角色，写盘由物化阶段负责。 */
export function loadPalAssets(
  repo: string,
  midiIds: readonly number[],
  mapNums: readonly number[],
): {
  catalog: AssetCatalogV1
  binaries: PalBinaryAssetSource[]
  worldSpriteFrameCounts: number[]
} {
  const binaries = [...midiIds]
    .sort((left, right) => left - right)
    .map((track) => {
      const padded = String(track).padStart(3, '0')
      return fileSource(
        palMusicAssetId(track),
        resolve(repo, `data/extracted/music/${padded}.mid`),
        {
          kind: 'music',
          path: `assets/migrated/music/${padded}.mid`,
          mediaType: 'audio/midi',
          label: `PAL 音乐 ${padded}`,
          origin: { kind: 'legacy-migrated', ref: `music/${padded}.mid` },
        },
      )
    })
  binaries.push(
    fileSource('soundfont.default', resolve(repo, 'packages/reforge/public/soundfont.sf3'), {
      kind: 'soundfont',
      path: 'assets/runtime/soundfont.sf3',
      mediaType: 'audio/sf3',
      label: 'TimGM6mb',
      origin: { kind: 'licensed', ref: 'packages/reforge/public/soundfont.sf3' },
    }),
    fileSource('color.project-standard', resolve(repo, 'data/extracted/data/palette/0.json'), {
      kind: 'color-table',
      path: 'assets/migrated/colors/project-standard.json',
      mediaType: 'application/json',
      label: '工程标准色彩',
      origin: { kind: 'legacy-migrated', ref: 'palette/0.json' },
    }),
  )
  for (let video = 1; video <= 6; video++) {
    const padded = String(video).padStart(3, '0')
    binaries.push(
      fileSource(palVideoAssetId(video), resolve(repo, `data/extracted/videos/${video}.mp4`), {
        kind: 'video',
        path: `assets/migrated/videos/${padded}.mp4`,
        mediaType: 'video/mp4',
        label: `PAL 视频 ${padded}`,
        origin: { kind: 'legacy-migrated', ref: `videos/${video}.mp4` },
      }),
    )
  }
  binaries.push(...loadPalFrameAnimations(repo))
  binaries.push(...loadPalSoundAssets(repo).binaries)
  binaries.push(...loadPalStaticImages(repo).binaries)
  binaries.push(...loadPalEffectSprites(repo))
  const worldSprites = loadPalWorldSprites(repo)
  binaries.push(...worldSprites.binaries)
  binaries.push(...loadPalBattleSprites(repo).binaries)

  binaries.push(...loadPalTilesets(repo, mapNums))

  const ids = new Set<string>()
  for (const source of binaries) {
    if (ids.has(source.id)) throw new Error(`PAL 资源 AssetId 重复: ${source.id}`)
    ids.add(source.id)
  }
  const catalog: AssetCatalogV1 = {
    version: 1,
    assets: Object.fromEntries(binaries.map((asset) => [asset.id, asset.record])),
  }
  validateAssetCatalog(catalog)
  const catalogBytes = Object.values(catalog.assets).reduce((sum, record) => sum + record.bytes, 0)
  if (Object.keys(catalog.assets).length !== 1_934 || catalogBytes !== 69_092_169)
    throw new Error(
      `PAL 物理 catalog 基线漂移: records=${Object.keys(catalog.assets).length} bytes=${catalogBytes}`,
    )
  for (const [role, id] of Object.entries(PAL_ASSET_ROLES)) {
    if (!Object.hasOwn(catalog.assets, id)) throw new Error(`PAL 资源角色 ${role} 引用缺失: ${id}`)
  }
  return {
    catalog,
    binaries,
    worldSpriteFrameCounts: worldSprites.frameCounts,
  }
}

function loadPalTilesets(repo: string, mapNums: readonly number[]): PalBinaryAssetSource[] {
  const binaries: PalBinaryAssetSource[] = []
  let tilesetBytes = 0
  let tilesetFrames = 0
  const uniqueMapNums = [...new Set(mapNums)].sort((left, right) => left - right)
  if (uniqueMapNums.length !== mapNums.length) throw new Error('PAL tileset 迁移收到重复 mapNum')
  for (const mapNum of uniqueMapNums) {
    if (!Number.isInteger(mapNum) || mapNum <= 0)
      throw new Error(`PAL tileset mapNum 非法: ${mapNum}`)
    const sourcePath = resolve(repo, `data/extracted/data/tileset/${mapNum}.rle`)
    const compressed = readFileSync(sourcePath)
    if (compressed[0] !== 0x1f || compressed[1] !== 0x8b)
      throw new Error(`PAL tileset ${mapNum} 必须是 gzip RLE`)
    const frames = parsePalSpriteChunkStrict(gunzipSync(compressed))
    if (frames.length === 0) throw new Error(`PAL tileset ${mapNum} 不含帧`)
    tilesetBytes += compressed.byteLength
    tilesetFrames += frames.length
    const padded = String(mapNum).padStart(3, '0')
    binaries.push(
      fileSource(palTilesetAssetId(mapNum), sourcePath, {
        kind: 'tileset',
        path: `assets/migrated/tilesets/${padded}.rle`,
        mediaType: 'application/vnd.type-pal.rle',
        label: `PAL 瓦片集 ${padded}`,
        origin: { kind: 'legacy-migrated', ref: `tileset/${mapNum}.rle` },
      }),
    )
  }
  const expectedMapNums = Array.from({ length: 225 }, (_, index) => index + 1).filter(
    (mapNum) => mapNum !== 168 && mapNum !== 171,
  )
  if (
    uniqueMapNums.length !== expectedMapNums.length ||
    uniqueMapNums.some((mapNum, index) => mapNum !== expectedMapNums[index])
  )
    throw new Error('PAL tileset mapNum 集合期望 1..225 且仅缺 168/171')
  if (tilesetBytes !== 6_501_041)
    throw new Error(`PAL tileset 字节期望 6501041，收到 ${tilesetBytes}`)
  if (tilesetFrames !== 67_715) throw new Error(`PAL tileset 帧数期望 67715，收到 ${tilesetFrames}`)
  return binaries
}
