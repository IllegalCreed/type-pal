import {
  buildBlankProjectMap,
  buildProjectMapLayer,
  insertProjectMapLayer,
  moveProjectMapLayer,
  paintProjectMapCollision,
  paintProjectMapTiles,
  projectMapStampPlacements,
  resizeProjectMap,
  withProjectMapStampPlacements,
} from '@type-pal/reforge'
import { describe, expect, test } from 'vitest'
import { legalBlankMap } from './__tests__/cursor-map-logic-fixtures.js'
import {
  changeMapSelection,
  changeStampPlacementSelection,
  clipMapSelection,
  gridPointKey,
  isMapSelectionDrag,
  type MapSelection,
  mapSelectionBounds,
  selectAllMapContent,
  selectionForGridPoints,
  selectionForStampPlacementGridPoints,
  selectionModeFromModifiers,
  stampPlacementAllMemberSelection,
  summarizeMapSelection,
  visualSlotKey,
} from './map-selection.js'

function twoLayerMap() {
  const base = buildBlankProjectMap(3, 2, 'tiles')
  return insertProjectMapLayer(base, buildProjectMapLayer(base, 'objects', '物件'))
}

const cells = (
  visualSlots: { layerId: string; row: number; col: number }[],
  gridPoints: { row: number; col: number }[],
): MapSelection => ({ kind: 'cells', visualSlots, gridPoints, hitScope: 'active-layer' })

const TILESET = 'ts'
const paint = (map: ReturnType<typeof buildBlankProjectMap>) =>
  paintProjectMapCollision(
    paintProjectMapTiles(map, [
      { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: TILESET, height: 0 },
      { layerId: 'floor', row: 1, col: 0, tileId: 2, tilesetId: TILESET, height: 3 },
      { layerId: 'floor', row: 0, col: 1, tileId: null, tilesetId: null, height: 0 },
    ]),
    [
      { row: 0, col: 0, value: 1 },
      { row: 2, col: 0, value: 2 },
    ],
  )

