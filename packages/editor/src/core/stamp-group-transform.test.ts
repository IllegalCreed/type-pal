import type { ProjectMap } from '@type-pal/content'
import {
  paintProjectMapCollision,
  paintProjectMapTiles,
  projectMapStampPlacements,
  removeProjectMapLayer,
  withProjectMapStampPlacements,
} from '@type-pal/reforge'
import { describe, expect, test } from 'vitest'
import {
  editorStateWithMap,
  legalGroupMap,
  legalGroupMapWithOrdinarySentinel,
} from './__tests__/cursor-map-logic-fixtures.js'
import { EditSession } from './edit-session.js'
import { ApplyProjectMapPatchCommand } from './map-patch-command.js'
import { TransformStampPlacementsCommand } from './stamp-group-command.js'
import {
  captureStampGroupClipboard,
  planStampGroupDelete,
  planStampGroupMove,
  planStampGroupPaste,
} from './stamp-group-transform.js'
import { stampVisualOwner } from './stamp-ownership.js'

const writable = { hiddenLayerIds: [] as string[], lockedLayerIds: [] as string[] }

function layer(map: ProjectMap, id: string) {
  const found = map.layers.find((entry) => entry.id === id)
  if (!found) throw new Error(`夹具缺少图层 ${id}`)
  return found
}

