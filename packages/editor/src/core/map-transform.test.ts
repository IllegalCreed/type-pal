import {
  buildBlankProjectMap,
  paintProjectMapCollision,
  paintProjectMapTiles,
  withProjectMapStampPlacements,
} from '@type-pal/reforge'
import { describe, expect, test } from 'vitest'
import { applyPlanPatch, legalPaintedMap } from './__tests__/cursor-map-logic-fixtures.js'
import { applyPreparedProjectMapPatch, prepareProjectMapPatch } from './map-patch.js'
import type { MapSelection } from './map-selection.js'
import { captureMapClipboard, planMapDelete, planMapMove, planMapPaste } from './map-transform.js'

const selection: MapSelection = {
  kind: 'cells',
  visualSlots: [
    { layerId: 'objects', row: 0, col: 0 },
    { layerId: 'objects', row: 1, col: 0 },
  ],
  gridPoints: [
    { row: 0, col: 0 },
    { row: 1, col: 0 },
  ],
  hitScope: 'active-layer',
}

function ownedMap() {
  return withProjectMapStampPlacements(legalPaintedMap(), [
    {
      id: 'tree-1',
      anchor: { row: 0, col: 0 },
      visualSlots: [{ layerId: 'objects', row: 0, col: 0 }],
      gridPoints: [{ row: 0, col: 0 }],
    },
  ])
}

