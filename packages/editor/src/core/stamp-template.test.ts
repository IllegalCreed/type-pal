import {
  buildBlankProjectMap,
  buildProjectMapLayer,
  insertProjectMapLayer,
  paintProjectMapCollision,
  paintProjectMapTiles,
} from '@type-pal/reforge'
import { describe, expect, test } from 'vitest'
import type { MapSelection } from './map-selection.js'
import {
  buildStampTemplateFromSelection,
  defaultStampTemplateAnchor,
  nextStampTemplateId,
} from './stamp-template.js'

function fixture() {
  const base = buildBlankProjectMap(3, 2, 'tileset-003')
  const withObjects = insertProjectMapLayer(base, buildProjectMapLayer(base, 'objects', '物件'))
  const painted = paintProjectMapTiles(withObjects, [
    { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: 'tileset-003', height: 0 },
    { layerId: 'floor', row: 1, col: 0, tileId: 2, tilesetId: 'tileset-003', height: 0 },
    { layerId: 'objects', row: 0, col: 1, tileId: 3, tilesetId: 'tileset-003', height: 8 },
  ])
  const map = paintProjectMapCollision(painted, [{ row: 1, col: 0, value: 2 }])
  const selection: Extract<MapSelection, { kind: 'cells' }> = {
    kind: 'cells',
    hitScope: 'visible-unlocked-layers',
    visualSlots: [
      { layerId: 'objects', row: 0, col: 1 },
      { layerId: 'floor', row: 1, col: 0 },
      { layerId: 'floor', row: 0, col: 0 },
      { layerId: 'floor', row: 0, col: 2 },
    ],
    gridPoints: [
      { row: 1, col: 0 },
      { row: 0, col: 0 },
    ],
  }
  return { map, selection }
}

const TILESET = 'ts'
const cells = (
  visualSlots: Array<{ layerId: string; row: number; col: number }>,
  gridPoints: Array<{ row: number; col: number }> = [],
) => ({
  kind: 'cells' as const,
  visualSlots,
  gridPoints,
  hitScope: 'active-layer' as const,
})

function paintedTwoLayer() {
  const base = buildBlankProjectMap(3, 3, TILESET)
  const withExtra = insertProjectMapLayer(base, buildProjectMapLayer(base, 'extra', '第二层'), 0)
  return paintProjectMapCollision(
    paintProjectMapTiles(withExtra, [
      { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: TILESET, height: 0 },
      { layerId: 'extra', row: 2, col: 1, tileId: 7, tilesetId: TILESET, height: 4 },
    ]),
    [{ row: 1, col: 0, value: 3 }],
  )
}

