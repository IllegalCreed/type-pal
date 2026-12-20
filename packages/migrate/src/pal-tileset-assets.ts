import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { palTilesetAssetId } from '@type-pal/content'
import { parsePalSpriteChunkStrict } from '@type-pal/shared'
import { fileSource, type PalBinaryAssetSource } from './pal-asset-source.js'

/** 地图号沿用 PAL 原编号。168、171 缺席，后续瓦片集不能按文件序号前移。 */
export function loadPalTilesets(repo: string, mapNums: readonly number[]): PalBinaryAssetSource[] {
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
