import type { AssetCatalogV1 } from '@type-pal/content'
import type { Palette } from '@type-pal/shared'
import { afterEach, describe, expect, test, vi } from 'vitest'
import {
  indexedBackgroundPng,
  readIndexedBackgroundFixture,
} from './__tests__/indexed-background-fixture.js'
import { AssetResolver } from './asset-resolver.js'
import { type AssetBase, bakeBgImageData, loadBattleBgFull } from './assets.js'
import { expectDefined } from './defined.js'
import type { FileSource } from './file-source.js'

const asset = 'battle-background.test'
const path = 'assets/generated/battle-background.test.png'
const palette: Palette = {
  colors: Array.from({ length: 256 }, (_, value): [number, number, number] => [
    value,
    (value * 3) & 0xff,
    255 - value,
  ]),
  cycles: [],
}

async function project(bytes: Uint8Array) {
  const digest = await crypto.subtle.digest('SHA-256', Uint8Array.from(bytes).buffer)
  const sha256 = [...new Uint8Array(digest)]
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')
  const catalog: AssetCatalogV1 = {
    version: 1,
    assets: {
      [asset]: {
        kind: 'battle-background',
        path,
        mediaType: 'image/png',
        bytes: bytes.byteLength,
        sha256,
        origin: { kind: 'generated' },
      },
    },
  }
  const readBytes = vi.fn(async (requested: string) => {
    if (requested !== path) throw new Error(`unexpected ${requested}`)
    return Uint8Array.from(bytes).buffer
  })
  const source: FileSource = {
    readText: async () => {
      throw new Error('unexpected text read')
    },
    readJson: async () => {
      throw new Error('unexpected JSON read')
    },
    readBytes,
    urlFor: async (requested) => requested,
  }
  const base: AssetBase = {
    source,
    assetResolver: new AssetResolver('battle-bg-test', catalog, {}, source),
  }
  return { base, readBytes }
}

/** Node 无浏览器位图接口；只替换宿主，解码输入由同一真实 PNG IDAT 字节独立还原。 */
function imageHost() {
  const close = vi.fn()
  const drawImage = vi.fn((bitmap: ImageBitmap) => {
    if (!('rgba' in bitmap) || !(bitmap.rgba instanceof Uint8ClampedArray))
      throw new Error('Expected decoded fixture pixels')
    currentPixels = bitmap.rgba
  })
  const getImageData = vi.fn((_x: number, _y: number, width: number, height: number) => ({
    width,
    height,
    data: currentPixels.slice(),
  }))
  const createImageData = vi.fn((width: number, height: number) => ({
    width,
    height,
    data: new Uint8ClampedArray(width * height * 4),
  }))
  const putImageData = vi.fn((_data: ImageData, _x: number, _y: number) => undefined)
  let currentPixels: Uint8ClampedArray<ArrayBufferLike> = new Uint8ClampedArray()
  const ctx = { drawImage, getImageData, createImageData, putImageData }
  const canvas = { width: 0, height: 0, getContext: () => ctx }
  const createElement = vi.fn(() => canvas)
  vi.stubGlobal('document', { createElement })
  const createImageBitmap = vi.fn(async (blob: Blob) => {
    const bytes = new Uint8Array(await blob.arrayBuffer())
    const bitmap = await readIndexedBackgroundFixture(bytes)
    return { ...bitmap, close }
  })
  vi.stubGlobal('createImageBitmap', createImageBitmap)
  return { canvas, createElement, createImageBitmap, close, drawImage, getImageData, putImageData }
}

afterEach(() => vi.unstubAllGlobals())

