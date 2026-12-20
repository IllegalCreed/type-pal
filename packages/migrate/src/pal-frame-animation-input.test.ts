import { gzipSync, inflateSync } from 'node:zlib'
import { decodeFrameSequenceBlock, parseFrameSequence } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { json, put, sourceBytes, tempRepo } from './__tests__/pal-asset-fixtures.js'
import { loadPalFrameAnimations } from './pal-frame-animations.js'

const EXTRACTED = 'data/extracted'

/** 空 sub-MKF 动画块（1 个 0 字节 sub-chunk）：decodeRngFrames → 0 帧。 */
function emptyRngBlob(): Uint8Array {
  const subMkf = new Uint8Array(8)
  new DataView(subMkf.buffer).setUint32(0, 8, true)
  new DataView(subMkf.buffer).setUint32(4, 8, true)
  return gzipSync(subMkf)
}

/** 零帧块仅用于解码与清单不匹配的负例，不作为有效 TPFS 发布。 */
function buildFrameAnimationsTree(repo: string): void {
  json(repo, `${EXTRACTED}/data/rng-frames.json`, {
    chunks: Array.from({ length: 12 }, (_, index) => ({
      chunkIndex: index,
      frameCount: 0,
      frames: [],
    })),
  })
  for (const palette of [0, 2, 3, 6])
    json(repo, `${EXTRACTED}/data/palette/${palette}.json`, {
      colors: Array.from({ length: 256 }, () => [0, 0, 0]),
    })
  const blob = emptyRngBlob()
  for (let index = 0; index < 12; index++)
    put(repo, `${EXTRACTED}/data/animation/rng-${String(index).padStart(2, '0')}.rle`, blob)
}

test('烘焙 12 段动画，每段首帧使用原盘指定的色表，缺省段使用 0 号', async () => {
  const repo = tempRepo()
  const palettes = [0, 0, 0, 2, 0, 0, 3, 6, 0, 0, 0, 0]
  json(repo, `${EXTRACTED}/data/rng-frames.json`, {
    chunks: palettes.map((_, chunkIndex) => ({
      chunkIndex,
      frameCount: 1,
      frames: [{ index: 0 }],
    })),
  })
  for (const palette of new Set(palettes))
    json(repo, `${EXTRACTED}/data/palette/${palette}.json`, {
      colors: Array.from({ length: 256 }, (_, color) => [palette, color, 255 - palette]),
    })
  // One sub-MKF entry at bytes [8,14). The initial YJ2 code fd 00 emits a single RNG end opcode (0), leaving the frame at index 0.
  const singleFrame = gzipSync(Uint8Array.of(8, 0, 0, 0, 14, 0, 0, 0, 1, 0, 0, 0, 0xfd, 0))
  for (let i = 0; i < palettes.length; i++)
    put(repo, `${EXTRACTED}/data/animation/rng-${String(i).padStart(2, '0')}.rle`, singleFrame)
  const binaries = loadPalFrameAnimations(repo)
  expect(binaries).toHaveLength(12)
  for (const [index, palette] of palettes.entries()) {
    const asset = binaries[index]!
    expect(asset.id).toBe(`frame-animation.pal.${String(index).padStart(3, '0')}`)
    const parsed = parseFrameSequence(sourceBytes(asset))
    expect(parsed.index).toMatchObject({
      width: 320,
      height: 200,
      defaultFrameMs: 40,
      colorTreatment: 'preserve',
    })
    const frames = await decodeFrameSequenceBlock(parsed, 0, inflateSync)
    expect(frames).toHaveLength(1)
    expect(frames[0]?.slice(0, 4)).toEqual(Uint8Array.of(palette, 0, 255 - palette, 255))
  }
})

describe('PAL 动画清单与源帧对应', () => {
  test('动画清单缺少分段数组时指出来源', () => {
    const repo = tempRepo()
    json(repo, `${EXTRACTED}/data/rng-frames.json`, { chunks: null })
    expect(() => loadPalFrameAnimations(repo)).toThrow('PAL rng-frames.json 期望 chunks 数组')
  })
  test('RNG manifest 段数≠12 精确拒绝', () => {
    const repo = tempRepo()
    buildFrameAnimationsTree(repo)
    json(repo, `${EXTRACTED}/data/rng-frames.json`, {
      chunks: [{ chunkIndex: 0, frameCount: 0, frames: [] }],
    })
    expect(() => loadPalFrameAnimations(repo)).toThrow('PAL RNG manifest 期望 12 段，收到 1')
  })

  test('RNG manifest 段号不连续精确拒绝', () => {
    const repo = tempRepo()
    buildFrameAnimationsTree(repo)
    json(repo, `${EXTRACTED}/data/rng-frames.json`, {
      chunks: Array.from({ length: 12 }, (_, index) => ({
        chunkIndex: index === 0 ? 7 : index, // 首段即不符：守卫先于任何 blob 解码
        frameCount: 0,
        frames: [],
      })),
    })
    expect(() => loadPalFrameAnimations(repo)).toThrow(
      'PAL RNG manifest 段号不连续，期望 0，实际 7',
    )
  })

  test('RNG manifest 帧数与帧清单长度不符精确拒绝', () => {
    const repo = tempRepo()
    buildFrameAnimationsTree(repo)
    json(repo, `${EXTRACTED}/data/rng-frames.json`, {
      chunks: Array.from({ length: 12 }, (_, index) => ({
        chunkIndex: index,
        frameCount: index === 0 ? 2 : 0,
        frames: index === 0 ? [{ index: 0 }] : [],
      })),
    })
    expect(() => loadPalFrameAnimations(repo)).toThrow('PAL RNG 0: manifest 帧清单不连续')
  })

  test('RNG manifest 帧下标不连续精确拒绝', () => {
    const repo = tempRepo()
    buildFrameAnimationsTree(repo)
    json(repo, `${EXTRACTED}/data/rng-frames.json`, {
      chunks: Array.from({ length: 12 }, (_, index) => ({
        chunkIndex: index,
        frameCount: index === 0 ? 1 : 0,
        frames: index === 0 ? [{ index: 5 }] : [],
      })),
    })
    expect(() => loadPalFrameAnimations(repo)).toThrow('PAL RNG 0: manifest 帧清单不连续')
  })

  test('RNG 解码 0 帧 ≠ 登记 1 帧精确拒绝', () => {
    const repo = tempRepo()
    buildFrameAnimationsTree(repo)
    json(repo, `${EXTRACTED}/data/rng-frames.json`, {
      chunks: Array.from({ length: 12 }, (_, index) => ({
        chunkIndex: index,
        frameCount: 1,
        frames: [{ index: 0 }],
      })),
    })
    expect(() => loadPalFrameAnimations(repo)).toThrow('PAL RNG 000: 解码 0 帧，manifest 登记 1')
  })
})
