import type { ProjectMap } from '@type-pal/content'
import {
  buildBlankProjectMap,
  buildProjectMapLayer,
  insertProjectMapLayer,
  paintProjectMapCollision,
  paintProjectMapTiles,
  projectMapStampPlacements,
  withProjectMapStampPlacements,
} from '@type-pal/reforge'
import { describe, expect, test } from 'vitest'
import { editorStateWithMap } from './__tests__/cursor-map-logic-fixtures.js'
import { EditSession } from './edit-session.js'
import {
  EditStampPlacementCommand,
  TransformStampPlacementsCommand,
  UngroupStampPlacementsCommand,
} from './stamp-group-command.js'
import { planStampGroupMove } from './stamp-group-transform.js'

function fixtureMap(): ProjectMap {
  let map = buildBlankProjectMap(3, 2, 'starter')
  map = insertProjectMapLayer(map, buildProjectMapLayer(map, 'objects', '物件'))
  map = paintProjectMapTiles(map, [
    { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: 'starter', height: 0 },
    { layerId: 'objects', row: 1, col: 0, tileId: 2, tilesetId: 'starter', height: 5 },
  ])
  map = paintProjectMapCollision(map, [{ row: 1, col: 0, value: 2 }])
  return withProjectMapStampPlacements(map, [
    {
      id: 'tree-1',
      sourceStampId: 'tree',
      sourceStampName: '树',
      anchor: { row: 0, col: 0 },
      visualSlots: [
        { layerId: 'floor', row: 0, col: 0 },
        { layerId: 'objects', row: 1, col: 0 },
      ],
      gridPoints: [{ row: 1, col: 0 }],
    },
  ])
}

async function sessionFor(map: ProjectMap): Promise<EditSession> {
  return new EditSession(await editorStateWithMap('map-a', map))
}

const writable = { hiddenLayerIds: [] as string[], lockedLayerIds: [] as string[] }