describe('planning and committing stamp group transforms', () => {
  test('move 保留 id/provenance 并原子移动 visual/height/collision，undo 精确还原', async () => {
    const before = legalGroupMap()
    const session = new EditSession(await editorStateWithMap('map-a', before))
    const plan = planStampGroupMove({
      mapId: 'map-a',
      map: before,
      mapRevision: 0,
      placementIds: ['tree-a'],
      targetAnchor: { row: 2, col: 1 },
      permission: writable,
    })
    expect(plan.canApply).toBe(true)
    expect(
      session.dispatchAtMapRevision('map-a', 0, new TransformStampPlacementsCommand(plan)),
    ).toBe(true)
    const moved = session.getState().maps['map-a']!
    const placement = projectMapStampPlacements(moved).find(({ id }) => id === 'tree-a')!
    expect(placement).toMatchObject({
      sourceStampId: 'tree',
      anchor: { row: 2, col: 1 },
      visualSlots: [
        { layerId: 'floor', row: 2, col: 1 },
        { layerId: 'objects', row: 3, col: 1 },
      ],
      gridPoints: [{ row: 3, col: 1 }],
    })
    expect(moved.layers[0]?.tiles[0]?.[0]).toBeNull()
    expect(moved.layers[1]?.tiles[1]?.[0]).toBeNull()
    expect(moved.layers[0]?.tiles[2]?.[1]).toBe(1)
    expect(moved.layers[1]?.tiles[3]?.[1]).toBe(2)
    expect(moved.layers[1]?.heights?.[3]?.[1]).toBe(3)
    expect(moved.collision[3]?.[1]).toBe(0)
    expect(projectMapStampPlacements(moved).find(({ id }) => id === 'tree-b')).toBeDefined()
    session.undo()
    expect(session.getState().maps['map-a']).toBe(before)
    session.redo()
    expect(
      projectMapStampPlacements(session.getState().maps['map-a']!).map(({ id }) => id),
    ).toEqual(['tree-a', 'tree-b'])
  })

  test('copy/repeat 保留源组且分配唯一新 id，cut clipboard 可保留原 id', async () => {
    const map = legalGroupMap(false)
    const session = new EditSession(await editorStateWithMap('map-a', map))
    const clipboard = captureStampGroupClipboard('map-a', map, ['tree-a'])!
    const first = planStampGroupPaste({
      mapId: 'map-a',
      map,
      mapRevision: 0,
      clipboard,
      targetAnchor: { row: 2, col: 1 },
      permission: writable,
    })
    expect(first.canApply).toBe(true)
    expect(session.dispatch(new TransformStampPlacementsCommand(first))).toBe(true)
    const copied = session.getState().maps['map-a']!
    expect(projectMapStampPlacements(copied).map(({ id }) => id)).toEqual(['tree-a', 'tree-a-copy'])
    expect(projectMapStampPlacements(copied)[1]?.gridPoints).toEqual([{ row: 3, col: 1 }])

    const repeat = planStampGroupPaste({
      mapId: 'map-a',
      map: copied,
      mapRevision: 1,
      clipboard,
      targetAnchor: { row: 4, col: 2 },
      permission: writable,
    })
    expect(session.dispatch(new TransformStampPlacementsCommand(repeat))).toBe(true)
    expect(
      projectMapStampPlacements(session.getState().maps['map-a']!).map(({ id }) => id),
    ).toEqual(['tree-a', 'tree-a-copy', 'tree-a-copy-2'])

    const cutClipboard = captureStampGroupClipboard('map-a', map, ['tree-a'], 'preserve')!
    const deletedPlan = planStampGroupDelete({
      mapId: 'map-a',
      map,
      mapRevision: 0,
      placementIds: ['tree-a'],
      permission: writable,
    })
    const cutSession = new EditSession(await editorStateWithMap('map-a', map))
    expect(cutSession.dispatch(new TransformStampPlacementsCommand(deletedPlan))).toBe(true)
    const deleted = cutSession.getState().maps['map-a']!
    const pasted = planStampGroupPaste({
      mapId: 'map-a',
      map: deleted,
      mapRevision: 1,
      clipboard: cutClipboard,
      targetAnchor: { row: 2, col: 1 },
      permission: writable,
    })
    expect(cutSession.dispatch(new TransformStampPlacementsCommand(pasted))).toBe(true)
    const restored = projectMapStampPlacements(cutSession.getState().maps['map-a']!)
    expect(restored.map(({ id, anchor }) => ({ id, anchor }))).toEqual([
      { id: 'tree-a', anchor: { row: 2, col: 1 } },
    ])
  })

  test('delete 始终清理全部通道并保持 canonical v4', async () => {
    const map = paintProjectMapCollision(legalGroupMap(false), [{ row: 1, col: 0, value: 7 }])
    const plan = planStampGroupDelete({
      mapId: 'map-a',
      map,
      mapRevision: 0,
      placementIds: ['tree-a'],
      permission: writable,
    })
    const session = new EditSession(await editorStateWithMap('map-a', map))
    expect(session.dispatch(new TransformStampPlacementsCommand(plan))).toBe(true)
    const deleted = session.getState().maps['map-a']!
    expect(deleted.version).toBe(4)
    expect(deleted.layers[0]?.tiles[0]?.[0]).toBeNull()
    expect(deleted.layers[1]?.tiles[1]?.[0]).toBeNull()
    expect(deleted.layers[1]?.heights?.[1]?.[0] ?? 0).toBe(0)
    expect(deleted.collision[1]?.[0]).toBe(0)
    expect(projectMapStampPlacements(deleted)).toEqual([])
  })

  test('planStampGroupMove 两个 id：精确成员/高度/碰撞与未选普通哨兵完整保真', async () => {
    const before = legalGroupMapWithOrdinarySentinel()
    const mapSnap = structuredClone(before)
    const session = new EditSession(await editorStateWithMap('map-a', before))
    const input = {
      mapId: 'map-a',
      map: before,
      mapRevision: 0,
      placementIds: ['tree-a', 'tree-b'],
      targetAnchor: { row: 0, col: 1 },
      permission: writable,
    }
    const inputSnapValue = structuredClone(input)
    const plan = planStampGroupMove(input)
    expect(before).toEqual(mapSnap)
    expect(input).toEqual(inputSnapValue)
    expect(plan.canApply).toBe(true)
    const planSnap = structuredClone(plan)
    const command = new TransformStampPlacementsCommand(plan)
    expect(plan).toEqual(planSnap)
    expect(session.dispatch(command)).toBe(true)
    expect(plan).toEqual(planSnap)
    expect(before).toEqual(mapSnap)
    const after = session.getState().maps['map-a']!
    expect(projectMapStampPlacements(after).map((placement) => placement.id)).toEqual([
      'tree-a',
      'tree-b',
    ])
    expect(
      projectMapStampPlacements(after).find((placement) => placement.id === 'tree-a'),
    ).toMatchObject({
      sourceStampId: 'tree',
      anchor: { row: 0, col: 1 },
      visualSlots: [
        { layerId: 'floor', row: 0, col: 1 },
        { layerId: 'objects', row: 1, col: 1 },
      ],
      gridPoints: [{ row: 1, col: 1 }],
    })
    expect(
      projectMapStampPlacements(after).find((placement) => placement.id === 'tree-b'),
    ).toMatchObject({
      sourceStampId: 'tree',
      anchor: { row: 4, col: 4 },
      visualSlots: [
        { layerId: 'floor', row: 4, col: 4 },
        { layerId: 'objects', row: 5, col: 4 },
      ],
      gridPoints: [{ row: 5, col: 4 }],
    })
    const floor = layer(after, 'floor')
    const objects = layer(after, 'objects')
    const floorBefore = layer(before, 'floor')
    const objectsBefore = layer(before, 'objects')
    expect(floor.tiles[0]![0]).toBeNull()
    expect(objects.tiles[1]![0]).toBeNull()
    expect(floor.tiles[4]![3]).toBeNull()
    expect(objects.tiles[5]![3]).toBeNull()
    expect(floor.tiles[0]![1]).toBe(1)
    expect(floor.sources?.[0]![1]).toBe(floorBefore.sources?.[0]![0])
    expect(floor.heights?.[0]![1] ?? 0).toBe(0)
    expect(objects.tiles[1]![1]).toBe(2)
    expect(objects.sources?.[1]![1]).toBe(objectsBefore.sources?.[1]![0])
    expect(objects.heights?.[1]![1]).toBe(3)
    expect(floor.tiles[4]![4]).toBe(4)
    expect(floor.heights?.[4]![4] ?? 0).toBe(0)
    expect(objects.tiles[5]![4]).toBe(5)
    expect(objects.heights?.[5]![4]).toBe(2)
    expect(objects.sources?.[5]![4]).toBe(objectsBefore.sources?.[5]![3])
    expect(after.collision[1]![0]).toBe(0)
    expect(after.collision[1]![1]).toBe(0)
    expect(after.collision[5]![3]).toBe(0)
    expect(after.collision[5]![4]).toBe(2)
    expect(floor.tiles[2]![2]).toBe(9)
    expect(floor.sources?.[2]![2]).toBe(floorBefore.sources?.[2]![2])
    expect(floor.heights?.[2]![2]).toBe(1)
    expect(after.collision[2]![2]).toBe(6)
    expect(stampVisualOwner(after, { layerId: 'floor', row: 2, col: 2 })).toBeUndefined()
  })

  test('planStampGroupDelete 只删列出的 id，另一组员格与通道仍在', async () => {
    const before = legalGroupMap()
    const mapSnap = structuredClone(before)
    const session = new EditSession(await editorStateWithMap('map-a', before))
    const input = {
      mapId: 'map-a',
      map: before,
      mapRevision: 0,
      placementIds: ['tree-a'],
      permission: writable,
    }
    const inputSnapValue = structuredClone(input)
    const plan = planStampGroupDelete(input)
    expect(before).toEqual(mapSnap)
    expect(input).toEqual(inputSnapValue)
    expect(plan.canApply).toBe(true)
    const planSnap = structuredClone(plan)
    const command = new TransformStampPlacementsCommand(plan)
    expect(plan).toEqual(planSnap)
    expect(session.dispatch(command)).toBe(true)
    expect(plan).toEqual(planSnap)
    expect(before).toEqual(mapSnap)
    const after = session.getState().maps['map-a']!
    expect(projectMapStampPlacements(after).map((placement) => placement.id)).toEqual(['tree-b'])
    expect(stampVisualOwner(after, { layerId: 'floor', row: 0, col: 0 })).toBeUndefined()
    expect(layer(after, 'floor').tiles[0]![0]).toBeNull()
    expect(stampVisualOwner(after, { layerId: 'floor', row: 4, col: 3 })).toBe('tree-b')
    expect(layer(after, 'floor').tiles[4]![3]).toBe(4)
    expect(layer(after, 'objects').tiles[5]![3]).toBe(5)
    expect(layer(after, 'objects').heights?.[5]![3]).toBe(2)
    expect(after.collision[5]![3]).toBe(2)
  })

  test('可提交 move/delete 计划的 nextSelection 与 placementSelection 形状', () => {
    const map = legalGroupMap(false)
    const move = planStampGroupMove({
      mapId: 'map-a',
      map,
      mapRevision: 1,
      placementIds: ['tree-a'],
      targetAnchor: { row: 4, col: 3 },
      permission: writable,
    })
    expect(move.canApply).toBe(true)
    expect(move.placementSelection).toEqual({
      kind: 'stamp-placements',
      placementIds: ['tree-a'],
    })
    expect(move.nextSelection).toEqual({
      kind: 'cells',
      hitScope: 'visible-unlocked-layers',
      visualSlots: [
        { layerId: 'floor', row: 4, col: 3 },
        { layerId: 'objects', row: 5, col: 3 },
      ],
      gridPoints: [{ row: 5, col: 3 }],
    })

    const del = planStampGroupDelete({
      mapId: 'map-a',
      map,
      mapRevision: 1,
      placementIds: ['tree-a'],
      permission: writable,
    })
    expect(del.canApply).toBe(true)
    expect(del.placementSelection).toEqual({ kind: 'none' })
    expect(del.nextSelection).toEqual({ kind: 'none' })
  })
})

