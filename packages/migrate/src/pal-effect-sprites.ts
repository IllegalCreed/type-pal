import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { PAL_PHYSICAL_EFFECT_ASSET_ID, palMagicEffectSpriteAssetId } from '@type-pal/content'
import { parsePalSpriteChunkStrict } from '@type-pal/shared'
import { fileSource, type PalBinaryAssetSource } from './pal-asset-source.js'

export function loadPalEffectSprites(repo: string) {
  const specs = [
    {
      id: PAL_PHYSICAL_EFFECT_ASSET_ID,
      file: 'effect.rle',
      label: 'PAL 物理命中特效',
      output: 'physical-hit.rle',
    },
    ...Array.from({ length: 55 }, (_, chunk) => {
      const source = String(chunk).padStart(2, '0')
      const output = String(chunk).padStart(3, '0')
      return {
        id: palMagicEffectSpriteAssetId(chunk),
        file: `fire-${source}.rle`,
        label: `PAL 法术特效 ${output}`,
        output: `magic-${output}.rle`,
      }
    }),
  ]
  const binaries: PalBinaryAssetSource[] = []
  let effectSpriteBytes = 0
  let effectSpriteFrames = 0
  for (const spec of specs) {
    const sourcePath = resolve(repo, `data/extracted/data/magic/${spec.file}`)
    const compressed = readFileSync(sourcePath)
    if (compressed[0] !== 0x1f || compressed[1] !== 0x8b)
      throw new Error(`${spec.label}: 期望 gzip RLE`)
    const frames = parsePalSpriteChunkStrict(gunzipSync(compressed))
    if (frames.length === 0) throw new Error(`${spec.label}: 不含帧`)
    effectSpriteBytes += compressed.byteLength
    effectSpriteFrames += frames.length
    binaries.push(
      fileSource(spec.id, sourcePath, {
        kind: 'effect-sprite',
        path: `assets/migrated/effect-sprites/${spec.output}`,
        mediaType: 'application/vnd.type-pal.rle',
        label: spec.label,
        origin: { kind: 'legacy-migrated', ref: `data/magic/${spec.file}` },
      }),
    )
  }
  if (binaries.length !== 56 || effectSpriteBytes !== 652_870 || effectSpriteFrames !== 922)
    throw new Error(
      `PAL 特效精灵基线漂移: assets=${binaries.length} bytes=${effectSpriteBytes} frames=${effectSpriteFrames}`,
    )
  return binaries
}