describe('stamp placement member editing', () => {
  test('组内 tile/height/collision 原子编辑；collision=0 仍保留 membership', async () => {
    const before = fixtureMap()
    const session = await sessionFor(before)
    const command = new EditStampPlacementCommand({
      mapId: 'map-a',
      map: before,
      placementId: 'tree-1',
      activeLayerId: 'objects',
      permission: writable,
      patch: {
        visual: [
          {
            channel: 'tileId',
            ref: { layerId: 'objects', row: 1, col: 0 },
            value: 3,
          },
          {
            channel: 'height',
            ref: { layerId: 'objects', row: 1, col: 0 },
            value: 6,
          },
        ],
        collision: [{ ref: { row: 1, col: 0 }, value: 0 }],
      },
    })
    expect(session.dispatch(command)).toBe(true)
    const edited = session.getState().maps['map-a']!
    expect(edited.layers[1]?.tiles[1]?.[0]).toBe(3)
    expect(edited.layers[1]?.heights?.[1]?.[0]).toBe(6)
    expect(edited.collision[1]?.[0]).toBe(0)
    expect(projectMapStampPlacements(edited)[0]?.gridPoints).toEqual([{ row: 1, col: 0 }])
    expect(session.undo()).toBe(true)
    expect(session.getState().maps['map-a']).toBe(before)
    expect(session.redo()).toBe(true)
    const redone = session.getState().maps['map-a']!
    expect(redone.layers[1]?.tiles[1]?.[0]).toBe(3)
    expect(redone.collision[1]?.[0]).toBe(0)
    expect(projectMapStampPlacements(redone)[0]?.gridPoints).toEqual([{ row: 1, col: 0 }])
  })

  test('碰撞编辑要求 placement 涉及的全部视觉层可写', () => {
    const map = fixtureMap()
    expect(
      () =>
        new EditStampPlacementCommand({
          mapId: 'map-a',
          map,
          placementId: 'tree-1',
          activeLayerId: 'objects',
          permission: { hiddenLayerIds: [], lockedLayerIds: ['floor'] },
          patch: {
            visual: [],
            collision: [{ ref: { row: 1, col: 0 }, value: 3 }],
          },
        }),
    ).toThrow(/锁定/)
  })

  test('擦除同步缩减 visual identity，最后一个视觉成员整笔拒绝', async () => {
    const before = fixtureMap()
    const session = await sessionFor(before)
    const command = new EditStampPlacementCommand({
      mapId: 'map-a',
      map: before,
      placementId: 'tree-1',
      activeLayerId: 'objects',
      permission: writable,
      patch: { visual: [], collision: [] },
      removeVisualSlots: [{ layerId: 'objects', row: 1, col: 0 }],
    })
    expect(session.dispatch(command)).toBe(true)
    const shrunk = session.getState().maps['map-a']!
    expect(shrunk.layers[1]?.tiles[1]?.[0]).toBeNull()
    expect(shrunk.layers[1]?.heights?.[1]?.[0] ?? 0).toBe(0)
    expect(projectMapStampPlacements(shrunk)[0]?.visualSlots).toEqual([
      { layerId: 'floor', row: 0, col: 0 },
    ])
    expect(
      () =>
        new EditStampPlacementCommand({
          mapId: 'map-a',
          map: shrunk,
          placementId: 'tree-1',
          activeLayerId: 'floor',
          permission: writable,
          patch: { visual: [], collision: [] },
          removeVisualSlots: [{ layerId: 'floor', row: 0, col: 0 }],
        }),
    ).toThrow(/最后一个视觉成员/)
  })

  test('显式移出 collision membership 保留当前矩阵值', async () => {
    const before = fixtureMap()
    const session = await sessionFor(before)
    const command = new EditStampPlacementCommand({
      mapId: 'map-a',
      map: before,
      placementId: 'tree-1',
      activeLayerId: 'objects',
      permission: writable,
      patch: { visual: [], collision: [] },
      removeGridPoints: [{ row: 1, col: 0 }],
    })
    expect(session.dispatch(command)).toBe(true)
    const result = session.getState().maps['map-a']!
    expect(result.collision).toBe(before.collision)
    expect(result.collision[1]?.[0]).toBe(2)
    expect(projectMapStampPlacements(result)[0]?.gridPoints).toEqual([])
  })

  test('碰撞成员不能在同一原子里既改值又移出 identity', () => {
    const before = fixtureMap()
    expect(
      () =>
        new EditStampPlacementCommand({
          mapId: 'map-a',
          map: before,
          placementId: 'tree-1',
          activeLayerId: 'objects',
          permission: writable,
          patch: {
            visual: [],
            collision: [{ ref: { row: 1, col: 0 }, value: 9 }],
          },
          removeGridPoints: [{ row: 1, col: 0 }],
        }),
    ).toThrow(/不能同时修改并移出放置组/)
    expect(before.collision[1]?.[0]).toBe(2)
    expect(projectMapStampPlacements(before)[0]?.gridPoints).toEqual([{ row: 1, col: 0 }])
  })

  test('组内 no-op 不置脏、不清 redo；失败构造也不触碰 history', async () => {
    const before = fixtureMap()
    const session = await sessionFor(before)
    const changed = new EditStampPlacementCommand({
      mapId: 'map-a',
      map: before,
      placementId: 'tree-1',
      activeLayerId: 'objects',
      permission: writable,
      patch: {
        visual: [
          {
            channel: 'tileId',
            ref: { layerId: 'objects', row: 1, col: 0 },
            value: 3,
          },
        ],
        collision: [],
      },
    })
    expect(session.dispatch(changed)).toBe(true)
    expect(session.undo()).toBe(true)
    session.markSaved()
    const revision = session.getMapRevision('map-a')
    const noOp = new EditStampPlacementCommand({
      mapId: 'map-a',
      map: before,
      placementId: 'tree-1',
      activeLayerId: 'objects',
      permission: writable,
      patch: {
        visual: [
          {
            channel: 'tileId',
            ref: { layerId: 'objects', row: 1, col: 0 },
            value: 2,
          },
        ],
        collision: [],
      },
    })
    expect(session.dispatch(noOp)).toBe(false)
    expect(session.isDirty()).toBe(false)
    expect(session.canRedo()).toBe(true)
    expect(session.getMapRevision('map-a')).toBe(revision)
    expect(
      () =>
        new EditStampPlacementCommand({
          mapId: 'map-a',
          map: before,
          placementId: 'tree-1',
          activeLayerId: 'objects',
          permission: writable,
          patch: {
            visual: [],
            collision: [{ ref: { row: 1, col: 0 }, value: 9 }],
          },
          removeGridPoints: [{ row: 1, col: 0 }],
        }),
    ).toThrow(/不能同时修改并移出放置组/)
    expect(session.isDirty()).toBe(false)
    expect(session.canRedo()).toBe(true)
    expect(session.redo()).toBe(true)
  })

  test('跨层写、组外扩张与任一成员层锁定都 fail-loud', () => {
    const map = fixtureMap()
    expect(
      () =>
        new EditStampPlacementCommand({
          mapId: 'map-a',
          map,
          placementId: 'tree-1',
          activeLayerId: 'objects',
          permission: writable,
          patch: {
            visual: [
              {
                channel: 'tileId',
                ref: { layerId: 'objects', row: 2, col: 1 },
                value: 3,
              },
            ],
            collision: [],
          },
        }),
    ).toThrow(/不能扩张到组外/)
    expect(
      () =>
        new EditStampPlacementCommand({
          mapId: 'map-a',
          map,
          placementId: 'tree-1',
          activeLayerId: 'objects',
          permission: writable,
          patch: {
            visual: [
              {
                channel: 'tileId',
                ref: { layerId: 'floor', row: 0, col: 0 },
                value: 3,
              },
            ],
            collision: [],
          },
        }),
    ).toThrow(/当前活动层/)
    expect(
      () =>
        new UngroupStampPlacementsCommand({
          mapId: 'map-a',
          map,
          placementIds: ['tree-1'],
          permission: { hiddenLayerIds: [], lockedLayerIds: ['floor'] },
        }),
    ).toThrow(/已锁定/)
  })

  test('组内编辑构造器：未知组、未知活动层与非成员输入都精确拒绝', () => {
    const map = fixtureMap()
    const baseInput = {
      mapId: 'map-a',
      map,
      placementId: 'tree-1',
      activeLayerId: 'objects',
      permission: writable,
    }
    expect(
      () =>
        new EditStampPlacementCommand({
          ...baseInput,
          placementId: 'gone',
          patch: { visual: [], collision: [] },
        }),
    ).toThrow('图章放置组 "gone" 不存在或已被移除。')
    expect(
      () =>
        new EditStampPlacementCommand({
          ...baseInput,
          activeLayerId: 'ghost-layer',
          patch: { visual: [], collision: [] },
        }),
    ).toThrow('活动图层 "ghost-layer" 不存在，不能组内编辑。')
    expect(
      () =>
        new EditStampPlacementCommand({
          ...baseInput,
          patch: { visual: [], collision: [] },
          removeVisualSlots: [{ layerId: 'floor', row: 0, col: 0 }],
        }),
    ).toThrow('组内视觉编辑只能作用于当前活动层成员。')
    expect(
      () =>
        new EditStampPlacementCommand({
          ...baseInput,
          patch: {
            visual: [
              { channel: 'tileId', ref: { layerId: 'objects', row: 2, col: 2 }, value: null },
            ],
            collision: [],
          },
        }),
    ).toThrow('不属于放置组')
    expect(
      () =>
        new EditStampPlacementCommand({
          ...baseInput,
          patch: { visual: [], collision: [] },
          removeGridPoints: [{ row: 2, col: 2 }],
        }),
    ).toThrow('碰撞格点 2:2 不属于放置组 "tree-1"。')
  })
})

