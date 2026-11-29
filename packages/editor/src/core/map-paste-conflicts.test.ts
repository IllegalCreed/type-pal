import {
  buildBlankProjectMap,
  buildProjectMapLayer,
  insertProjectMapLayer,
  paintProjectMapCollision,
  paintProjectMapTiles,
  withProjectMapStampPlacements,
} from '@type-pal/reforge'
import { describe, expect, test } from 'vitest'
import { legalPaintedMap } from './__tests__/cursor-map-logic-fixtures.js'
import { applyPreparedProjectMapPatch, prepareProjectMapPatch } from './map-patch.js'
import type { MapSelection } from './map-selection.js'
import type { MapCellClipboard } from './map-transform.js'
import { captureMapClipboard, planMapPaste } from './map-transform.js'

const TILESET = 'ts'
const point = (row: number, col: number) => ({ row, col })

function painted() {
  return paintProjectMapCollision(
    paintProjectMapTiles(buildBlankProjectMap(4, 4, TILESET), [
      { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: TILESET, height: 0 },
      { layerId: 'floor', row: 2, col: 2, tileId: 2, tilesetId: TILESET, height: 0 },
    ]),
    [
      { row: 0, col: 0, value: 1 },
      { row: 3, col: 1, value: 2 },
    ],
  )
}

function clipboardOf(map: ReturnType<typeof painted>): MapCellClipboard {
  const clipboard = captureMapClipboard(
    'm1',
    map,
    {
      kind: 'cells',
      visualSlots: [{ layerId: 'floor', row: 0, col: 0 }],
      gridPoints: [{ row: 0, col: 0 }],
      hitScope: 'active-layer',
    },
    true,
  )
  expect(clipboard).toBeDefined()
  return clipboard!
}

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

