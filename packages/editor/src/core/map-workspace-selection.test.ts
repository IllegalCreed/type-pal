import {
  buildBlankProjectMap,
  buildProjectMapLayer,
  insertProjectMapLayer,
  paintProjectMapTiles,
  projectMapStampPlacements,
  withProjectMapStampPlacements,
} from '@type-pal/reforge'
import { describe, expect, test } from 'vitest'
import { legalGroupMap } from './__tests__/cursor-map-logic-fixtures.js'
import {
  createMapWorkspaceState,
  type MapWorkspaceAction,
  mapWorkspaceDocument,
  mapWorkspaceReducer,
  stampPlacementAllMemberSelection,
} from './map-selection.js'

function twoLayerMap() {
  const base = buildBlankProjectMap(3, 2, 'tiles')
  return insertProjectMapLayer(base, buildProjectMapLayer(base, 'objects', '物件'))
}

describe('map selection workspace', () => {
  test('添加另一个整组退出单组编辑', () => {
    const populated = paintProjectMapTiles(twoLayerMap(), [
      { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
      { layerId: 'objects', row: 1, col: 1, tileId: 2, tilesetId: 'tiles', height: 0 },
    ])
    const map = withProjectMapStampPlacements(populated, [
      {
        id: 'a',
        anchor: { row: 0, col: 0 },
        visualSlots: [{ layerId: 'floor', row: 0, col: 0 }],
        gridPoints: [],
      },
      {
        id: 'b',
        anchor: { row: 1, col: 1 },
        visualSlots: [{ layerId: 'objects', row: 1, col: 1 }],
        gridPoints: [],
      },
    ])
    let state = createMapWorkspaceState()
    state = mapWorkspaceReducer(state, {
      type: 'set-selection',
      mapId: 'm',
      selection: { kind: 'stamp-placements', placementIds: ['a'] },
    })
    state = mapWorkspaceReducer(state, {
      type: 'enter-stamp-group-edit',
      mapId: 'm',
      placementId: 'a',
      selection: stampPlacementAllMemberSelection(
        projectMapStampPlacements(map).find((placement) => placement.id === 'a'),
      ),
    })
    expect(mapWorkspaceDocument(state, 'm').stampGroupEditContext).toEqual({
      placementId: 'a',
      selection: {
        kind: 'cells',
        visualSlots: [{ layerId: 'floor', row: 0, col: 0 }],
        gridPoints: [],
        hitScope: 'active-layer',
      },
    })
    state = mapWorkspaceReducer(state, {
      type: 'change-stamp-selection',
      mapId: 'm',
      placementIds: ['b'],
      mode: 'add',
    })
    expect(mapWorkspaceDocument(state, 'm').stampGroupEditContext).toBeUndefined()
  })

  test('按 mapId 隔离，scope 切换保留既有选区，删地图清对应 workspace', () => {
    let state = createMapWorkspaceState()
    state = mapWorkspaceReducer(state, {
      type: 'change-selection',
      mapId: 'a',
      input: {
        visualSlots: [{ layerId: 'floor', row: 0, col: 0 }],
        gridPoints: [{ row: 0, col: 0 }],
        hitScope: 'active-layer',
      },
      mode: 'replace',
    })
    const before = mapWorkspaceDocument(state, 'a').selection
    state = mapWorkspaceReducer(state, {
      type: 'set-hit-scope',
      mapId: 'a',
      hitScope: 'visible-unlocked-layers',
    })
    expect(mapWorkspaceDocument(state, 'a').selection).toBe(before)
    expect(mapWorkspaceDocument(state, 'b').selection).toEqual({ kind: 'none' })
    state = mapWorkspaceReducer(state, { type: 'remove-map', mapId: 'a' })
    expect(state.maps.a).toBeUndefined()
    state = mapWorkspaceReducer(state, {
      type: 'set-hit-scope',
      mapId: 'b',
      hitScope: 'visible-unlocked-layers',
    })
    expect(mapWorkspaceReducer(state, { type: 'reset' })).toEqual({ maps: {} })
  })

  test('空 state reset / 删不存在 map / 无 context 组操作均返回原状态身份', () => {
    const empty = createMapWorkspaceState()
    expect(mapWorkspaceReducer(empty, { type: 'reset' })).toBe(empty) // 空 maps → 原状态
    expect(mapWorkspaceReducer(empty, { type: 'remove-map', mapId: 'nope' })).toBe(empty)
    const withMap = mapWorkspaceReducer(empty, {
      type: 'set-selection',
      mapId: 'm1',
      selection: { kind: 'none' },
    })
    expect(mapWorkspaceReducer(withMap, { type: 'remove-map', mapId: 'absent' })).toBe(withMap)
    // 无 context：set/exit 组选区 no-op（身份不变）
    expect(
      mapWorkspaceReducer(withMap, {
        type: 'set-stamp-group-selection',
        mapId: 'm1',
        selection: { kind: 'cells', visualSlots: [], gridPoints: [], hitScope: 'active-layer' },
      }),
    ).toBe(withMap)
    expect(mapWorkspaceReducer(withMap, { type: 'exit-stamp-group-edit', mapId: 'm1' })).toBe(
      withMap,
    )
    // context 错配：placementId 与单选不一致 → no-op
    expect(
      mapWorkspaceReducer(withMap, {
        type: 'enter-stamp-group-edit',
        mapId: 'm1',
        placementId: 'p1',
        selection: { kind: 'cells', visualSlots: [], gridPoints: [], hitScope: 'active-layer' },
      }),
    ).toBe(withMap)
  })

  test('按实时组顺序去掉失效选择，并清理失效的隐藏和锁定层', () => {
    const map = legalGroupMap()
    const actions = [
      {
        type: 'change-stamp-selection',
        mapId: 'start',
        placementIds: ['ghost', 'tree-b', 'tree-a'],
        mode: 'replace',
      },
      { type: 'toggle-hidden-layer', mapId: 'start', layerId: 'gone' },
      { type: 'toggle-locked-layer', mapId: 'start', layerId: 'gone' },
      { type: 'toggle-locked-layer', mapId: 'start', layerId: 'objects' },
    ] satisfies MapWorkspaceAction[]
    const state = actions.reduce(mapWorkspaceReducer, createMapWorkspaceState())
    const before = structuredClone(state)
    const updated = mapWorkspaceReducer(state, { type: 'clip-map', mapId: 'start', map })
    expect(state).toEqual(before)
    expect(mapWorkspaceDocument(updated, 'start')).toMatchObject({
      selection: { kind: 'stamp-placements', placementIds: ['tree-a', 'tree-b'] },
      hiddenLayerIds: [],
      lockedLayerIds: ['objects'],
    })
  })

  test.each([
    ['toggle-hidden-layer', 'hiddenLayerIds'],
    ['toggle-locked-layer', 'lockedLayerIds'],
  ] as const)('重复 %s 恢复同一层的开关', (type, field) => {
    const action = { type, mapId: 'start', layerId: 'objects' }
    const initial = createMapWorkspaceState()
    const selected = mapWorkspaceReducer(initial, action)
    const cleared = mapWorkspaceReducer(selected, action)
    expect(mapWorkspaceDocument(initial, 'start')[field]).toEqual([])
    expect(mapWorkspaceDocument(selected, 'start')[field]).toEqual(['objects'])
    expect(mapWorkspaceDocument(cleared, 'start')[field]).toEqual([])
  })

  test('普通选区替换组内编辑上下文', () => {
    const initial = createMapWorkspaceState()
    const state = mapWorkspaceReducer(initial, {
      type: 'set-selection',
      mapId: 'start',
      selection: { kind: 'stamp-placements', placementIds: ['tree-a'] },
    })
    const placement = projectMapStampPlacements(legalGroupMap()).find(({ id }) => id === 'tree-a')
    const editing = mapWorkspaceReducer(state, {
      type: 'enter-stamp-group-edit',
      mapId: 'start',
      placementId: 'tree-a',
      selection: stampPlacementAllMemberSelection(placement),
    })
    expect(mapWorkspaceDocument(editing, 'start').stampGroupEditContext?.placementId).toBe('tree-a')
    const updated = mapWorkspaceReducer(editing, {
      type: 'change-selection',
      mapId: 'start',
      mode: 'replace',
      input: {
        visualSlots: [{ layerId: 'floor', row: 2, col: 2 }],
        gridPoints: [],
        hitScope: 'active-layer',
      },
    })
    expect(mapWorkspaceDocument(updated, 'start').stampGroupEditContext).toBeUndefined()
    expect(mapWorkspaceDocument(updated, 'start').selection).toEqual({
      kind: 'cells',
      visualSlots: [{ layerId: 'floor', row: 2, col: 2 }],
      gridPoints: [],
      hitScope: 'active-layer',
    })
  })
})