describe('stamp group ungroup and transform submission', () => {
  test('解组只删 identity；始终保持 canonical v4，undo 精确恢复', async () => {
    const before = fixtureMap()
    const layers = before.layers
    const collision = before.collision
    const session = await sessionFor(before)
    expect(
      session.dispatch(
        new UngroupStampPlacementsCommand({
          mapId: 'map-a',
          map: before,
          placementIds: ['tree-1'],
          permission: writable,
        }),
      ),
    ).toBe(true)
    const ungrouped = session.getState().maps['map-a']!
    expect(ungrouped.version).toBe(4)
    expect(ungrouped.layers).toBe(layers)
    expect(ungrouped.collision).toBe(collision)
    expect(session.undo()).toBe(true)
    expect(session.getState().maps['map-a']).toBe(before)
    expect(session.redo()).toBe(true)
    const redone = session.getState().maps['map-a']!
    expect(projectMapStampPlacements(redone)).toEqual([])
    expect(redone.layers).toBe(layers)
    expect(redone.collision).toBe(collision)
  })

  test('部分解组保持 v4 矩阵引用并只移除指定 identity', async () => {
    let before = fixtureMap()
    before = paintProjectMapTiles(before, [
      { layerId: 'floor', row: 2, col: 1, tileId: 3, tilesetId: 'starter', height: 0 },
    ])
    before = withProjectMapStampPlacements(before, [
      ...projectMapStampPlacements(before),
      {
        id: 'tree-2',
        sourceStampId: 'tree',
        sourceStampName: '树 2',
        anchor: { row: 2, col: 1 },
        visualSlots: [{ layerId: 'floor', row: 2, col: 1 }],
        gridPoints: [],
      },
    ])
    const layers = before.layers
    const collision = before.collision
    const session = await sessionFor(before)
    const command = new UngroupStampPlacementsCommand({
      mapId: 'map-a',
      map: before,
      placementIds: ['tree-1'],
      permission: writable,
    })
    expect(session.dispatch(command)).toBe(true)
    const result = session.getState().maps['map-a']!
    expect(result.version).toBe(4)
    expect(result.layers).toBe(layers)
    expect(result.collision).toBe(collision)
    expect(projectMapStampPlacements(result).map((placement) => placement.id)).toEqual(['tree-2'])
  })

  test('解组空选区与含未知 id 的选区都在构造期精确拒绝', () => {
    const map = fixtureMap()
    expect(
      () =>
        new UngroupStampPlacementsCommand({
          mapId: 'map-a',
          map,
          placementIds: [],
          permission: writable,
        }),
    ).toThrow('请先选择至少一个图章放置组。')
    expect(
      () =>
        new UngroupStampPlacementsCommand({
          mapId: 'map-a',
          map,
          placementIds: ['gone'],
          permission: writable,
        }),
    ).toThrow('图章放置组 "gone" 不存在或已被移除。')
    expect(projectMapStampPlacements(map).map(({ id }) => id)).toEqual(['tree-1'])
  })

  test('reject 组合移动计划直接构造 Command 时以冲突数回退文案', () => {
    const occupied = paintProjectMapTiles(fixtureMap(), [
      { layerId: 'floor', row: 2, col: 1, tileId: 3, tilesetId: 'starter', height: 0 },
    ])
    const plan = planStampGroupMove({
      mapId: 'map-a',
      map: occupied,
      mapRevision: 1,
      placementIds: ['tree-1'],
      targetAnchor: { row: 2, col: 1 },
      permission: writable,
      conflictPolicy: 'reject',
    })
    expect(plan.issues).toEqual([])
    expect(plan.conflicts).toEqual([
      {
        channel: 'visual',
        ref: { layerId: 'floor', row: 2, col: 1 },
        currentValue: 3,
        incomingValue: 1,
      },
    ])
    expect(plan.canApply).toBe(false)
    expect(() => new TransformStampPlacementsCommand(plan)).toThrow('组合目标有 1 处普通内容冲突。')
  })

  const stalePlans = [
    {
      name: '组内编辑',
      build: (map: ProjectMap) =>
        new EditStampPlacementCommand({
          mapId: 'map-a',
          map,
          placementId: 'tree-1',
          activeLayerId: 'objects',
          permission: writable,
          patch: {
            visual: [{ channel: 'tileId', ref: { layerId: 'objects', row: 1, col: 0 }, value: 3 }],
            collision: [],
          },
        }),
      error: '图章放置组编辑计划已过期',
    },
    {
      name: '解组',
      build: (map: ProjectMap) =>
        new UngroupStampPlacementsCommand({
          mapId: 'map-a',
          map,
          placementIds: ['tree-1'],
          permission: writable,
        }),
      error: '解组计划已过期',
    },
    {
      name: '整组变换',
      build: (map: ProjectMap) =>
        new TransformStampPlacementsCommand(
          planStampGroupMove({
            mapId: 'map-a',
            map,
            mapRevision: 0,
            placementIds: ['tree-1'],
            targetAnchor: { row: 2, col: 1 },
            permission: writable,
            conflictPolicy: 'overwrite',
          }),
        ),
      error: '组合变换计划已过期',
    },
  ]

  test.each(stalePlans)('$name 拒绝未加载或已变化的地图，不发布替换', async ({ build, error }) => {
    const before = fixtureMap()
    const planned = build(before)
    const stale = insertProjectMapLayer(before, buildProjectMapLayer(before, 'extra', '额外'))
    const session = await sessionFor(stale)
    const state = session.getState()
    expect(() => planned.apply({ ...state, maps: {} })).toThrow('尚未加载或不存在')
    expect(() => planned.invert({ ...state, maps: {} })).toThrow('尚未加载或不存在')
    expect(() => session.dispatch(planned)).toThrow(error)
    expect(session.getState()).toBe(state)
    expect(session.getState().maps['map-a']).toBe(stale)
    expect(session.canUndo()).toBe(false)
    expect(session.isDirty()).toBe(false)
  })
})
