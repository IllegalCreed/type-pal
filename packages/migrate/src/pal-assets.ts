import { resolve } from 'node:path'
import {
  type AssetCatalogV1,
  palMusicAssetId,
  palVideoAssetId,
  validateAssetCatalog,
} from '@type-pal/content'
import { PAL_ASSET_ROLES } from './pal-asset-roles.js'
import { fileSource, type PalBinaryAssetSource } from './pal-asset-source.js'
import { loadPalEffectSprites } from './pal-effect-sprites.js'
import { loadPalFrameAnimations } from './pal-frame-animations.js'
import { loadPalSoundAssets } from './pal-sound-files.js'
import { loadPalBattleSprites, loadPalWorldSprites } from './pal-sprite-assets.js'
import { loadPalStaticImages } from './pal-static-images.js'
import { loadPalTilesets } from './pal-tileset-assets.js'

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