function smallPaintedMap() {
  let map = buildBlankProjectMap(4, 2, 'tiles')
  map = paintProjectMapTiles(map, [
    { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
    { layerId: 'floor', row: 1, col: 0, tileId: 2, tilesetId: 'tiles', height: 0 },
  ])
  return map
}

function ownedMap() {
  const map = smallPaintedMap()
  return withProjectMapStampPlacements(map, [
    {
      id: 'tree-1',
      anchor: { row: 0, col: 0 },
      visualSlots: [{ layerId: 'floor', row: 0, col: 0 }],
      gridPoints: [],
    },
  ])
}

describe('map clipboard destinations and conflicts', () => {
  test('paste 跨层 mapping；reject/overwrite 冲突语义；选区跟随', () => {
    const map = legalPaintedMap()
    const clipboard = captureMapClipboard('map-a', map, selection, false)!
    const rejected = planMapPaste(map, clipboard, { row: 4, col: 3 })
    expect(rejected.conflicts).toHaveLength(1)
    expect(rejected.canApply).toBe(false)
    expect(rejected.patch).toEqual({ visual: [], collision: [] })
    const overwritten = planMapPaste(
      map,
      clipboard,
      { row: 4, col: 3 },
      { conflictPolicy: 'overwrite' },
    )
    expect(overwritten.canApply).toBe(true)
    expect(overwritten.nextSelection).toEqual({
      kind: 'cells',
      visualSlots: [
        { layerId: 'objects', row: 4, col: 3 },
        { layerId: 'objects', row: 5, col: 3 },
      ],
      gridPoints: [
        { row: 4, col: 3 },
        { row: 5, col: 3 },
      ],
      hitScope: 'active-layer',
    })
    const overwritePrepared = prepareProjectMapPatch(map, overwritten.patch, {
      hiddenLayerIds: [],
      lockedLayerIds: [],
      requiredWritableLayerIds: overwritten.requiredWritableLayerIds,
    })
    const pasted = applyPreparedProjectMapPatch(map, overwritePrepared)
    expect(pasted.layers[1]?.tiles[4]?.[3]).toBe(2)
    expect(applyPreparedProjectMapPatch(pasted, overwritePrepared, 'prev')).toEqual(map)

    const remapped = planMapPaste(
      map,
      clipboard,
      { row: 2, col: 1 },
      {
        layerMappings: [{ sourceLayerId: 'objects', targetLayerId: 'floor' }],
        conflictPolicy: 'overwrite',
      },
    )
    expect(remapped.issues).toEqual([])
    expect(remapped.canApply).toBe(true)
    const after = applyPreparedProjectMapPatch(
      map,
      prepareProjectMapPatch(map, remapped.patch, {
        hiddenLayerIds: [],
        lockedLayerIds: [],
        requiredWritableLayerIds: remapped.requiredWritableLayerIds,
      }),
    )
    expect(after.layers.find(({ id }) => id === 'floor')?.tiles[2]?.[1]).toBe(2)
    expect(after.layers.find(({ id }) => id === 'objects')?.tiles[2]?.[1]).toBeNull()
  })

  test('越界与多源映射同一目标整笔失败', () => {
    const map = legalPaintedMap()
    const clipboard = captureMapClipboard('map-a', map, selection, false)!
    const outside = planMapPaste(map, clipboard, { row: 7, col: 4 })
    expect(outside.canApply).toBe(false)
    expect(outside.patch).toEqual({ visual: [], collision: [] })

    const twoLayers = paintProjectMapTiles(map, [
      { layerId: 'floor', row: 0, col: 0, tileId: 6, tilesetId: 'tiles', height: 0 },
    ])
    const duplicate = captureMapClipboard(
      'map-a',
      twoLayers,
      {
        kind: 'cells',
        visualSlots: [
          { layerId: 'objects', row: 0, col: 0 },
          { layerId: 'floor', row: 0, col: 0 },
        ],
        gridPoints: [],
        hitScope: 'visible-unlocked-layers',
      },
      false,
    )!
    const ambiguous = planMapPaste(
      map,
      duplicate,
      { row: 2, col: 1 },
      {
        layerMappings: [{ sourceLayerId: 'floor', targetLayerId: 'objects' }],
        conflictPolicy: 'overwrite',
      },
    )
    expect(ambiguous.issues).toMatchObject([
      { code: 'ambiguous-destination', ref: { layerId: 'objects', row: 2, col: 1 } },
    ])
    expect(ambiguous.patch).toEqual({ visual: [], collision: [] })
  })

  test('占用目标 reject：conflicts 精确、canApply=false、patch 双通道全空、完整实际 map/clipboard 不变', () => {
    const map = painted()
    const clipboard = clipboardOf(map)
    const mapSnapshot = structuredClone(map) // 完整实际 map（layers 全字段/collision/width/height/tilesetRefs）
    const clipboardSnapshot = structuredClone(clipboard)
    // 粘到 (2,2)：视觉槽被 tileId=2 占用，目标碰撞格 (2,2) 为 0 → 无碰撞冲突
    const plan = planMapPaste(map, clipboard, point(2, 2), {
      conflictPolicy: 'reject',
      collisionAuthorityLayerId: 'floor',
    })
    expect(plan.canApply).toBe(false)
    expect(plan.patch.visual).toEqual([])
    expect(plan.patch.collision).toEqual([])
    expect(plan.conflicts).toEqual([
      {
        channel: 'visual',
        ref: { layerId: 'floor', row: 2, col: 2 },
        currentValue: 2,
        incomingValue: 1,
      },
    ])
    expect(map).toEqual(mapSnapshot) // 拒绝后同一实际 map 完整对象比较
    expect(clipboard).toEqual(clipboardSnapshot)
    // overwrite 下同计划可提交；成功计划也不改实际 map/clipboard（改的是返回 patch）
    const overwrite = planMapPaste(map, clipboard, point(2, 2), {
      conflictPolicy: 'overwrite',
      collisionAuthorityLayerId: 'floor',
    })
    expect(overwrite.canApply).toBe(true)
    expect(overwrite.patch.visual).toHaveLength(3)
    expect(map).toEqual(mapSnapshot) // 后续 overwrite 正控后仍完整不变
    expect(clipboard).toEqual(clipboardSnapshot)
  })

  test('collision：目标 0 或同值不冲突；不同非零才冲突', () => {
    const map = painted()
    const clipboard = clipboardOf(map) // 携带 collision value=1
    // 目标 (1,0)：视觉空、碰撞 0 → 无冲突可提交
    const ontoZero = planMapPaste(map, clipboard, point(1, 0), {
      conflictPolicy: 'reject',
      collisionAuthorityLayerId: 'floor',
    })
    expect(ontoZero.conflicts).toEqual([])
    expect(ontoZero.canApply).toBe(true)
    // 造同值场景：源 value=1 粘到已有 value=1 的格 (0,0) 上 → 同值不冲突（视觉占用另算）
    const sameValue = planMapPaste(map, clipboard, point(0, 0), {
      conflictPolicy: 'reject',
      collisionAuthorityLayerId: 'floor',
    })
    expect(sameValue.conflicts).toEqual([
      {
        channel: 'visual',
        ref: { ...point(0, 0), layerId: 'floor' },
        currentValue: 1,
        incomingValue: 1,
      },
    ])
    // 不同非零：源 value=1 目标格已有 2 → 碰撞冲突
    const differing = planMapPaste(map, clipboard, point(3, 1), {
      conflictPolicy: 'reject',
      collisionAuthorityLayerId: 'floor',
    })
    expect(differing.conflicts).toContainEqual({
      channel: 'collision',
      ref: point(3, 1),
      currentValue: 2,
      incomingValue: 1,
    })
    expect(differing.canApply).toBe(false)
  })

  test('混合目标（真实 capture、一有效一无效）：layer-missing 整笔失败，双 patch 全空、完整 issues', () => {
    // 真实 capture：两个源层各一视觉实例 + 碰撞格
    const base = painted()
    const withExtra = insertProjectMapLayer(base, buildProjectMapLayer(base, 'extra', '二'), 1)
    const map = paintProjectMapTiles(withExtra, [
      { layerId: 'extra', row: 1, col: 1, tileId: 7, tilesetId: TILESET, height: 3 },
    ])
    const clipboard = captureMapClipboard(
      'm1',
      map,
      {
        kind: 'cells',
        visualSlots: [
          { layerId: 'floor', row: 0, col: 0 },
          { layerId: 'extra', row: 1, col: 1 },
        ],
        gridPoints: [{ row: 0, col: 0 }],
        hitScope: 'active-layer',
      },
      true,
    )!
    expect(clipboard.visual).toHaveLength(2)
    const mapSnapshot = structuredClone(map) // 完整实际 map（含 extra 层全字段）
    const clipboardSnapshot = structuredClone(clipboard)
    // floor→floor（有效目标层）、extra→ghost（已删层）：部分有效仍整笔失败
    const plan = planMapPaste(map, clipboard, point(1, 0), {
      layerMappings: [
        { sourceLayerId: 'floor', targetLayerId: 'floor' },
        { sourceLayerId: 'extra', targetLayerId: 'ghost' },
      ],
      conflictPolicy: 'reject',
      collisionAuthorityLayerId: 'floor',
    })
    expect(plan.canApply).toBe(false)
    expect(plan.patch.visual).toEqual([]) // 有效目标层的写入也一并清空（不给可提交的部分 patch）
    expect(plan.patch.collision).toEqual([])
    expect(plan.issues).toEqual([
      {
        code: 'layer-missing',
        message: '目标图层 "ghost" 不存在',
        ref: { layerId: 'ghost', row: 2, col: 2 },
      },
    ])
    expect(map).toEqual(mapSnapshot) // 拒绝后完整实际 map 不变
    expect(clipboard).toEqual(clipboardSnapshot)
    // 相邻正控：映射到两个都存在的层 → 同 clipboard 可提交；正控后仍完整不变
    const ok = planMapPaste(map, clipboard, point(1, 0), {
      layerMappings: [
        { sourceLayerId: 'floor', targetLayerId: 'floor' },
        { sourceLayerId: 'extra', targetLayerId: 'extra' },
      ],
      conflictPolicy: 'reject',
      collisionAuthorityLayerId: 'floor',
    })
    expect(ok.canApply).toBe(true)
    expect(ok.patch.visual).toHaveLength(6) // 2 实例 × 3 通道
    expect(map).toEqual(mapSnapshot)
    expect(clipboard).toEqual(clipboardSnapshot)
  })

  test('planMapPaste 视觉在界、碰撞越界：双通道空 patch，clipboard/map 保真', () => {
    const map = legalPaintedMap()
    const mixed: MapSelection = {
      kind: 'cells',
      visualSlots: [{ layerId: 'objects', row: 0, col: 0 }],
      gridPoints: [
        { row: 0, col: 0 },
        { row: 7, col: 4 },
      ],
      hitScope: 'active-layer',
    }
    const mapForCapture = structuredClone(map)
    const mixedSnap = structuredClone(mixed)
    const clipboard = captureMapClipboard('start', map, mixed, true)!
    expect(map).toEqual(mapForCapture)
    expect(mixed).toEqual(mixedSnap)
    const pasteOpts = {
      layerMappings: [{ sourceLayerId: 'objects', targetLayerId: 'objects' }],
      collisionAuthorityLayerId: 'objects',
    }
    const mapSnap = structuredClone(map)
    const clipSnap = structuredClone(clipboard)
    const pasteOptsSnap = structuredClone(pasteOpts)
    const plan = planMapPaste(map, clipboard, { row: 1, col: 1 }, pasteOpts)
    expect(map).toEqual(mapSnap)
    expect(clipboard).toEqual(clipSnap)
    expect(pasteOpts).toEqual(pasteOptsSnap)
    expect(plan.canApply).toBe(false)
    expect(plan.patch).toEqual({ visual: [], collision: [] })
    expect(plan.issues.some((issue) => issue.code === 'out-of-bounds')).toBe(true)
  })

  test('粘贴撞图章归属槽是 plan 级硬错误，overwrite 也不能绕过', () => {
    const map = ownedMap()
    const clip = captureMapClipboard(
      'map-a',
      smallPaintedMap(),
      {
        kind: 'cells',
        visualSlots: [{ layerId: 'floor', row: 1, col: 0 }],
        gridPoints: [],
        hitScope: 'active-layer',
      },
      false,
    )!
    const plan = planMapPaste(map, clip, { row: 0, col: 0 })
    expect(plan.issues).toEqual([
      {
        code: 'visual-owned',
        message: '视觉槽 floor:0:0 属于图章放置组 "tree-1"；请进入组内编辑或先解组',
        ref: { layerId: 'floor', row: 0, col: 0 },
        ownerPlacementId: 'tree-1',
      },
    ])
    expect(plan.canApply).toBe(false)
    const forced = planMapPaste(map, clip, { row: 0, col: 0 }, { conflictPolicy: 'overwrite' })
    expect(forced.canApply).toBe(false)
  })

  test('无映射的粘贴按来源层身份落笔（identity fallback）', () => {
    const map = insertProjectMapLayer(
      smallPaintedMap(),
      buildProjectMapLayer(smallPaintedMap(), 'objects', '物件'),
    )
    const clip = captureMapClipboard(
      'map-a',
      map,
      {
        kind: 'cells',
        visualSlots: [{ layerId: 'floor', row: 0, col: 0 }],
        gridPoints: [],
        hitScope: 'active-layer',
      },
      false,
    )!
    const plan = planMapPaste(map, clip, { row: 2, col: 1 })
    expect(plan.canApply).toBe(true)
    expect(plan.patch.visual.map((write) => write.ref)).toEqual([
      { layerId: 'floor', row: 2, col: 1 },
      { layerId: 'floor', row: 2, col: 1 },
      { layerId: 'floor', row: 2, col: 1 },
    ])
    expect(plan.requiredWritableLayerIds).toEqual(['floor'])
  })
})