describe('当前战场背景索引图的 catalog→位图→调色板链', () => {
  test('真实 320×200 PNG 的索引字节逐像素着色，位图只解码并关闭一次', async () => {
    const indices = new Array<number>(320 * 200).fill(0)
    indices[0] = 7
    indices[1] = 233
    indices[indices.length - 1] = 41
    const bytes = await indexedBackgroundPng(320, 200, indices)
    const { base, readBytes } = await project(bytes)
    const host = imageHost()
    const loaded = await loadBattleBgFull(base, asset, palette)
    expect(readBytes).toHaveBeenCalledExactlyOnceWith(path)
    expect(host.createImageBitmap).toHaveBeenCalledTimes(1)
    expect(host.createElement).toHaveBeenCalledExactlyOnceWith('canvas')
    expect(host.drawImage).toHaveBeenCalledTimes(1)
    expect(host.getImageData).toHaveBeenCalledExactlyOnceWith(0, 0, 320, 200)
    expect(host.close).toHaveBeenCalledTimes(1)
    expect([loaded.w, loaded.h, loaded.canvas]).toEqual([320, 200, host.canvas])
    expect(loaded.indices).toHaveLength(320 * 200)
    expect([loaded.indices[0], loaded.indices[1], loaded.indices.at(-1)]).toEqual([7, 233, 41])
    const tinted = expectDefined(host.putImageData.mock.calls[0]?.[0])
    expect([...tinted.data.slice(0, 8)]).toEqual([
      ...palette.colors[7]!,
      255,
      ...palette.colors[233]!,
      255,
    ])
    expect(host.putImageData).toHaveBeenCalledWith(tinted, 0, 0)
    expect([...tinted.data.slice(-4)]).toEqual([...palette.colors[41]!, 255])
  })

  test('真实 PNG 尺寸偏差先关闭位图，绝不创建目标 canvas 或发布着色结果', async () => {
    const { base } = await project(await indexedBackgroundPng(319, 200, []))
    const host = imageHost()
    const outcome = await loadBattleBgFull(base, asset, palette).then(
      () => 'resolved',
      (error: unknown) => (error instanceof Error ? error.message : String(error)),
    )
    expect(outcome).toContain('实际 319×200')
    expect(host.close).toHaveBeenCalledTimes(1)
    expect(host.createElement).not.toHaveBeenCalled()
    expect(host.putImageData).not.toHaveBeenCalled()
  })

  test('解码异常保留资源身份与原始原因，不进入 canvas 绘制', async () => {
    const { base } = await project(await indexedBackgroundPng(320, 200, []))
    const host = imageHost()
    host.createImageBitmap.mockRejectedValueOnce(new Error('decoder unavailable'))
    await expect(loadBattleBgFull(base, asset, palette)).rejects.toThrow(
      `战场背景 AssetId "${asset}" 解码失败:decoder unavailable`,
    )
    expect(host.createElement).not.toHaveBeenCalled()
    expect(host.putImageData).not.toHaveBeenCalled()
  })

  test.each([
    { name: '2d context 不可用', contextAvailable: false, message: 'reforge: 2d context 不可用' },
    { name: 'drawImage 抛错', contextAvailable: true, message: 'canvas draw failed' },
  ])('$name 时保留原错因并关闭已解码的位图', async ({ contextAvailable, message }) => {
    const { base } = await project(await indexedBackgroundPng(320, 200, []))
    const host = imageHost()
    if (contextAvailable) {
      host.drawImage.mockImplementationOnce(() => {
        throw new Error(message)
      })
    } else {
      vi.stubGlobal('document', {
        createElement: () => ({ ...host.canvas, getContext: () => null }),
      })
    }

    await expect(loadBattleBgFull(base, asset, palette)).rejects.toThrow(message)
    expect(host.close).toHaveBeenCalledTimes(1)
    expect(host.putImageData).not.toHaveBeenCalled()
  })

  test.each([
    { name: 'RGB 非灰度', rgba: [8, 9, 8, 255] as const },
    { name: 'alpha 不透明度不足', rgba: [8, 8, 8, 127] as const },
  ])('$name 的像素在精确索引处拒绝，不写入调色板画布', async ({ rgba }) => {
    const original = await indexedBackgroundPng(320, 200, [4, 8], { index: 1, rgba })
    const { base } = await project(original)
    const host = imageHost()
    const rejected = await loadBattleBgFull(base, asset, palette).then(
      () => undefined,
      (failure: unknown) => failure,
    )
    expect(rejected).toEqual(
      new Error(`战场背景 AssetId "${asset}" 像素 1 不满足索引图契约(R=G=B, alpha=255)`),
    )
    expect(host.close).toHaveBeenCalledTimes(1)
    expect(host.putImageData).not.toHaveBeenCalled()
  })

  test('战场着色移动低四位索引并饱和边界，原始索引表不变', () => {
    imageHost()
    const context = document.createElement('canvas').getContext('2d')
    if (!context) throw new Error('缺测试画布')
    const indices = Uint8Array.of(0x2e, 0x21, 0x13)
    const rgba = (values: number[]) => values.flatMap((index) => [...palette.colors[index]!, 255])
    expect([...bakeBgImageData(context, indices, 3, 1, palette, 0).data]).toEqual(
      rgba([0x2e, 0x21, 0x13]),
    )
    expect([...bakeBgImageData(context, indices, 3, 1, palette, 3).data]).toEqual(
      rgba([0x2f, 0x24, 0x16]),
    )
    expect([...bakeBgImageData(context, indices, 3, 1, palette, -3).data]).toEqual(
      rgba([0x2b, 0x20, 0x10]),
    )
    expect(indices).toEqual(Uint8Array.of(0x2e, 0x21, 0x13))
  })
})