function smallPaintedMap() {
  let map = buildBlankProjectMap(4, 2, 'tiles')
  map = paintProjectMapTiles(map, [
    { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
    { layerId: 'floor', row: 1, col: 0, tileId: 2, tilesetId: 'tiles', height: 0 },
  ])
  return map
}

const collisionOptions = {
  includeCollision: true,
  collisionAuthorityLayerId: 'objects',
}

describe('capturing the map cell clipboard', () => {
  test('visual-only 与 include-collision payload 分形，collision=0 仍保留', () => {
    const map = legalPaintedMap()
    const visual = captureMapClipboard('map-a', map, selection, false)!
    expect(visual.visual.map((cell) => cell.tileId)).toEqual([2, 3])
    expect(visual.collision).toEqual({ kind: 'excluded' })
    const withCollision = captureMapClipboard('map-a', map, selection, true)!
    expect(withCollision.collision).toEqual({
      kind: 'included',
      cells: [expect.objectContaining({ value: 5 }), expect.objectContaining({ value: 0 })],
    })
  })

  test('纯空视觉槽且未包含 collision 时不覆盖为无效剪贴板', () => {
    const map = legalPaintedMap()
    expect(
      captureMapClipboard(
        'map-a',
        map,
        {
          kind: 'cells',
          visualSlots: [{ layerId: 'objects', row: 0, col: 1 }],
          gridPoints: [],
          hitScope: 'active-layer',
        },
        false,
      ),
    ).toBeUndefined()
  })

  test('capture 丢弃悬空层与空槽，重复格点只保留一份', () => {
    const map = smallPaintedMap()
    const clip = captureMapClipboard(
      'map-a',
      map,
      {
        kind: 'cells',
        visualSlots: [
          { layerId: 'ghost-layer', row: 0, col: 0 },
          { layerId: 'floor', row: 2, col: 1 },
          { layerId: 'floor', row: 0, col: 0 },
          { layerId: 'floor', row: 0, col: 0 },
        ],
        gridPoints: [
          { row: 0, col: 0 },
          { row: 0, col: 0 },
        ],
        hitScope: 'active-layer',
      },
      true,
    )!
    expect(clip.visual).toHaveLength(1)
    expect(clip.visual[0]).toMatchObject({
      sourceRef: { layerId: 'floor', row: 0, col: 0 },
      tileId: 1,
    })
    expect(clip.collision).toEqual({
      kind: 'included',
      cells: [{ sourceRef: { row: 0, col: 0 }, offset: { dRow: 0, du: 0 }, value: 0 }],
    })
  })

  test('captureMapClipboard 对 none 与 stamp-placements 都返回 undefined', () => {
    const map = legalPaintedMap()
    const none = { kind: 'none' as const }
    const stamps = { kind: 'stamp-placements' as const, placementIds: ['tree-1'] }
    const mapSnap = structuredClone(map)
    const noneSnap = structuredClone(none)
    const stampsSnap = structuredClone(stamps)
    expect(captureMapClipboard('start', map, none, true)).toBeUndefined()
    expect(map).toEqual(mapSnap)
    expect(none).toEqual(noneSnap)
    expect(captureMapClipboard('start', map, stamps, true)).toBeUndefined()
    expect(map).toEqual(mapSnap)
    expect(stamps).toEqual(stampsSnap)
  })
})

describe('planning atomic map cell patches', () => {
  test('ownership 是 plan 级硬错误，overwrite 也不能绕过 paste/move/delete', () => {
    const map = ownedMap()
    const clipboard = captureMapClipboard('map-a', legalPaintedMap(), selection, true)!
    const paste = planMapPaste(
      map,
      clipboard,
      { row: 0, col: 0 },
      {
        conflictPolicy: 'overwrite',
        collisionAuthorityLayerId: 'objects',
      },
    )
    expect(paste.canApply).toBe(false)
    expect(paste.issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(['visual-owned', 'collision-owned']),
    )
    expect(paste.patch).toEqual({ visual: [], collision: [] })

    const remove = planMapDelete(map, selection, true, 'objects')
    expect(remove.canApply).toBe(false)
    expect(remove.issues.some((issue) => issue.code === 'visual-owned')).toBe(true)

    const moveSource = planMapMove(
      map,
      selection,
      { row: 2, col: 1 },
      {
        includeCollision: true,
        collisionAuthorityLayerId: 'objects',
        conflictPolicy: 'overwrite',
      },
      'map-a',
    )
    expect(moveSource.canApply).toBe(false)
    expect(moveSource.issues.some((issue) => issue.code === 'visual-owned')).toBe(true)

    const ordinarySelection: MapSelection = {
      kind: 'cells',
      visualSlots: [{ layerId: 'objects', row: 4, col: 3 }],
      gridPoints: [],
      hitScope: 'active-layer',
    }
    const moveDestination = planMapMove(
      map,
      ordinarySelection,
      { row: 0, col: 0 },
      {
        includeCollision: false,
        collisionAuthorityLayerId: 'objects',
        conflictPolicy: 'overwrite',
      },
      'map-a',
    )
    expect(moveDestination.canApply).toBe(false)
    expect(moveDestination.issues.some((issue) => issue.code === 'visual-owned')).toBe(true)
  })

  test('visual-only paste 不改 collision；include-collision 同一原子 patch 写入 0/非零', () => {
    const map = paintProjectMapCollision(legalPaintedMap(), [{ row: 3, col: 1, value: 7 }])
    const visualClipboard = captureMapClipboard('map-a', map, selection, false)!
    const visualPlan = planMapPaste(
      map,
      visualClipboard,
      { row: 2, col: 1 },
      {
        conflictPolicy: 'overwrite',
      },
    )
    const visualPrepared = prepareProjectMapPatch(map, visualPlan.patch, {
      hiddenLayerIds: [],
      lockedLayerIds: [],
      requiredWritableLayerIds: visualPlan.requiredWritableLayerIds,
    })
    const visualResult = applyPreparedProjectMapPatch(map, visualPrepared)
    expect(visualResult.collision[3]?.[1]).toBe(7)

    const fullClipboard = captureMapClipboard('map-a', map, selection, true)!
    const fullPlan = planMapPaste(
      map,
      fullClipboard,
      { row: 2, col: 1 },
      {
        collisionAuthorityLayerId: 'objects',
        conflictPolicy: 'overwrite',
      },
    )
    expect(fullPlan.canApply).toBe(true)
    const fullPrepared = prepareProjectMapPatch(map, fullPlan.patch, {
      hiddenLayerIds: [],
      lockedLayerIds: [],
      requiredWritableLayerIds: fullPlan.requiredWritableLayerIds,
    })
    const fullResult = applyPreparedProjectMapPatch(map, fullPrepared)
    expect(fullResult.layers.find(({ id }) => id === 'objects')?.tiles[3]?.[1]).toBe(3)
    expect(fullResult.collision[2]?.[1]).toBe(5)
    expect(fullResult.collision[3]?.[1]).toBe(0)
  })

  test('collision-only paste 要求明确活动层权限归属，并能单独提交', () => {
    const map = legalPaintedMap()
    const clipboard = captureMapClipboard(
      'map-a',
      map,
      {
        kind: 'cells',
        visualSlots: [],
        gridPoints: [{ row: 0, col: 0 }],
        hitScope: 'active-layer',
      },
      true,
    )!
    const missingAuthority = planMapPaste(
      map,
      clipboard,
      { row: 2, col: 1 },
      {
        conflictPolicy: 'overwrite',
      },
    )
    expect(missingAuthority.canApply).toBe(false)
    expect(
      missingAuthority.issues.some((issue) => issue.code === 'collision-authority-missing'),
    ).toBe(true)

    const plan = planMapPaste(
      map,
      clipboard,
      { row: 2, col: 1 },
      {
        collisionAuthorityLayerId: 'floor',
        conflictPolicy: 'overwrite',
      },
    )
    expect(plan.canApply).toBe(true)
    expect(plan.patch.visual).toEqual([])
    expect(plan.requiredWritableLayerIds).toEqual(['floor'])
    const prepared = prepareProjectMapPatch(map, plan.patch, {
      hiddenLayerIds: [],
      lockedLayerIds: [],
      requiredWritableLayerIds: plan.requiredWritableLayerIds,
    })
    expect(applyPreparedProjectMapPatch(map, prepared).collision[2]?.[1]).toBe(5)
  })

  test('所有视觉层 copy/paste/move/delete 都保持 tile/source/height 通道锁步', () => {
    const map = paintProjectMapTiles(legalPaintedMap(), [
      { layerId: 'floor', row: 0, col: 1, tileId: 11, tilesetId: 'tiles', height: 0 },
    ])
    const flatSelection: MapSelection = {
      kind: 'cells',
      visualSlots: [{ layerId: 'floor', row: 0, col: 1 }],
      gridPoints: [{ row: 0, col: 1 }],
      hitScope: 'active-layer',
    }
    const clipboard = captureMapClipboard('map-a', map, flatSelection, false)!
    const paste = planMapPaste(
      map,
      clipboard,
      { row: 2, col: 2 },
      {
        conflictPolicy: 'overwrite',
      },
    )
    const move = planMapMove(
      map,
      flatSelection,
      { row: 2, col: 2 },
      { includeCollision: false, collisionAuthorityLayerId: 'floor', conflictPolicy: 'overwrite' },
      'map-a',
    )
    const remove = planMapDelete(map, flatSelection, false, 'floor')
    for (const plan of [paste, move, remove]) {
      expect(plan.canApply).toBe(true)
      expect(plan.patch.visual.some((write) => write.channel === 'height')).toBe(true)
      expect(() =>
        prepareProjectMapPatch(map, plan.patch, {
          hiddenLayerIds: [],
          lockedLayerIds: [],
          requiredWritableLayerIds: plan.requiredWritableLayerIds,
        }),
      ).not.toThrow()
    }
  })

  test('move 重叠时目标写优先、无重复通道；一次 patch 可完整往返', () => {
    const map = legalPaintedMap()
    const plan = planMapMove(
      map,
      selection,
      { row: 1, col: 0 },
      { includeCollision: true, collisionAuthorityLayerId: 'objects', conflictPolicy: 'overwrite' },
      'map-a',
    )
    expect(plan.canApply).toBe(true)
    const channelKeys = plan.patch.visual.map(
      (write) => `${write.ref.layerId}:${write.ref.row}:${write.ref.col}:${write.channel}`,
    )
    expect(new Set(channelKeys).size).toBe(channelKeys.length)
    const prepared = prepareProjectMapPatch(map, plan.patch, {
      hiddenLayerIds: [],
      lockedLayerIds: [],
      requiredWritableLayerIds: plan.requiredWritableLayerIds,
    })
    const moved = applyPreparedProjectMapPatch(map, prepared)
    expect(moved.layers[1]?.tiles[0]?.[0]).toBeNull()
    expect(moved.layers[1]?.tiles[1]?.[0]).toBe(2)
    expect(applyPreparedProjectMapPatch(moved, prepared, 'prev')).toEqual(map)
  })

  test('delete visual-only / include collision；空选区不可提交', () => {
    const map = legalPaintedMap()
    const visual = planMapDelete(map, selection, false, 'objects')
    expect(visual.patch.collision).toEqual([])
    expect(visual.canApply).toBe(true)
    const full = planMapDelete(map, selection, true, 'objects')
    expect(full.patch.collision).toHaveLength(2)
    expect(full.requiredWritableLayerIds).toContain('objects')
    const prepared = prepareProjectMapPatch(map, full.patch, {
      hiddenLayerIds: [],
      lockedLayerIds: [],
      requiredWritableLayerIds: full.requiredWritableLayerIds,
    })
    const deleted = applyPreparedProjectMapPatch(map, prepared)
    expect(deleted.layers[1]?.tiles[0]?.[0]).toBeNull()
    expect(deleted.layers[1]?.tiles[1]?.[0]).toBeNull()
    expect(deleted.collision[0]?.[0]).toBe(0)
    expect(applyPreparedProjectMapPatch(deleted, prepared, 'prev')).toEqual(map)
    expect(planMapDelete(map, { kind: 'none' }, false, 'objects').canApply).toBe(false)

    const duplicated = planMapDelete(
      map,
      {
        ...selection,
        visualSlots: [...selection.visualSlots, selection.visualSlots[0]!],
        gridPoints: [...selection.gridPoints, selection.gridPoints[0]!],
      },
      true,
      'objects',
    )
    expect(() =>
      prepareProjectMapPatch(map, duplicated.patch, {
        hiddenLayerIds: [],
        lockedLayerIds: [],
        requiredWritableLayerIds: duplicated.requiredWritableLayerIds,
      }),
    ).not.toThrow()
  })

  test('planMapMove 越界：空 patch、issues 含 out-of-bounds，map/selection 输入不变', () => {
    const map = legalPaintedMap()
    const options = { ...collisionOptions }
    const mapSnap = structuredClone(map)
    const selectionSnap = structuredClone(selection)
    const optionsSnap = structuredClone(options)
    const plan = planMapMove(map, selection, { row: 20, col: 20 }, options)
    expect(map).toEqual(mapSnap)
    expect(selection).toEqual(selectionSnap)
    expect(options).toEqual(optionsSnap)
    expect(plan.canApply).toBe(false)
    expect(plan.patch).toEqual({ visual: [], collision: [] })
    expect(plan.issues.some((issue) => issue.code === 'out-of-bounds')).toBe(true)
  })

  test('planMapMove reject 占用普通格：空 patch；overwrite 后真实应用搬走源并写目标', () => {
    const map = paintProjectMapTiles(legalPaintedMap(), [
      { layerId: 'objects', row: 2, col: 1, tileId: 7, tilesetId: 'tiles', height: 0 },
    ])
    const rejectOpts = {
      includeCollision: false,
      collisionAuthorityLayerId: 'objects',
      conflictPolicy: 'reject' as const,
    }
    const mapSnap = structuredClone(map)
    const selectionSnap = structuredClone(selection)
    const rejectOptsSnap = structuredClone(rejectOpts)
    const rejected = planMapMove(map, selection, { row: 2, col: 1 }, rejectOpts)
    expect(map).toEqual(mapSnap)
    expect(selection).toEqual(selectionSnap)
    expect(rejectOpts).toEqual(rejectOptsSnap)
    expect(rejected.canApply).toBe(false)
    expect(rejected.patch).toEqual({ visual: [], collision: [] })
    expect(rejected.conflicts.length).toBeGreaterThan(0)
    const overwriteOpts = {
      includeCollision: false,
      collisionAuthorityLayerId: 'objects',
      conflictPolicy: 'overwrite' as const,
    }
    const overwriteOptsSnap = structuredClone(overwriteOpts)
    const accepted = planMapMove(map, selection, { row: 2, col: 1 }, overwriteOpts)
    expect(map).toEqual(mapSnap)
    expect(selection).toEqual(selectionSnap)
    expect(overwriteOpts).toEqual(overwriteOptsSnap)
    expect(accepted.canApply).toBe(true)
    const after = applyPlanPatch(map, accepted.patch, accepted.requiredWritableLayerIds)
    expect(map).toEqual(mapSnap)
    expect(after.layers.find((layer) => layer.id === 'objects')!.tiles[0]![0]).toBeNull()
    expect(after.layers.find((layer) => layer.id === 'objects')!.tiles[2]![1]).toBe(2)
    expect(after.layers.find((layer) => layer.id === 'objects')!.tiles[4]![3]).toBe(9)
  })

  test('planMapDelete 对 stamp-placements：stamp-selection-unsupported，空 patch，组员瓦片不变', () => {
    const map = withProjectMapStampPlacements(legalPaintedMap(), [
      {
        id: 'tree-1',
        anchor: { row: 0, col: 0 },
        visualSlots: [{ layerId: 'objects', row: 0, col: 0 }],
        gridPoints: [{ row: 0, col: 0 }],
      },
    ])
    const selection = { kind: 'stamp-placements' as const, placementIds: ['tree-1'] }
    const mapSnap = structuredClone(map)
    const selectionSnap = structuredClone(selection)
    const plan = planMapDelete(map, selection, true, 'objects')
    expect(map).toEqual(mapSnap)
    expect(selection).toEqual(selectionSnap)
    expect(plan.canApply).toBe(false)
    expect(plan.patch).toEqual({ visual: [], collision: [] })
    expect(plan.issues).toEqual([
      {
        code: 'stamp-selection-unsupported',
        message: '整组删除必须使用图章放置组操作，不能拆成普通 W8 单元格删除',
      },
    ])
    expect(map.layers.find((layer) => layer.id === 'objects')!.tiles[0]![0]).toBe(2)
  })

  test('planMapMove include-collision 成功应用：目标碰撞写入，旁对象 (4,3) 瓦片 9 不动', () => {
    const map = legalPaintedMap()
    const options = { ...collisionOptions, conflictPolicy: 'overwrite' as const }
    const mapSnap = structuredClone(map)
    const selectionSnap = structuredClone(selection)
    const optionsSnap = structuredClone(options)
    const plan = planMapMove(map, selection, { row: 2, col: 1 }, options)
    expect(map).toEqual(mapSnap)
    expect(selection).toEqual(selectionSnap)
    expect(options).toEqual(optionsSnap)
    expect(plan.canApply).toBe(true)
    expect(plan.patch.collision.length).toBeGreaterThan(0)
    const after = applyPlanPatch(map, plan.patch, plan.requiredWritableLayerIds)
    expect(map).toEqual(mapSnap)
    expect(after.collision[2]![1]).toBe(5)
    expect(after.layers.find((layer) => layer.id === 'objects')!.tiles[4]![3]).toBe(9)
    expect(after.layers.find((layer) => layer.id === 'objects')!.tiles[0]![0]).toBeNull()
  })

  test('无可搬内容（空槽不含碰撞）的 move 返回 empty-selection，且没有可提交写入', () => {
    const map = smallPaintedMap()
    const plan = planMapMove(
      map,
      {
        kind: 'cells',
        visualSlots: [{ layerId: 'floor', row: 2, col: 1 }],
        gridPoints: [],
        hitScope: 'active-layer',
      },
      { row: 0, col: 2 },
      { includeCollision: false, collisionAuthorityLayerId: 'floor' },
    )
    expect(plan.issues).toEqual([{ code: 'empty-selection', message: '选区没有可变换的地图内容' }])
    expect(plan.canApply).toBe(false)
    expect(plan.patch).toEqual({ visual: [], collision: [] })
  })

  test('includeCollision 的 move 撞不同非零碰撞时按通道报冲突，overwrite 可提交', () => {
    let map = paintProjectMapCollision(smallPaintedMap(), [{ row: 2, col: 1, value: 3 }])
    map = paintProjectMapTiles(map, [
      { layerId: 'floor', row: 0, col: 1, tileId: 6, tilesetId: 'tiles', height: 0 },
    ])
    const reject = planMapMove(
      map,
      {
        kind: 'cells',
        visualSlots: [{ layerId: 'floor', row: 0, col: 1 }],
        gridPoints: [{ row: 0, col: 1 }],
        hitScope: 'active-layer',
      },
      { row: 2, col: 1 },
      { includeCollision: true, collisionAuthorityLayerId: 'floor' },
    )
    expect(reject.conflicts).toEqual([
      {
        channel: 'collision',
        ref: { row: 2, col: 1 },
        currentValue: 3,
        incomingValue: 0,
      },
    ])
    expect(reject.canApply).toBe(false)
    expect(reject.patch).toEqual({ visual: [], collision: [] })

    const overwrite = planMapMove(
      map,
      {
        kind: 'cells',
        visualSlots: [{ layerId: 'floor', row: 0, col: 1 }],
        gridPoints: [{ row: 0, col: 1 }],
        hitScope: 'active-layer',
      },
      { row: 2, col: 1 },
      { includeCollision: true, collisionAuthorityLayerId: 'floor', conflictPolicy: 'overwrite' },
    )
    expect(overwrite.canApply).toBe(true)
    const collisionWrites = overwrite.patch.collision
    expect(collisionWrites).toContainEqual({ ref: { row: 2, col: 1 }, value: 0 })
    expect(collisionWrites).toContainEqual({ ref: { row: 0, col: 1 }, value: 0 })
  })
})
