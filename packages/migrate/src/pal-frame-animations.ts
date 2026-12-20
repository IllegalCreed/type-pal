import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { deflateSync, gunzipSync } from 'node:zlib'
import {
  encodeFrameSequenceSync,
  FRAME_SEQUENCE_MEDIA_TYPE,
  palFrameAnimationAssetId,
} from '@type-pal/content'
import { decodeRngFrames, type Palette, RNG_HEIGHT, RNG_WIDTH } from '@type-pal/shared'
import { isJsonObject } from './migration-files.js'
import { generatedSource } from './pal-asset-source.js'
import { readPaletteColors } from './pal-indexed-palette.js'

const PAL_RNG_LEGACY_PALETTE: Readonly<Record<number, number>> = { 3: 2, 6: 3, 7: 6 }
function bakeRgbaFrames(
  bytes: Uint8Array,
  palette: Palette['colors'],
  label: string,
): Uint8Array[] {
  const decoded = decodeRngFrames(bytes)
  return decoded.map((frame, frameIndex) => {
    if (frame.index !== frameIndex)
      throw new Error(`${label}: RNG 帧索引不连续，期望 ${frameIndex}，实际 ${frame.index}`)
    const rgba = new Uint8Array(RNG_WIDTH * RNG_HEIGHT * 4)
    for (let pixel = 0; pixel < frame.pixels.length; pixel++) {
      const color = palette[frame.pixels[pixel] ?? 0]
      if (!color) throw new Error(`${label}: 帧 ${frameIndex} 引用了非法颜色`)
      const offset = pixel * 4
      rgba[offset] = color[0]
      rgba[offset + 1] = color[1]
      rgba[offset + 2] = color[2]
      rgba[offset + 3] = 255
    }
    return rgba
  })
}

export function loadPalFrameAnimations(repo: string) {
  const manifestPath = resolve(repo, 'data/extracted/data/rng-frames.json')
  const manifest: unknown = JSON.parse(readFileSync(manifestPath, 'utf8'))
  if (!isJsonObject(manifest) || !Array.isArray(manifest.chunks))
    throw new Error('PAL rng-frames.json 期望 chunks 数组')
  if (manifest.chunks.length !== 12)
    throw new Error(`PAL RNG manifest 期望 12 段，收到 ${manifest.chunks.length}`)
  const paletteCache = new Map<number, Palette['colors']>()
  return manifest.chunks.map((chunk: unknown, index) => {
    if (!isJsonObject(chunk)) throw new Error(`PAL RNG ${index}: 期望分段记录`)
    if (chunk.chunkIndex !== index)
      throw new Error(`PAL RNG manifest 段号不连续，期望 ${index}，实际 ${chunk.chunkIndex}`)
    if (
      !Array.isArray(chunk.frames) ||
      chunk.frames.length !== chunk.frameCount ||
      chunk.frames.some(
        (frame: unknown, frameIndex) => !isJsonObject(frame) || frame.index !== frameIndex,
      )
    )
      throw new Error(`PAL RNG ${index}: manifest 帧清单不连续`)
    const legacyPalette = PAL_RNG_LEGACY_PALETTE[index] ?? 0
    let palette = paletteCache.get(legacyPalette)
    if (!palette) {
      palette = readPaletteColors(
        resolve(repo, `data/extracted/data/palette/${legacyPalette}.json`),
      )
      paletteCache.set(legacyPalette, palette)
    }
    const padded = String(index).padStart(3, '0')
    const compressedSource = readFileSync(
      resolve(repo, `data/extracted/data/animation/rng-${String(index).padStart(2, '0')}.rle`),
    )
    const rgbaFrames = bakeRgbaFrames(gunzipSync(compressedSource), palette, `PAL RNG ${padded}`)
    if (rgbaFrames.length !== chunk.frameCount)
      throw new Error(
        `PAL RNG ${padded}: 解码 ${rgbaFrames.length} 帧，manifest 登记 ${chunk.frameCount}`,
      )
    const asset = palFrameAnimationAssetId(index)
    const tpfs = encodeFrameSequenceSync(
      {
        width: RNG_WIDTH,
        height: RNG_HEIGHT,
        defaultFrameMs: 40,
        colorTreatment: 'preserve',
        frames: rgbaFrames.map((rgba) => ({ rgba })),
      },
      (raw) => deflateSync(raw, { level: 9 }),
    )
    return generatedSource(asset, tpfs, {
      kind: 'frame-animation',
      path: `assets/migrated/frame-animations/${padded}.tpfs`,
      mediaType: FRAME_SEQUENCE_MEDIA_TYPE,
      label: `PAL 帧动画 ${padded}`,
      origin: {
        kind: 'legacy-migrated',
        ref: `animation/rng-${String(index).padStart(2, '0')}.rle`,
      },
    })
  })
}
