import type { ProjectMap, StampTemplate } from '@type-pal/content'
import {
  buildBlankProjectMap,
  buildProjectMapLayer,
  insertProjectMapLayer,
  paintProjectMapCollision,
  paintProjectMapTiles,
  withProjectMapStampPlacements,
} from '@type-pal/reforge'
import { describe, expect, test } from 'vitest'
import { editorStateWithMap } from './__tests__/cursor-map-logic-fixtures.js'
import { EditSession } from './edit-session.js'
import { applyPreparedProjectMapPatch } from './map-patch.js'
import {
  canonicalizeStampDraft,
  createBlankStampDraft,
  setStampDraftCollision,
  setStampDraftVisual,
} from './stamp-draft.js'
import { stampCollisionOwner, stampVisualOwner } from './stamp-ownership.js'
import {
  type PlanStampPlacementInput,
  planStampPlacement,
  type StampPlacementIssueCode,
} from './stamp-placement.js'
import { PlaceStampCommand } from './stamp-placement-command.js'

function fixtureMap(): ProjectMap {
  let map = buildBlankProjectMap(5, 4, 'tiles-a')
  map = insertProjectMapLayer(map, buildProjectMapLayer(map, 'objects', '物件'))
  return map
}

function empty(rows = 4, cols = 2): Array<Array<number | null>> {
  return Array.from({ length: rows }, () => Array<number | null>(cols).fill(null))
}

function template(): StampTemplate {
  const groundTiles = empty()
  const groundSources = empty()
  groundTiles[0]![0] = 1
  groundSources[0]![0] = 0
  const crownTiles = empty()
  const crownSources = empty()
  crownTiles[1]![0] = 2
  crownTiles[2]![0] = 3
  crownSources[1]![0] = 1
  crownSources[2]![0] = 1
  const collision = empty()
  collision[1]![0] = 0
  collision[2]![0] = 1
  return {
    id: 'tree-house',
    name: '树屋',
    origin: 'authored',
    width: 2,
    height: 2,
    anchor: { row: 0, col: 0 },
    tilesetRefs: ['tiles-a', 'tiles-b'],
    layers: [
      { id: 'ground-slot', name: '地面槽', tiles: groundTiles, sources: groundSources },
      {
        id: 'crown-slot',
        name: '树冠槽',
        tiles: crownTiles,
        sources: crownSources,
        heights: [
          [0, 0],
          [3, 0],
          [4, 0],
          [0, 0],
        ],
      },
    ],
    collision,
  }
}

function planInput(patch: Partial<PlanStampPlacementInput> = {}): PlanStampPlacementInput {
  return {
    mapId: 'map-a',
    map: fixtureMap(),
    mapRevision: 7,
    template: template(),
    anchor: { row: 0, col: 1 },
    placementBaseHeight: 5,
    mappings: [
      { layerSlotId: 'ground-slot', targetLayerId: 'floor' },
      { layerSlotId: 'crown-slot', targetLayerId: 'objects' },
    ],
    permission: { hiddenLayerIds: [], lockedLayerIds: [] },
    availableTileIdsByTileset: new Map([
      ['tiles-a', new Set([1])],
      ['tiles-b', new Set([2, 3])],
    ]),
    conflictPolicy: 'reject',
    ...patch,
  }
}

function legalDraftTemplate() {
  const draft = setStampDraftCollision(
    setStampDraftVisual(
      createBlankStampDraft('bush', '灌木', 'tiles'),
      'base',
      { row: 8, col: 7 },
      1,
      'tiles',
      2,
    ),
    { row: 8, col: 7 },
    4,
  )
  return canonicalizeStampDraft(draft, new Map([['tiles', new Set([1])]]))
}

function twoLayerTemplate(): StampTemplate {
  const layer = (id: string, name: string): StampTemplate['layers'][number] => ({
    id,
    name,
    tiles: [
      [1, null],
      [null, null],
    ],
    sources: [
      [0, null],
      [null, null],
    ],
  })
  return {
    id: 'arch',
    name: '拱门',
    origin: 'authored',
    width: 2,
    height: 1,
    anchor: { row: 0, col: 0 },
    tilesetRefs: ['tiles'],
    layers: [layer('layer-a', '底层'), layer('layer-b', '顶层')],
    collision: [
      [null, null],
      [null, null],
    ],
  }
}