describe('stamp group transfer boundaries', () => {
  test('未选中组 ownership 永久阻止 overwrite；普通内容冲突可显式覆盖', () => {
    const map = legalGroupMap()
    const ownerConflict = planStampGroupMove({
      mapId: 'map-a',
      map,
      mapRevision: 0,
      placementIds: ['tree-a'],
      targetAnchor: { row: 4, col: 3 },
      permission: writable,
      conflictPolicy: 'overwrite',
    })
    expect(ownerConflict.canApply).toBe(false)
    expect(ownerConflict.patch).toEqual({ visual: [], collision: [] })
    expect(stampVisualOwner(map, { layerId: 'floor', row: 0, col: 0 })).toBe('tree-a')
    expect(stampVisualOwner(map, { layerId: 'floor', row: 4, col: 3 })).toBe('tree-b')
    expect(ownerConflict.issues.map(({ code }) => code)).toEqual(
      expect.arrayContaining(['visual-owned', 'collision-owned']),
    )

    let ordinary = legalGroupMap(false)
    ordinary = paintProjectMapTiles(ordinary, [
      { layerId: 'floor', row: 2, col: 1, tileId: 1, tilesetId: 'tiles', height: 0 },
    ])
    const reject = planStampGroupMove({
      mapId: 'map-a',
      map: ordinary,
      mapRevision: 0,
      placementIds: ['tree-a'],
      targetAnchor: { row: 2, col: 1 },
      permission: writable,
    })
    expect(reject.conflicts).toHaveLength(1)
    expect(reject.canApply).toBe(false)
    const overwrite = planStampGroupMove({
      mapId: 'map-a',
      map: ordinary,
      mapRevision: 0,
      placementIds: ['tree-a'],
      targetAnchor: { row: 2, col: 1 },
      permission: writable,
      conflictPolicy: 'overwrite',
    })
    expect(overwrite.canApply).toBe(true)
  })

  test('成员层不可写、跨地图及越界的计划无可提交写入', () => {
    const map = legalGroupMap(false)
    const hidden = planStampGroupMove({
      mapId: 'map-a',
      map,
      mapRevision: 0,
      placementIds: ['tree-a'],
      targetAnchor: { row: 2, col: 1 },
      permission: { hiddenLayerIds: ['objects'], lockedLayerIds: [] },
    })
    expect(hidden.canApply).toBe(false)
    expect(hidden.issues[0]?.message).toContain('隐藏')
    const locked = planStampGroupMove({
      mapId: 'map-a',
      map,
      mapRevision: 0,
      placementIds: ['tree-a'],
      targetAnchor: { row: 2, col: 1 },
      permission: { hiddenLayerIds: [], lockedLayerIds: ['objects'] },
    })
    expect(locked.canApply).toBe(false)
    expect(locked.issues[0]?.message).toContain('锁定')
    const out = planStampGroupMove({
      mapId: 'map-a',
      map,
      mapRevision: 0,
      placementIds: ['tree-a'],
      targetAnchor: { row: 5, col: 4 },
      permission: writable,
    })
    expect(out.canApply).toBe(false)
    expect(out.issues.some(({ code }) => code === 'out-of-bounds')).toBe(true)
    const clipboard = captureStampGroupClipboard('other-map', map, ['tree-a'])!
    const cross = planStampGroupPaste({
      mapId: 'map-a',
      map,
      mapRevision: 0,
      clipboard,
      targetAnchor: { row: 2, col: 1 },
      permission: writable,
    })
    expect(cross.canApply).toBe(false)
    expect(cross.issues[0]?.message).toContain('跨地图')

    expect(out.patch).toEqual({ visual: [], collision: [] })
    expect(cross.patch).toEqual({ visual: [], collision: [] })
  })

  test('目标 anchor 即使与成员分离也必须在界内；复用的 move 快照遇地图变化即过期', () => {
    let map = legalGroupMap(false)
    const [placement] = projectMapStampPlacements(map)
    map = withProjectMapStampPlacements(map, [{ ...placement!, anchor: { row: 0, col: 4 } }])
    const clipboard = captureStampGroupClipboard('map-a', map, ['tree-a'], 'preserve')!
    const anchorOut = planStampGroupMove({
      mapId: 'map-a',
      map,
      mapRevision: 0,
      placementIds: ['tree-a'],
      targetAnchor: { row: 0, col: 1 },
      permission: writable,
      clipboard,
      expectedMap: map,
    })
    expect(anchorOut.canApply).toBe(false)
    expect(anchorOut.issues.map(({ message }) => message)).toEqual(
      expect.arrayContaining([expect.stringContaining('目标锚点越出地图边界')]),
    )

    const changed = paintProjectMapCollision(map, [{ row: 0, col: 3, value: 1 }])
    const stale = planStampGroupMove({
      mapId: 'map-a',
      map: changed,
      mapRevision: 1,
      placementIds: ['tree-a'],
      targetAnchor: { row: 2, col: 1 },
      permission: writable,
      clipboard,
      expectedMap: map,
    })
    expect(stale.canApply).toBe(false)
    expect(stale.issues[0]?.message).toContain('预览已过期')
  })

  test('no-op move 不能构造 Command，不污染 history/dirty/revision/redo', async () => {
    const map = legalGroupMap(false)
    const session = new EditSession(await editorStateWithMap('map-a', map))
    session.dispatch(
      new ApplyProjectMapPatchCommand(
        'map-a',
        { visual: [], collision: [{ ref: { row: 0, col: 2 }, value: 4 }] },
        { hiddenLayerIds: [], lockedLayerIds: [], requiredWritableLayerIds: ['floor'] },
      ),
    )
    expect(session.undo()).toBe(true)
    session.markSaved()
    const revision = session.getMapRevision('map-a')
    const plan = planStampGroupMove({
      mapId: 'map-a',
      map,
      mapRevision: revision,
      placementIds: ['tree-a'],
      targetAnchor: { row: 0, col: 0 },
      permission: writable,
    })
    expect(plan.changed).toBe(false)
    expect(plan.canApply).toBe(false)
    expect(() => new TransformStampPlacementsCommand(plan)).toThrow(/没有可提交的变化/)
    expect(session.isDirty()).toBe(false)
    expect(session.getMapRevision('map-a')).toBe(revision)
    expect(session.canRedo()).toBe(true)
    expect(session.redo()).toBe(true)
    expect(session.getState().maps['map-a']?.collision[0]?.[2]).toBe(4)
  })

  test('preserve 身份粘贴撞上仍存活的原始 id：整笔拒绝且 patch 双通道为空', () => {
    const map = legalGroupMap(false)
    const clip = captureStampGroupClipboard('map-a', map, ['tree-a'], 'preserve')!
    const plan = planStampGroupPaste({
      mapId: 'map-a',
      map,
      mapRevision: 1,
      clipboard: clip,
      targetAnchor: { row: 4, col: 3 },
      permission: writable,
    })
    expect(plan.canApply).toBe(false)
    expect(plan.issues).toEqual([
      {
        code: 'stamp-selection-unsupported',
        message: '剪切粘贴的原放置组 ID 已存在；请先删除原组，或重新执行复制。',
      },
    ])
    expect(plan.patch).toEqual({ visual: [], collision: [] })
    // 几何解析仍会产出供幽灵预览的 upsert 形状；只有提交门（canApply）被 issue 关闭。
    expect(plan.upsertPlacements).toEqual([
      {
        id: 'tree-a',
        sourceStampId: 'tree',
        sourceStampName: '树 A',
        anchor: { row: 4, col: 3 },
        visualSlots: [
          { layerId: 'floor', row: 4, col: 3 },
          { layerId: 'objects', row: 5, col: 3 },
        ],
        gridPoints: [{ row: 5, col: 3 }],
      },
    ])
  })

  test('move 快照与当前组选区不一致时 fail-loud 且零写', () => {
    const map = legalGroupMap()
    const clip = captureStampGroupClipboard('map-a', map, ['tree-a'], 'preserve')!
    const plan = planStampGroupMove({
      mapId: 'map-a',
      map,
      mapRevision: 1,
      placementIds: ['tree-b'],
      targetAnchor: { row: 4, col: 3 },
      permission: writable,
      clipboard: clip,
    })
    expect(plan.canApply).toBe(false)
    expect(plan.issues.map((issue) => issue.message)).toEqual([
      '组合移动快照与当前组选区不一致；请重新开始移动。',
    ])
    expect(plan.patch).toEqual({ visual: [], collision: [] })
  })

  test('组合粘贴目标层缺失：layer-missing 整笔失败，不产出 preparedPatch', () => {
    const map = legalGroupMap()
    const clip = captureStampGroupClipboard('map-a', map, ['tree-a'], 'copy')!
    const withoutGroups = withProjectMapStampPlacements(map, [])
    const removed = removeProjectMapLayer(withoutGroups, 'objects')
    const plan = planStampGroupPaste({
      mapId: 'map-a',
      map: removed,
      mapRevision: 1,
      clipboard: clip,
      targetAnchor: { row: 4, col: 3 },
      permission: writable,
    })
    expect(plan.issues).toContainEqual({
      code: 'layer-missing',
      message: '目标图层“objects”不存在。',
      ref: { layerId: 'objects', row: 5, col: 3 },
    })
    expect(plan.canApply).toBe(false)
    expect(plan.preparedPatch).toBeUndefined()
    expect(plan.patch).toEqual({ visual: [], collision: [] })
  })

  test('未知 placementIds 的 move 走空快照回退计划并精确报缺失', () => {
    const map = legalGroupMap()
    const plan = planStampGroupMove({
      mapId: 'map-a',
      map,
      mapRevision: 1,
      placementIds: ['ghost'],
      targetAnchor: { row: 4, col: 3 },
      permission: writable,
    })
    expect(plan.issues).toEqual([
      {
        code: 'stamp-selection-unsupported',
        message: '放置组“ghost”不存在或已被移除。',
      },
      {
        code: 'stamp-selection-unsupported',
        message: '组合移动快照与当前组选区不一致；请重新开始移动。',
      },
    ])
    expect(plan.canApply).toBe(false)
    expect(plan.changed).toBe(false)
    expect(plan.removePlacementIds).toEqual(['ghost'])
    expect(plan.upsertPlacements).toEqual([])
  })

  test('planStampGroupDelete 空列表/缺 id 抛公开错误，map 身份不变', () => {
    const map = legalGroupMap()
    const empty = {
      mapId: 'map-a',
      map,
      mapRevision: 0,
      placementIds: [] as string[],
      permission: writable,
    }
    const missing = {
      mapId: 'map-a',
      map,
      mapRevision: 0,
      placementIds: ['ghost'],
      permission: writable,
    }
    const mapSnap = structuredClone(map)
    const emptySnap = structuredClone(empty)
    const missingSnap = structuredClone(missing)
    expect(() => planStampGroupDelete(empty)).toThrow('请先选择至少一个完整放置组。')
    expect(map).toEqual(mapSnap)
    expect(empty).toEqual(emptySnap)
    expect(() => planStampGroupDelete(missing)).toThrow('请先选择至少一个完整放置组。')
    expect(map).toEqual(mapSnap)
    expect(missing).toEqual(missingSnap)
    expect(stampVisualOwner(map, { layerId: 'floor', row: 0, col: 0 })).toBe('tree-a')
  })
})
