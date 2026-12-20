import { validateProjectMap } from '@type-pal/content'
import type { Tilemap } from '@type-pal/shared'
import { describe, expect, test } from 'vitest'
import {
  convertSourceTilemap,
  decodeSourceMapWord,
  encodeProjectMapWord,
  sourceWordFromProjectMap,
} from './project-map-converter.js'

function twoRowSource(): Tilemap {
  // 位图索引、覆盖层的 +1 编码和半格碰撞位取自 reference/sdlpal/map.c。
  return {
    width: 2,
    height: 2,
    tileset: 'tileset/12.rle',
    cells: [
      [
        { lower: 0x0106_2203, upper: 0x0901_0f00 },
        { lower: 7, upper: 0x17ff_3300 },
      ],
      [
        { lower: 10, upper: 12 },
        { lower: 11, upper: 13 },
      ],
    ],
  }
}

describe('PAL 地图输入与格点投影', () => {
  test('两行逻辑格展开为四行半格，并保留输入和每格高度', () => {
    const source = twoRowSource()
    const originalCells = structuredClone(source.cells)
    const map = convertSourceTilemap(12, source)
    expect([map.width, map.height]).toEqual([2, 2])
    expect(map.layers[0]!.tiles).toEqual([
      [3, 7],
      [0, 256],
      [10, 11],
      [12, 13],
    ])
    expect(map.layers[0]!.heights).toEqual([
      [2, 0],
      [15, 3],
      [0, 0],
      [0, 0],
    ])
    expect(map.layers[1]!.tiles).toEqual([
      [5, null],
      [0, 510],
      [null, null],
      [null, null],
    ])
    expect(map.layers[1]!.heights).toEqual([
      [1, 0],
      [9, 7],
      [0, 0],
      [0, 0],
    ])
    expect(map.collision).toEqual([
      [1, 0],
      [0, 1],
      [0, 0],
      [0, 0],
    ])
    expect(validateProjectMap(map)).toEqual(map)
    expect(source.cells).toEqual(originalCells)
  })

  test.each(['width', 'height'])('拒绝源图的零维度 %s', (field) => {
    const source = twoRowSource()
    expect(() => convertSourceTilemap(12, { ...source, [field]: 0 })).toThrow(
      `tilemap.${field} 非正整数`,
    )
  })

  test('拒绝声明尺寸和实际行或列不符的源图', () => {
    const source = twoRowSource()
    expect(() => convertSourceTilemap(12, { ...source, width: 3 })).toThrow(
      'tilemap.cells[0]: 期望 3 列，收到 2',
    )
    expect(() => convertSourceTilemap(12, { ...source, height: 3 })).toThrow(
      'tilemap.cells: 期望 3 行，收到 2',
    )
  })

  test('独立读取碰撞位，区分空覆盖层与编号 0 的覆盖瓦片', () => {
    expect(decodeSourceMapWord(0x2001)).toMatchObject({ layer0Tile: 1, collision: 1 })
    expect(decodeSourceMapWord(0x0001)).toMatchObject({ layer0Tile: 1, collision: 0 })
    expect(decodeSourceMapWord(0x0001_0000)).toMatchObject({ layer1Tile: 0, encodedLayer1Tile: 1 })
    expect(decodeSourceMapWord(0)).toMatchObject({ layer1Tile: null, encodedLayer1Tile: 0 })
  })
})

describe('PAL 半格回编码边界', () => {
  test('覆盖层 0 表示空，最大可用编号比底层小一', () => {
    expect(() => encodeProjectMapWord(0x200, 0, null, 0, 0)).toThrow(
      'layer0 tile 超出旧格式可回编码范围: 512',
    )
    expect(() => encodeProjectMapWord(0, 0, 0x1ff, 0, 0)).toThrow(
      'layer1 tile 超出旧格式可回编码范围: 511',
    )
  })

  test('两层高度均须能装入四位', () => {
    expect(() => encodeProjectMapWord(0, 16, null, 0, 0)).toThrow(
      'height 超出旧格式可回编码范围 0..15',
    )
    expect(() => encodeProjectMapWord(0, 0, 0, 16, 0)).toThrow(
      'height 超出旧格式可回编码范围 0..15',
    )
  })

  test('缺失覆盖层不能按空覆盖瓦片回编', () => {
    const map = convertSourceTilemap(12, twoRowSource())
    map.layers.pop()
    expect(() => sourceWordFromProjectMap(map, 0, 0)).toThrow('源图回编码要求 layer-0/layer-1 两层')
  })
})