describe('map selection sets and selection input', () => {
  test('placement 复数选区增减与集合切换去重，且与 cells domain 永不混合', () => {
    const selected = changeStampPlacementSelection({ kind: 'none' }, ['a', 'a'], 'replace')
    expect(selected).toEqual({ kind: 'stamp-placements', placementIds: ['a'] })
    const added = changeStampPlacementSelection(selected, ['b'], 'add')
    expect(added).toEqual({ kind: 'stamp-placements', placementIds: ['a', 'b'] })
    expect(changeStampPlacementSelection(added, ['a'], 'subtract')).toEqual({
      kind: 'stamp-placements',
      placementIds: ['b'],
    })
    expect(changeStampPlacementSelection(added, ['a', 'b'], 'subtract')).toEqual({ kind: 'none' })
    expect(changeStampPlacementSelection(selected, ['b'], 'toggle')).toEqual({
      kind: 'stamp-placements',
      placementIds: ['a', 'b'],
    })
    expect(changeStampPlacementSelection(added, ['a'], 'toggle')).toEqual({
      kind: 'stamp-placements',
      placementIds: ['b'],
    })
    const expanded = changeStampPlacementSelection(added, ['b', 'c'], 'toggle')
    expect(expanded).toEqual({ kind: 'stamp-placements', placementIds: ['a', 'b', 'c'] })
    expect(changeStampPlacementSelection(expanded, ['b', 'c'], 'toggle')).toEqual({
      kind: 'stamp-placements',
      placementIds: ['a'],
    })

    const cellInput = {
      visualSlots: [{ layerId: 'floor', row: 0, col: 0 }],
      gridPoints: [{ row: 0, col: 0 }],
      hitScope: 'active-layer' as const,
    }
    expect(changeMapSelection(added, cellInput, 'add')).toEqual({ kind: 'cells', ...cellInput })
    expect(
      changeStampPlacementSelection(
        cells(cellInput.visualSlots, cellInput.gridPoints),
        ['a'],
        'add',
      ),
    ).toEqual({
      kind: 'stamp-placements',
      placementIds: ['a'],
    })
  })

  test('replace/add/subtract 分通道去重，减空归 none，且不修改输入', () => {
    const original = cells([{ layerId: 'floor', row: 0, col: 0 }], [{ row: 0, col: 0 }])
    const addInput = {
      visualSlots: [
        { layerId: 'floor', row: 0, col: 0 },
        { layerId: 'objects', row: 0, col: 0 },
        { layerId: 'objects', row: 0, col: 0 },
      ],
      gridPoints: [
        { row: 0, col: 0 },
        { row: 0, col: 0 },
      ],
      hitScope: 'visible-unlocked-layers' as const,
    }
    const added = changeMapSelection(original, addInput, 'add')
    expect(added).toEqual({
      kind: 'cells',
      visualSlots: [
        { layerId: 'floor', row: 0, col: 0 },
        { layerId: 'objects', row: 0, col: 0 },
      ],
      gridPoints: [{ row: 0, col: 0 }],
      hitScope: 'visible-unlocked-layers',
    })
    expect(original).toEqual(cells([{ layerId: 'floor', row: 0, col: 0 }], [{ row: 0, col: 0 }]))

    const onlyCollision = changeMapSelection(
      added,
      {
        visualSlots: [
          { layerId: 'floor', row: 0, col: 0 },
          { layerId: 'objects', row: 0, col: 0 },
        ],
        gridPoints: [],
        hitScope: 'active-layer',
      },
      'subtract',
    )
    expect(onlyCollision).toEqual({
      kind: 'cells',
      visualSlots: [],
      gridPoints: [{ row: 0, col: 0 }],
      hitScope: 'visible-unlocked-layers',
    })
    expect(
      changeMapSelection(
        onlyCollision,
        { visualSlots: [], gridPoints: [{ row: 0, col: 0 }], hitScope: 'active-layer' },
        'subtract',
      ),
    ).toEqual({ kind: 'none' })
  })

  test('toggle 对未全选 incoming 整批追加，全选时整批移除', () => {
    const original = cells(
      [
        { layerId: 'floor', row: 0, col: 0 },
        { layerId: 'floor', row: 0, col: 1 },
      ],
      [
        { row: 0, col: 0 },
        { row: 0, col: 1 },
      ],
    )
    const incoming = {
      visualSlots: [
        { layerId: 'floor', row: 0, col: 1 },
        { layerId: 'floor', row: 1, col: 0 },
      ],
      gridPoints: [
        { row: 0, col: 1 },
        { row: 1, col: 0 },
      ],
      hitScope: 'active-layer' as const,
    }
    const expanded = changeMapSelection(original, incoming, 'toggle')
    expect(expanded).toEqual(
      cells(
        [
          { layerId: 'floor', row: 0, col: 0 },
          { layerId: 'floor', row: 0, col: 1 },
          { layerId: 'floor', row: 1, col: 0 },
        ],
        [
          { row: 0, col: 0 },
          { row: 0, col: 1 },
          { row: 1, col: 0 },
        ],
      ),
    )
    expect(changeMapSelection(expanded, incoming, 'toggle')).toEqual(
      cells([{ layerId: 'floor', row: 0, col: 0 }], [{ row: 0, col: 0 }]),
    )

    expect(
      changeMapSelection(
        cells([{ layerId: 'floor', row: 0, col: 0 }], [{ row: 0, col: 0 }]),
        {
          visualSlots: [{ layerId: 'objects', row: 0, col: 0 }],
          gridPoints: [{ row: 0, col: 0 }],
          hitScope: 'visible-unlocked-layers',
        },
        'toggle',
      ),
    ).toEqual({
      kind: 'cells',
      visualSlots: [
        { layerId: 'floor', row: 0, col: 0 },
        { layerId: 'objects', row: 0, col: 0 },
      ],
      gridPoints: [{ row: 0, col: 0 }],
      hitScope: 'visible-unlocked-layers',
    })
  })

  test('active 与跨层作用域保留空槽；跨层同格 collision 仍只有一份', () => {
    const map = twoLayerMap()
    expect(
      selectionForGridPoints(map, [{ row: 1, col: 1 }], {
        activeLayerId: 'floor',
        hitScope: 'active-layer',
      }),
    ).toEqual({
      visualSlots: [{ layerId: 'floor', row: 1, col: 1 }],
      gridPoints: [{ row: 1, col: 1 }],
      hitScope: 'active-layer',
    })
    expect(
      selectionForGridPoints(map, [{ row: 1, col: 1 }], {
        activeLayerId: 'floor',
        hitScope: 'visible-unlocked-layers',
      }),
    ).toEqual({
      visualSlots: [
        { layerId: 'floor', row: 1, col: 1 },
        { layerId: 'objects', row: 1, col: 1 },
      ],
      gridPoints: [{ row: 1, col: 1 }],
      hitScope: 'visible-unlocked-layers',
    })
  })

  test('隐藏/锁定/缺失活动层不产生普通命中，跨层排除不可写层', () => {
    const map = twoLayerMap()
    const hidden = new Set(['floor'])
    const locked = new Set(['objects'])
    expect(
      selectionForGridPoints(map, [{ row: 0, col: 0 }], {
        activeLayerId: 'floor',
        hitScope: 'active-layer',
        hiddenLayerIds: hidden,
      }),
    ).toEqual({ visualSlots: [], gridPoints: [], hitScope: 'active-layer' })
    expect(
      selectionForGridPoints(map, [{ row: 0, col: 0 }], {
        activeLayerId: 'missing',
        hitScope: 'active-layer',
      }).visualSlots,
    ).toEqual([])
    expect(
      selectionForGridPoints(map, [{ row: 0, col: 0 }], {
        activeLayerId: 'floor',
        hitScope: 'visible-unlocked-layers',
        lockedLayerIds: locked,
      }).visualSlots,
    ).toEqual([{ layerId: 'floor', row: 0, col: 0 }])
  })

  test('手势修饰键与屏幕阈值不受地图缩放影响', () => {
    expect(selectionModeFromModifiers({ shiftKey: false, ctrlKey: false, metaKey: false })).toBe(
      'replace',
    )
    expect(selectionModeFromModifiers({ shiftKey: true, ctrlKey: false, metaKey: false })).toBe(
      'add',
    )
    expect(selectionModeFromModifiers({ shiftKey: false, ctrlKey: true, metaKey: false })).toBe(
      'toggle',
    )
    expect(selectionModeFromModifiers({ shiftKey: false, ctrlKey: false, metaKey: true })).toBe(
      'toggle',
    )
    expect(selectionModeFromModifiers({ shiftKey: true, ctrlKey: true, metaKey: false })).toBe(
      'toggle',
    )
    expect(selectionModeFromModifiers({ shiftKey: true, ctrlKey: false, metaKey: true })).toBe(
      'toggle',
    )
    expect(isMapSelectionDrag({ x: 10, y: 10 }, { x: 12, y: 12 })).toBe(false)
    expect(isMapSelectionDrag({ x: 10, y: 10 }, { x: 14, y: 10 })).toBe(true)
  })

  test('空 incoming 的 toggle 按 subtract 处理：内容与 hitScope 原样保留', () => {
    const before: MapSelection = {
      kind: 'cells',
      visualSlots: [{ layerId: 'floor', row: 0, col: 1 }],
      gridPoints: [{ row: 1, col: 1 }],
      hitScope: 'visible-unlocked-layers',
    }
    const next = changeMapSelection(
      before,
      { visualSlots: [], gridPoints: [], hitScope: 'active-layer' },
      'toggle',
    )
    expect(next).toEqual(before)
  })
})