const writable = { hiddenLayerIds: [] as string[], lockedLayerIds: [] as string[] }

describe('stamp placement planning and submission', () => {
  test('multi-source dense content resolves coordinates and relative height atomically', () => {
    const input = planInput()
    const snapshot = structuredClone(input)
    const plan = planStampPlacement(input)
    expect(input).toEqual(snapshot)
    expect(plan.canApply).toBe(true)
    expect(plan.issues).toEqual([])
    expect(
      plan.resolvedVisual.map(({ ref, tilesetId, relativeHeight, height }) => ({
        ref,
        tilesetId,
        relativeHeight,
        height,
      })),
    ).toEqual([
      {
        ref: { layerId: 'floor', row: 0, col: 1 },
        tilesetId: 'tiles-a',
        relativeHeight: 0,
        height: 5,
      },
      {
        ref: { layerId: 'objects', row: 1, col: 1 },
        tilesetId: 'tiles-b',
        relativeHeight: 3,
        height: 8,
      },
      {
        ref: { layerId: 'objects', row: 2, col: 1 },
        tilesetId: 'tiles-b',
        relativeHeight: 4,
        height: 9,
      },
    ])
    expect(plan.resolvedCollision.map(({ ref, value }) => ({ ...ref, value }))).toEqual([
      { row: 1, col: 1, value: 0 },
      { row: 2, col: 1, value: 1 },
    ])
    if (!plan.preparedPatch) throw new Error('缺少已校验的地图写入')
    const applied = applyPreparedProjectMapPatch(input.map, plan.preparedPatch)
    expect(applied.tilesetRefs).toEqual(['tiles-a', 'tiles-b'])
    expect(applied.layers[1]?.sources[2]?.[1]).toBe(1)
    expect(applied.layers[1]?.tiles[2]?.[1]).toBe(3)
    expect(applied.layers[1]?.heights?.[2]?.[1]).toBe(9)
    expect(applied.collision[2]?.[1]).toBe(1)
    expect(plan.placement.visualSlots).toEqual([
      { layerId: 'floor', row: 0, col: 1 },
      { layerId: 'objects', row: 1, col: 1 },
      { layerId: 'objects', row: 2, col: 1 },
    ])
  })

  test('odd/even row mapping uses the same staggered lattice formula', () => {
    const even = planStampPlacement(planInput({ anchor: { row: 0, col: 1 } }))
    const odd = planStampPlacement(planInput({ anchor: { row: 1, col: 1 } }))
    expect(even.resolvedVisual[1]?.ref).toEqual({ layerId: 'objects', row: 1, col: 1 })
    expect(odd.resolvedVisual[1]?.ref).toEqual({ layerId: 'objects', row: 2, col: 2 })
  })

  test('PlaceStampCommand 应用后公开查询 owner，旁格仍无归属', async () => {
    const map = buildBlankProjectMap(8, 8, 'tiles')
    const template = legalDraftTemplate()
    const input = {
      mapId: 'map-a',
      map,
      mapRevision: 0,
      template,
      anchor: { row: 2, col: 2 },
      placementBaseHeight: 1,
      mappings: [{ layerSlotId: 'base', targetLayerId: 'floor' }],
      permission: { hiddenLayerIds: [] as string[], lockedLayerIds: [] as string[] },
      availableTileIdsByTileset: new Map([['tiles', new Set([1])]]),
      conflictPolicy: 'reject' as const,
    }
    const mapSnap = structuredClone(map)
    const inputBefore = structuredClone(input)
    const plan = planStampPlacement(input)
    expect(map).toEqual(mapSnap)
    expect(input).toEqual(inputBefore)
    const session = new EditSession(await editorStateWithMap('map-a', map))
    const planSnap = structuredClone(plan)
    template.name = '规划后输入已改名'
    const command = new PlaceStampCommand(plan)
    expect(command.label).toBe('放置图章“灌木”')
    expect(plan).toEqual(planSnap)
    expect(session.dispatch(command)).toBe(true)
    expect(plan).toEqual(planSnap)
    expect(map).toEqual(mapSnap)
    const after = session.getState().maps['map-a']!
    expect(stampVisualOwner(after, { layerId: 'floor', row: 2, col: 2 })).toBe(plan.placement.id)
    expect(stampCollisionOwner(after, { row: 2, col: 2 })).toBe(plan.placement.id)
    expect(stampVisualOwner(after, { layerId: 'floor', row: 0, col: 0 })).toBeUndefined()
    expect(after.layers[0]!.tiles[2]![2]).toBe(1)
    expect(after.layers[0]!.heights?.[2]![2]).toBe(3)
    expect(after.tilesetRefs).toEqual(['tiles'])
    expect(after.layers[0]?.sources[2]?.[2]).toBe(0)
    expect(after.collision[2]?.[2]).toBe(4)
  })

  test('ordinary content may be explicitly overwritten but owned members never are', () => {
    let map = paintProjectMapTiles(fixtureMap(), [
      { layerId: 'floor', row: 0, col: 1, tileId: 9, tilesetId: 'tiles-a', height: 0 },
    ])
    map = paintProjectMapCollision(map, [{ row: 1, col: 1, value: 2 }])
    const rejected = planStampPlacement(planInput({ map }))
    expect(rejected.conflicts).toEqual([
      {
        channel: 'visual',
        ref: { layerId: 'floor', row: 0, col: 1 },
        currentValue: 9,
        incomingValue: 1,
      },
      { channel: 'collision', ref: { row: 1, col: 1 }, currentValue: 2, incomingValue: 0 },
    ])
    expect(rejected.canApply).toBe(false)
    expect(planStampPlacement(planInput({ map, conflictPolicy: 'overwrite' })).canApply).toBe(true)

    const owned = withProjectMapStampPlacements(map, [
      {
        id: 'existing',
        anchor: { row: 0, col: 1 },
        visualSlots: [{ layerId: 'floor', row: 0, col: 1 }],
        gridPoints: [{ row: 1, col: 1 }],
      },
    ])
    const blocked = planStampPlacement(planInput({ map: owned, conflictPolicy: 'overwrite' }))
    expect(blocked.issues).toMatchObject([
      {
        code: 'visual-owned',
        ownerPlacementId: 'existing',
        ref: { layerId: 'floor', row: 0, col: 1 },
      },
      { code: 'collision-owned', ownerPlacementId: 'existing', ref: { row: 1, col: 1 } },
    ])
    expect(blocked.canApply).toBe(false)
    expect(blocked.preparedPatch).toBeUndefined()
  })

  test('已占 placementId / 未知 mapping / 重复 mapping / 锁定层：完整 issues、canApply=false、map 不变', () => {
    const blank = paintProjectMapTiles(fixtureMap(), [
      { layerId: 'floor', row: 0, col: 0, tileId: 9, tilesetId: 'tiles-a', height: 0 },
    ])
    // 建一个已存在的 placement 占位 id（真实 reforge 写入 API + 真实 validator；成员指向非空瓦片）
    const withPlacement = withProjectMapStampPlacements(blank, [
      {
        id: 'tree-house-placement',
        anchor: { row: 0, col: 0 },
        visualSlots: [{ layerId: 'floor', row: 0, col: 0 }],
        gridPoints: [],
      },
    ])
    const mapSnapshot = structuredClone(withPlacement)
    const usedId = planStampPlacement({ ...planInput({ map: withPlacement }) }).placement.id
    expect(usedId).toBe('tree-house-placement-2')

    const occupied = planStampPlacement({
      ...planInput({ map: withPlacement }),
      placementId: 'tree-house-placement',
    })
    expect(occupied.canApply).toBe(false)
    expect(occupied.preparedPatch).toBeUndefined()
    expect(occupied.issues).toEqual([
      {
        code: 'placement-id-duplicate',
        message: `放置组 ID "tree-house-placement" 已存在。`,
      },
    ])

    const unknown = planStampPlacement({
      ...planInput({ map: blank }),
      mappings: [
        { layerSlotId: 'ghost', targetLayerId: 'floor' },
        { layerSlotId: 'crown-slot', targetLayerId: 'objects' },
      ],
    })
    expect(unknown.issues.map((issue) => issue.code)).toEqual([
      'mapping-unknown-slot',
      'mapping-missing',
    ])

    const duplicate = planStampPlacement({
      ...planInput({ map: blank }),
      mappings: [
        { layerSlotId: 'ground-slot', targetLayerId: 'floor' },
        { layerSlotId: 'ground-slot', targetLayerId: 'floor' },
        { layerSlotId: 'crown-slot', targetLayerId: 'objects' },
      ],
    })
    expect(duplicate.issues.map((issue) => issue.code)).toEqual(['mapping-duplicate-slot'])

    const locked = planStampPlacement({
      ...planInput({ map: blank }),
      permission: { hiddenLayerIds: [], lockedLayerIds: ['floor'] },
    })
    expect(locked.issues.map((issue) => issue.code)).toEqual(['locked-layer'])
    expect(locked.canApply).toBe(false)

    expect(withPlacement).toEqual(mapSnapshot)
  })

  test('两个模板图层映射到同一目标层且同格落笔：ambiguous-destination 整笔拒绝', () => {
    const plan = planStampPlacement({
      mapId: 'map-a',
      map: buildBlankProjectMap(4, 2, 'tiles'),
      mapRevision: 1,
      template: twoLayerTemplate(),
      anchor: { row: 0, col: 0 },
      placementBaseHeight: 0,
      mappings: [
        { layerSlotId: 'layer-a', targetLayerId: 'floor' },
        { layerSlotId: 'layer-b', targetLayerId: 'floor' },
      ],
      permission: writable,
      availableTileIdsByTileset: new Map([['tiles', new Set([1])]]),
      conflictPolicy: 'reject',
    })
    expect(plan.issues).toContainEqual({
      code: 'ambiguous-destination',
      message: '多个组合实例映射到同一视觉槽 floor:0:0。',
      layerSlotId: 'layer-b',
      ref: { layerId: 'floor', row: 0, col: 0 },
    })
    expect(plan.canApply).toBe(false)
    expect(plan.resolvedVisual).toHaveLength(1)
    expect(plan.resolvedVisual[0]?.layerSlotId).toBe('layer-a')
    expect(plan.preparedPatch).toBeUndefined()
  })

  test('不安全的基准和合成高度不能走到地图写入', () => {
    expect(() => planStampPlacement(planInput({ placementBaseHeight: -3 }))).toThrow(
      '组合放置基准高度必须是非负安全整数，收到 -3',
    )
    const plan = planStampPlacement(planInput({ placementBaseHeight: Number.MAX_SAFE_INTEGER }))
    expect(plan.canApply).toBe(false)
    expect(plan.issues.some(({ message }) => message.includes('安全整数'))).toBe(true)
    expect(plan.preparedPatch).toBeUndefined()
  })

  const rejected: [string, Partial<PlanStampPlacementInput>, StampPlacementIssueCode][] = [
    ['缺图层映射', { mappings: [] }, 'mapping-missing'],
    [
      '缺目标层',
      {
        mappings: [
          { layerSlotId: 'ground-slot', targetLayerId: 'missing-layer' },
          { layerSlotId: 'crown-slot', targetLayerId: 'objects' },
        ],
      },
      'target-layer-missing',
    ],
    ['隐藏', { permission: { hiddenLayerIds: ['objects'], lockedLayerIds: [] } }, 'hidden-layer'],
    ['锁定', { permission: { hiddenLayerIds: [], lockedLayerIds: ['objects'] } }, 'locked-layer'],
    [
      '缺瓦片帧',
      { availableTileIdsByTileset: new Map([['tiles-a', new Set([1])]]) },
      'missing-tile',
    ],
    ['越界', { anchor: { row: 99, col: 0 } }, 'anchor-out-of-bounds'],
  ]

  test.each(rejected)('%s 阻止生成可提交计划', (_label, input, code) => {
    const plan = planStampPlacement(planInput(input))
    expect(plan.issues[0]?.code).toBe(code)
    expect(plan.canApply).toBe(false)
    expect(plan.preparedPatch).toBeUndefined()
  })
})