describe('cropping an authored stamp from map content', () => {
  test('多层实例、height 和显式 collision 0 按错排 offset 精确快照', () => {
    const { map, selection } = fixture()
    const template = buildStampTemplateFromSelection({
      map,
      selection,
      id: 'house-corner',
      name: '屋角',
      category: 'building',
      anchor: { row: 0, col: 0 },
      includeCollision: true,
      layerSlotNames: { floor: '地基槽', objects: '立面槽' },
    })
    expect(template.origin).toBe('authored')
    expect(template.tilesetRefs).toEqual(['tileset-003'])
    expect(template.layers.map((layer) => layer.id)).toEqual(['floor', 'objects'])
    expect(template.layers.map((layer) => layer.name)).toEqual(['地基槽', '立面槽'])
    expect(template.layers[0]?.tiles).toEqual([
      [1, null],
      [2, null],
    ])
    expect(template.layers[0]?.sources).toEqual([
      [0, null],
      [0, null],
    ])
    expect(template.layers[1]?.tiles).toEqual([
      [null, 3],
      [null, null],
    ])
    expect(template.layers[1]?.heights).toEqual([
      [0, 8],
      [0, 0],
    ])
    expect(template.collision).toEqual([
      [0, null],
      [2, null],
    ])
  })

  test('空视觉槽跳过；无非空视觉实例拒绝；collision 可显式排除', () => {
    const { map, selection } = fixture()
    const template = buildStampTemplateFromSelection({
      map,
      selection,
      id: 'visual-only',
      name: '仅视觉',
      anchor: defaultStampTemplateAnchor(selection)!,
      includeCollision: false,
    })
    expect(
      template.layers.flatMap((layer) => layer.tiles.flat()).filter((tile) => tile !== null),
    ).toHaveLength(3)
    expect(template.collision).toEqual([
      [null, null],
      [null, null],
    ])
    expect(defaultStampTemplateAnchor(selection)).toEqual({ row: 0, col: 0 })

    expect(() =>
      buildStampTemplateFromSelection({
        map,
        selection: {
          kind: 'cells',
          hitScope: 'active-layer',
          visualSlots: [{ layerId: 'floor', row: 0, col: 2 }],
          gridPoints: [{ row: 0, col: 2 }],
        },
        id: 'empty',
        name: '空',
        anchor: { row: 0, col: 2 },
        includeCollision: true,
      }),
    ).toThrow('非空视觉实例')
  })

  test('越界视觉槽与已删层精确拒绝；重复 ref 只保留一份', () => {
    const map = paintedTwoLayer()
    expect(() =>
      buildStampTemplateFromSelection({
        map,
        selection: cells([{ layerId: 'floor', row: 99, col: 0 }]),
        id: 't',
        name: 'T',
        anchor: { row: 0, col: 0 },
        includeCollision: false,
      }),
    ).toThrow('视觉槽 floor:99:0 已超出地图边界。')
    expect(() =>
      buildStampTemplateFromSelection({
        map,
        selection: cells([{ layerId: 'ghost', row: 0, col: 0 }]),
        id: 't',
        name: 'T',
        anchor: { row: 0, col: 0 },
        includeCollision: false,
      }),
    ).toThrow('选区引用的图层 "ghost" 不存在。')
    const template = buildStampTemplateFromSelection({
      map,
      selection: cells([
        { layerId: 'floor', row: 0, col: 0 },
        { layerId: 'floor', row: 0, col: 0 },
      ]),
      id: 't',
      name: 'T',
      anchor: { row: 0, col: 0 },
      includeCollision: false,
    })
    const floor = template.layers.find((layer) => layer.id === 'floor')!
    expect(floor.tiles.flat().filter((tile) => tile !== null)).toEqual([1])
  })

  test('层序按 map 层序而非 selection 序；layerSlotNames 回退与 trim；category trim/缺省；输出不别名', () => {
    const map = paintedTwoLayer() // extra 在数组前、floor 在后
    const template = buildStampTemplateFromSelection({
      map,
      selection: cells(
        [
          { layerId: 'floor', row: 0, col: 0 }, // selection 先 floor
          { layerId: 'extra', row: 2, col: 1 },
        ],
        [{ row: 1, col: 0 }],
      ),
      id: 't',
      name: '  T  ',
      category: '  cat  ',
      anchor: { row: 0, col: 0 },
      includeCollision: true,
      layerSlotNames: { extra: '  自定义  ', floor: '' }, // 空 trim 后回退源名
    })
    expect(template.layers.map((layer) => layer.id)).toEqual(['extra', 'floor']) // map 序
    expect(template.layers.map((layer) => layer.name)).toEqual(['自定义', '地板'])
    expect(template.name).toBe('T')
    expect(template.category).toBe('cat')
    expect(template.collision.flat().filter((value) => value !== null)).toEqual([3])
    const target = template.layers.find((layer) => layer.id === 'floor')!
    const tileRow = target.tiles[0]!
    tileRow[0] = 999
    expect(map.layers.find((layer) => layer.id === 'floor')!.tiles[0]![0]).toBe(1)
  })

  test('明确拒绝越界锚点', () => {
    const { map, selection } = fixture()
    expect(() =>
      buildStampTemplateFromSelection({
        map,
        selection,
        id: 'x',
        name: 'x',
        anchor: { row: 99, col: 0 },
        includeCollision: false,
      }),
    ).toThrow('组合锚点必须位于当前地图内。')
  })

  test('选区默认锚点取最上行的最左槽或碰撞点', () => {
    const selection: Extract<MapSelection, { kind: 'cells' }> = {
      kind: 'cells',
      hitScope: 'visible-unlocked-layers',
      visualSlots: [
        { layerId: 'floor', row: 2, col: 1 },
        { layerId: 'floor', row: 0, col: 2 },
      ],
      gridPoints: [
        { row: 1, col: 0 },
        { row: 0, col: 1 },
      ],
    }
    expect(defaultStampTemplateAnchor(selection)).toEqual({ row: 0, col: 1 })
  })

  test('空选区没有默认锚点', () => {
    const selection: Extract<MapSelection, { kind: 'cells' }> = {
      kind: 'cells',
      hitScope: 'visible-unlocked-layers',
      visualSlots: [],
      gridPoints: [],
    }
    expect(defaultStampTemplateAnchor(selection)).toBeUndefined()
  })

  test('nextStampTemplateId：NFKC/trim/小写/非法字符归一；空归 stamp；占用 -2 递增', () => {
    expect(nextStampTemplateId('  Hello World!  ', [])).toBe('hello-world')
    expect(nextStampTemplateId(' 大树 / 组合 ', [])).toBe('大树-组合')
    expect(nextStampTemplateId('///', [])).toBe('stamp')
    expect(nextStampTemplateId('①②③', [])).toBe('123') // NFKC
    expect(nextStampTemplateId('   ', [])).toBe('stamp')
    expect(nextStampTemplateId('tree', ['tree'])).toBe('tree-2')
    expect(nextStampTemplateId('tree', ['tree', 'tree-2'])).toBe('tree-3')
  })
})