describe('selection membership and grid bounds', () => {
  test('普通 cells 在对应槽被 placement 接管后自动裁去，不能保留双重选择身份', () => {
    const populated = paintProjectMapCollision(
      paintProjectMapTiles(twoLayerMap(), [
        { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
        { layerId: 'floor', row: 0, col: 1, tileId: 2, tilesetId: 'tiles', height: 0 },
      ]),
      [
        { row: 0, col: 0, value: 1 },
        { row: 0, col: 1, value: 2 },
      ],
    )
    const map = withProjectMapStampPlacements(populated, [
      {
        id: 'owner',
        anchor: { row: 0, col: 0 },
        visualSlots: [{ layerId: 'floor', row: 0, col: 0 }],
        gridPoints: [{ row: 0, col: 0 }],
      },
    ])
    expect(
      clipMapSelection(
        cells(
          [
            { layerId: 'floor', row: 0, col: 0 },
            { layerId: 'floor', row: 0, col: 1 },
          ],
          [
            { row: 0, col: 0 },
            { row: 0, col: 1 },
          ],
        ),
        map,
      ),
    ).toEqual(cells([{ layerId: 'floor', row: 0, col: 1 }], [{ row: 0, col: 1 }]))
  })

  test('组内 cells 只从指定 placement 的当前层成员与碰撞 membership 派生', () => {
    let populated = paintProjectMapTiles(twoLayerMap(), [
      { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
      { layerId: 'objects', row: 0, col: 0, tileId: 2, tilesetId: 'tiles', height: 1 },
      { layerId: 'floor', row: 1, col: 0, tileId: 3, tilesetId: 'tiles', height: 0 },
    ])
    populated = paintProjectMapCollision(populated, [
      { row: 0, col: 0, value: 0 },
      { row: 1, col: 0, value: 1 },
    ])
    const map = withProjectMapStampPlacements(populated, [
      {
        id: 'a',
        anchor: { row: 0, col: 0 },
        visualSlots: [
          { layerId: 'floor', row: 0, col: 0 },
          { layerId: 'objects', row: 0, col: 0 },
        ],
        gridPoints: [{ row: 0, col: 0 }],
      },
      {
        id: 'b',
        anchor: { row: 1, col: 0 },
        visualSlots: [{ layerId: 'floor', row: 1, col: 0 }],
        gridPoints: [{ row: 1, col: 0 }],
      },
    ])
    const placementA = projectMapStampPlacements(map).find((placement) => placement.id === 'a')
    expect(
      selectionForStampPlacementGridPoints(map, placementA, [{ row: 0, col: 0 }], 'floor'),
    ).toEqual({
      visualSlots: [{ layerId: 'floor', row: 0, col: 0 }],
      gridPoints: [{ row: 0, col: 0 }],
      hitScope: 'active-layer',
    })
    expect(
      selectionForStampPlacementGridPoints(
        map,
        placementA,
        [
          { row: 0, col: 0 },
          { row: 1, col: 0 },
        ],
        'objects',
      ),
    ).toEqual({
      visualSlots: [{ layerId: 'objects', row: 0, col: 0 }],
      gridPoints: [{ row: 0, col: 0 }],
      hitScope: 'active-layer',
    })
  })

  test('删层只裁 visual；缩图同时裁 visual/grid；tile 变空与重排不裁 stable ref', () => {
    const map = paintProjectMapTiles(twoLayerMap(), [
      { layerId: 'floor', row: 0, col: 0, tileId: 3, tilesetId: 'tiles', height: 0 },
    ])
    const selection = cells(
      [
        { layerId: 'floor', row: 0, col: 0 },
        { layerId: 'objects', row: 3, col: 2 },
        { layerId: 'ghost', row: 0, col: 0 },
      ],
      [
        { row: 0, col: 0 },
        { row: 3, col: 2 },
      ],
    )
    const clipped = clipMapSelection(selection, map)
    expect(clipped).toEqual(
      cells(
        [
          { layerId: 'floor', row: 0, col: 0 },
          { layerId: 'objects', row: 3, col: 2 },
        ],
        [
          { row: 0, col: 0 },
          { row: 3, col: 2 },
        ],
      ),
    )
    expect(clipMapSelection(clipped, map)).toBe(clipped)
    const cleared = paintProjectMapTiles(map, [
      { layerId: 'floor', row: 0, col: 0, tileId: null, tilesetId: null, height: 0 },
    ])
    const reordered = moveProjectMapLayer(cleared, 'objects', 0)
    expect(clipMapSelection(clipped, reordered)).toBe(clipped)
    const small = resizeProjectMap(reordered, 2, 1)
    expect(clipMapSelection(clipped, small)).toEqual(
      cells([{ layerId: 'floor', row: 0, col: 0 }], [{ row: 0, col: 0 }]),
    )
  })

  test('组内派生与全成员选区对已删除的 placement 都安全回退', () => {
    const map = placedMap()
    expect(
      selectionForStampPlacementGridPoints(map, undefined, [{ row: 1, col: 0 }], 'floor'),
    ).toEqual({ visualSlots: [], gridPoints: [], hitScope: 'active-layer' })
    expect(stampPlacementAllMemberSelection(undefined)).toEqual({ kind: 'none' })

    // 已知 placement：只取选中点上的成员，跨点普通格不进选区。
    const placement = {
      id: 'duo',
      anchor: { row: 0, col: 0 },
      visualSlots: [{ layerId: 'floor', row: 0, col: 0 }],
      gridPoints: [{ row: 1, col: 0 }],
    }
    const derived = selectionForStampPlacementGridPoints(
      map,
      placement,
      [
        { row: 1, col: 0 },
        { row: 2, col: 0 },
      ],
      'floor',
    )
    expect(derived.visualSlots).toEqual([])
    expect(derived.gridPoints).toEqual([{ row: 1, col: 0 }])
  })

  test('clipMapSelection 在无需裁剪时返回原选区身份', () => {
    const map = placedMap()
    const selection: MapSelection = {
      kind: 'cells',
      visualSlots: [{ layerId: 'floor', row: 1, col: 2 }],
      gridPoints: [{ row: 1, col: 2 }],
      hitScope: 'active-layer',
    }
    expect(clipMapSelection(selection, map)).toBe(selection)
    const placements: MapSelection = { kind: 'stamp-placements', placementIds: ['duo'] }
    expect(clipMapSelection(placements, map)).toBe(placements)
  })

  test('bounds 只对 cells 选区存在', () => {
    expect(mapSelectionBounds({ kind: 'none' })).toBeUndefined()
    expect(mapSelectionBounds({ kind: 'stamp-placements', placementIds: ['duo'] })).toBeUndefined()
  })

  test('最大规格密集选区计算 bounds 不依赖数组展开参数上限', () => {
    const gridPoints = Array.from({ length: 256 * 512 }, (_, index) => ({
      row: Math.floor(index / 256),
      col: index % 256,
    }))
    expect(
      mapSelectionBounds({
        kind: 'cells',
        visualSlots: [],
        gridPoints,
        hitScope: 'active-layer',
      }),
    ).toEqual({ minRow: 0, minCol: 0, maxRow: 511, maxCol: 255 })
  })
})

describe('select all and inspector projections', () => {
  test('全选固定只含活动层非空视觉槽和非零 collision；跨层开关不扩大范围', () => {
    let map = twoLayerMap()
    map = paintProjectMapTiles(map, [
      { layerId: 'floor', row: 0, col: 0, tileId: 2, tilesetId: 'tiles', height: 0 },
      { layerId: 'objects', row: 1, col: 1, tileId: 7, tilesetId: 'tiles', height: 3 },
      { layerId: 'objects', row: 2, col: 1, tileId: 8, tilesetId: 'tiles', height: 5 },
    ])
    map = paintProjectMapCollision(map, [{ row: 3, col: 2, value: 4 }])
    const all = selectAllMapContent(map, {
      activeLayerId: 'objects',
      hitScope: 'visible-unlocked-layers',
    })
    expect(all.kind).toBe('cells')
    if (all.kind !== 'cells') return
    expect(all.visualSlots).toEqual([
      { layerId: 'objects', row: 1, col: 1 },
      { layerId: 'objects', row: 2, col: 1 },
    ])
    expect(all.gridPoints).toEqual([{ row: 3, col: 2 }])
    const summary = summarizeMapSelection(all, map)
    expect(summary).toMatchObject({
      visualSlotCount: 2,
      visualInstanceCount: 2,
      emptySlotCount: 0,
      gridPointCount: 1,
      tileId: { kind: 'mixed' },
      height: { kind: 'mixed' },
      collision: { kind: 'single', value: 4 },
    })
  })

  test('隐藏活动层全选为 none；排除 key 精确集合（非空 remain）', () => {
    const map = paint(buildBlankProjectMap(2, 2, TILESET))
    expect(
      selectAllMapContent(map, {
        activeLayerId: 'floor',
        hitScope: 'active-layer',
        hiddenLayerIds: new Set(['floor']),
      }),
    ).toEqual({ kind: 'none' })
    const excluded = selectAllMapContent(map, {
      activeLayerId: 'floor',
      hitScope: 'active-layer',
      excludedVisualSlotKeys: new Set([visualSlotKey({ layerId: 'floor', row: 0, col: 0 })]),
      excludedGridPointKeys: new Set([gridPointKey({ row: 2, col: 0 })]),
    })
    expect(excluded.kind).toBe('cells')
    if (excluded.kind !== 'cells') return
    expect(excluded.visualSlots).toEqual([{ layerId: 'floor', row: 1, col: 0 }])
    expect(excluded.gridPoints).toEqual([{ row: 0, col: 0 }])
  })

  test('summarizeMapSelection 统计空槽与现存 layerIds，不把悬空层计入', () => {
    const map = paintProjectMapTiles(legalBlankMap(), [
      { layerId: 'floor', row: 1, col: 1, tileId: 2, tilesetId: 'tiles', height: 0 },
    ])
    const selection = {
      kind: 'cells' as const,
      visualSlots: [
        { layerId: 'floor', row: 1, col: 1 },
        { layerId: 'floor', row: 2, col: 1 },
        { layerId: 'ghost', row: 0, col: 0 },
      ],
      gridPoints: [],
      hitScope: 'active-layer' as const,
    }
    const mapSnap = structuredClone(map)
    const selectionSnap = structuredClone(selection)
    const summary = summarizeMapSelection(selection, map)
    expect(map).toEqual(mapSnap)
    expect(selection).toEqual(selectionSnap)
    expect(summary).toMatchObject({
      visualSlotCount: 2,
      visualInstanceCount: 1,
      emptySlotCount: 1,
      layerIds: ['floor'],
      tileId: { kind: 'mixed' },
    })
  })

  test('摘要对已删层只统计现存数据：悬空 ref 不进 layerIds/tileId/计数', () => {
    const painted = paint(buildBlankProjectMap(2, 2, TILESET))
    const stale: MapSelection = {
      kind: 'cells',
      visualSlots: [
        { layerId: 'floor', row: 0, col: 0 },
        { layerId: 'ghost', row: 0, col: 0 }, // 已删层
      ],
      gridPoints: [{ row: 0, col: 0 }],
      hitScope: 'active-layer',
    }
    const summary = summarizeMapSelection(stale, painted)
    expect(summary.layerIds).toEqual(['floor'])
    expect(summary.visualSlotCount).toBe(1)
    expect(summary.tileId).toEqual({ kind: 'single', value: 1 })
    expect(summary.gridPointCount).toBe(1)
    expect(summary.collision).toEqual({ kind: 'single', value: 1 })
    // 多层真实正控：第二层同格不同 tile → mixed
    const withSecondLayer = insertProjectMapLayer(
      painted,
      buildProjectMapLayer(painted, 'extra', '加层'),
      0,
    )
    const two = paintProjectMapTiles(withSecondLayer, [
      { layerId: 'extra', row: 0, col: 0, tileId: 9, tilesetId: TILESET, height: 3 },
    ])
    const both = summarizeMapSelection(
      {
        kind: 'cells',
        visualSlots: [
          { layerId: 'floor', row: 0, col: 0 },
          { layerId: 'extra', row: 0, col: 0 },
        ],
        gridPoints: [],
        hitScope: 'active-layer',
      },
      two,
    )
    expect(both).toMatchObject({
      tileId: { kind: 'mixed' },
      height: { kind: 'mixed' },
      visualSlotCount: 2,
      visualInstanceCount: 2,
      emptySlotCount: 0,
      layerIds: ['floor', 'extra'],
    })
  })
})

function placedMap() {
  let map = buildBlankProjectMap(3, 1, 'tiles')
  map = paintProjectMapTiles(map, [
    { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
  ])
  return withProjectMapStampPlacements(map, [
    {
      id: 'duo',
      anchor: { row: 0, col: 0 },
      visualSlots: [{ layerId: 'floor', row: 0, col: 0 }],
      gridPoints: [{ row: 1, col: 0 }],
    },
  ])
}
