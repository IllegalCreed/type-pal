import {
  formatStampTemplates,
  mapInstanceTilesetId,
  parseStampTemplates,
  type StampTemplate,
} from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import {
  addStampDraftLayer,
  canonicalizeStampDraft,
  createBlankStampDraft,
  deleteStampDraftLayer,
  eraseStampDraftCollision,
  eraseStampDraftVisual,
  moveStampDraftLayerTo,
  nextStampLayerSlotId,
  openStampDraft,
  reanchorStampDraft,
  resizeStampDraft,
  setStampDraftCollision,
  setStampDraftVisual,
  updateStampDraftLayer,
} from './stamp-draft.js'

function fixture(): StampTemplate {
  let draft = createBlankStampDraft('gate', '村口门楼', 'town')
  draft = setStampDraftVisual(draft, 'base', { row: 8, col: 7 }, 2, 'town', 0)
  draft = addStampDraftLayer(draft, { id: 'roof', name: '屋檐' })
  draft = setStampDraftVisual(draft, 'roof', { row: 7, col: 7 }, 8, 'roof', 2)
  draft = setStampDraftVisual(draft, 'roof', { row: 9, col: 7 }, 9, 'roof', 3)
  draft = setStampDraftCollision(draft, { row: 8, col: 7 }, 0)
  draft = setStampDraftCollision(draft, { row: 9, col: 7 }, 1)
  return draft
}

const available = new Map([
  ['town', new Set([2])],
  ['roof', new Set([8, 9])],
])

const TS = 'tiles'
const point = (row: number, col: number) => ({ row, col })

function painted(height = 2) {
  return setStampDraftVisual(
    createBlankStampDraft('bush', '灌木', TS),
    'base',
    point(8, 7),
    1,
    TS,
    height,
  )
}

describe('stamp draft surface and layer editing', () => {
  test('reanchor only changes the local anchor and must remain inside the mini map', () => {
    const before = fixture()
    const after = reanchorStampDraft(before, { row: 10, col: 8 })
    expect(after.anchor).toEqual({ row: 10, col: 8 })
    expect(after.layers).toEqual(before.layers)
    expect(() => reanchorStampDraft(before, { row: -1, col: 0 })).toThrow('边界内')
  })

  test('canvas resize is top-left anchored, expands dense matrices and only shrinks empty edges', () => {
    const before = fixture()
    const expanded = resizeStampDraft(before, 18, 10)
    expect(expanded).toMatchObject({ width: 18, height: 10, anchor: before.anchor })
    expect(resizeStampDraft(before, before.width, before.height)).toBe(before)
    expect(expanded.layers[1]?.tiles[7]?.[7]).toBe(8)
    expect(expanded.layers[1]?.heights?.[7]?.[7]).toBe(2)
    expect(expanded.layers[1]?.tiles).toHaveLength(20)
    expect(expanded.layers[1]?.tiles[0]).toHaveLength(18)
    expect(expanded.collision).toHaveLength(20)

    let compact = createBlankStampDraft('compact', '紧凑组合', 'town')
    compact = reanchorStampDraft(compact, { row: 0, col: 0 })
    compact = setStampDraftVisual(compact, 'base', { row: 0, col: 0 }, 2, 'town', 0)
    expect(resizeStampDraft(compact, 3, 2)).toMatchObject({ width: 3, height: 2 })
  })

  test('canvas shrink rejects clipping the anchor, visual tiles or collision', () => {
    expect(() => resizeStampDraft(fixture(), 7, 8)).toThrow('锚点')

    const visual = reanchorStampDraft(fixture(), { row: 0, col: 0 })
    expect(() => resizeStampDraft(visual, 7, 8)).toThrow('视觉瓦片')

    let collision = createBlankStampDraft('collision', '碰撞边缘', 'town')
    collision = reanchorStampDraft(collision, { row: 0, col: 0 })
    collision = setStampDraftVisual(collision, 'base', { row: 0, col: 0 }, 2, 'town', 0)
    collision = setStampDraftCollision(collision, { row: 0, col: 2 }, 1)
    expect(() => resizeStampDraft(collision, 2, 8)).toThrow('碰撞')
  })

  test('图层新增、排序、改名及删除保留实例和值', () => {
    let draft = fixture()
    draft = addStampDraftLayer(draft, { id: 'decor', name: '装饰' })
    draft = setStampDraftVisual(draft, 'decor', { row: 8, col: 8 }, 2, 'town', 4)
    draft = moveStampDraftLayerTo(draft, 'decor', 1)
    draft = updateStampDraftLayer(draft, 'decor', { name: '前景装饰' })
    expect(draft.layers.map(({ id }) => id)).toEqual(['base', 'decor', 'roof'])
    expect(draft.layers[1]?.heights?.[8]?.[8]).toBe(4)
    const same = draft
    draft = moveStampDraftLayerTo(draft, 'decor', 2)
    expect(draft.layers.map(({ id }) => id)).toEqual(['base', 'roof', 'decor'])
    expect(moveStampDraftLayerTo(draft, 'decor', 2)).toBe(draft)
    expect(same).not.toBe(draft)
    draft = deleteStampDraftLayer(draft, 'decor')
    expect(draft.layers.map(({ id }) => id)).toEqual(['base', 'roof'])
  })

  test('图层 ID 递增，跳过已占用的图层身份', () => {
    const draft = createBlankStampDraft('gate', '门楼', 'town')
    expect(nextStampLayerSlotId(draft, 'roof')).toBe('roof')
    const withRoof = addStampDraftLayer(draft, { id: 'roof', name: '屋檐' })
    expect(nextStampLayerSlotId(withRoof, 'roof')).toBe('roof-2')
    const withDetails = addStampDraftLayer(withRoof, { id: 'roof-2', name: '屋檐细节' })
    expect(nextStampLayerSlotId(withDetails, 'roof')).toBe('roof-3')
  })

  test('空 ID/空名/重复 ID/缺层精确拒绝', () => {
    const draft = painted()
    expect(() => addStampDraftLayer(draft, { id: ' ', name: 'x' })).toThrow(
      '组合图层 ID 和名称不能为空。',
    )
    expect(() => addStampDraftLayer(draft, { id: 'x', name: '' })).toThrow(
      '组合图层 ID 和名称不能为空。',
    )
    expect(() => addStampDraftLayer(draft, { id: 'base', name: '重' })).toThrow(
      '组合图层 ID “base” 已存在。',
    )
    expect(() => updateStampDraftLayer(draft, 'ghost', { name: 'n' })).toThrow(
      '组合图层 “ghost” 不存在。',
    )
    // 单层时 delete 先触发"至少保留一层"门（守卫顺序即合同）
    expect(() => deleteStampDraftLayer(draft, 'ghost')).toThrow('组合必须至少保留一个视觉层。')
  })

  test('moveLayerTo 越界/原位 no-op 返回原对象身份', () => {
    const draft = painted()
    expect(moveStampDraftLayerTo(draft, 'base', -1)).toBe(draft)
    expect(moveStampDraftLayerTo(draft, 'base', 99)).toBe(draft)
    expect(moveStampDraftLayerTo(draft, 'base', 0)).toBe(draft) // 原位
  })

  test('两层仅其一有值：删有值层拒绝（保最后视觉），删空层通过', () => {
    const two = addStampDraftLayer(painted(), { id: 'empty', name: '空层' })
    expect(() => deleteStampDraftLayer(two, 'ghost')).toThrow('组合图层 “ghost” 不存在。')
    // base 有视觉、empty 空 → 删 base 拒绝
    expect(() => deleteStampDraftLayer(two, 'base')).toThrow('不能删除包含最后一个视觉成员的图层。')
    // 删 empty（无视觉）通过
    const after = deleteStampDraftLayer(two, 'empty')
    expect(after.layers.map((layer) => layer.id)).toEqual(['base'])
    // 单层删 → 至少保留一层拒绝
    expect(() => deleteStampDraftLayer(painted(), 'base')).toThrow('组合必须至少保留一个视觉层。')
  })
})

describe('stamp draft content and canonical output', () => {
  test('open-save is byte stable and validates every per-cell source', () => {
    const first = canonicalizeStampDraft(openStampDraft(fixture()), available)
    const saved = formatStampTemplates([first])
    const [disk] = parseStampTemplates(saved)
    if (!disk) throw new Error('缺少已保存的模板')
    const reopened = openStampDraft(disk)
    const second = canonicalizeStampDraft(reopened, available)
    expect(formatStampTemplates([second])).toBe(saved)
    reopened.layers[0]!.tiles[8]![7] = 3
    expect(disk.layers[0]?.tiles[8]?.[7]).toBe(2)
    expect(first.tilesetRefs).toEqual(['roof', 'town'])
    expect(mapInstanceTilesetId(first, first.layers[0]!, 8, 7)).toBe('town')
    expect(() => canonicalizeStampDraft(first, new Map([['town', new Set([2])]]))).toThrow(
      '缺少 tileId',
    )
  })

  test('blank draft stays local-invalid and the last visual member cannot be erased', () => {
    let draft = createBlankStampDraft('new-gate', '新门楼', 'town')
    expect(() => canonicalizeStampDraft(draft)).toThrow('视觉瓦片实例')
    draft = setStampDraftVisual(draft, 'base', { row: 0, col: 0 }, 2, 'town', 0)
    expect(() => eraseStampDraftVisual(draft, 'base', { row: 0, col: 0 })).toThrow('至少保留')
  })

  test('setStampDraftVisual 越界/缺层拒绝；合法高度经 canonicalize 过 validator', () => {
    const blank = createBlankStampDraft('bush', '灌木', TS)
    const rejectSnap = structuredClone(blank)
    expect(() => setStampDraftVisual(blank, 'base', point(99, 0), 1, TS, 0)).toThrow(
      '组合绘制点超出局部地图边界。',
    )
    expect(blank).toEqual(rejectSnap)
    expect(() => setStampDraftVisual(blank, 'ghost', point(8, 7), 1, TS, 0)).toThrow(
      '组合图层 “ghost” 不存在。',
    )
    expect(blank).toEqual(rejectSnap)
    const paintSnap = structuredClone(blank)
    const paintedDraft = setStampDraftVisual(blank, 'base', point(8, 7), 1, TS, 2)
    expect(blank).toEqual(paintSnap)
    expect(paintedDraft.layers[0]!.tiles[8]![7]).toBe(1)
    expect(paintedDraft.layers[0]!.heights?.[8]![7]).toBe(2)
    const canonicalSnap = structuredClone(paintedDraft)
    const canonical = canonicalizeStampDraft(paintedDraft, new Map([[TS, new Set([1])]]))
    expect(paintedDraft).toEqual(canonicalSnap)
    expect(canonical.layers[0]?.heights?.[8]?.[7]).toBe(2)
  })

  test('setStampDraftCollision 越界/负值拒绝；0 值可 canonicalize', () => {
    const draft = painted(0)
    const rejectSnap = structuredClone(draft)
    expect(() => setStampDraftCollision(draft, point(-1, 0), 1)).toThrow(
      '组合绘制点超出局部地图边界。',
    )
    expect(draft).toEqual(rejectSnap)
    expect(() => setStampDraftCollision(draft, point(8, 7), -1)).toThrow('碰撞值必须是非负整数。')
    expect(draft).toEqual(rejectSnap)
    const writeSnap = structuredClone(draft)
    const withCollision = setStampDraftCollision(draft, point(8, 7), 0)
    expect(draft).toEqual(writeSnap)
    expect(withCollision.collision[8]![7]).toBe(0)
    const canonicalSnap = structuredClone(withCollision)
    expect(
      canonicalizeStampDraft(withCollision, new Map([[TS, new Set([1])]])).collision[8]![7],
    ).toBe(0)
    expect(withCollision).toEqual(canonicalSnap)
    const erased = eraseStampDraftCollision(withCollision, point(8, 7))
    expect(erased.collision[8]?.[7]).toBeNull()
    expect(withCollision.collision[8]?.[7]).toBe(0)
    expect(eraseStampDraftCollision(erased, point(8, 7))).toBe(erased)
  })

  test('后画字母序更小的瓦片集时，既有 cells 的来源索引被整体重映射', () => {
    let draft = createBlankStampDraft('d', '草稿', 'b')
    expect(draft.tilesetRefs).toEqual(['b'])
    draft = setStampDraftVisual(draft, 'base', { row: 8, col: 7 }, 3, 'b', 0)
    expect(draft.layers[0]?.sources[8]?.[7]).toBe(0)

    draft = setStampDraftVisual(draft, 'base', { row: 8, col: 8 }, 2, 'a', 0)
    expect(draft.tilesetRefs).toEqual(['a', 'b'])
    expect(draft.layers[0]?.sources[8]?.[7]).toBe(1)
    expect(draft.layers[0]?.sources[8]?.[8]).toBe(0)
    expect(draft.layers[0]?.tiles[8]?.[7]).toBe(3)
    expect(draft.layers[0]?.tiles[8]?.[8]).toBe(2)
  })

  test('高度键随内容生灭：全零后整键移除，非零时保留', () => {
    let draft = createBlankStampDraft('d', '草稿', 'b')
    draft = setStampDraftVisual(draft, 'base', { row: 8, col: 7 }, 3, 'b', 2)
    expect(draft.layers[0]?.heights?.[8]?.[7]).toBe(2)
    draft = setStampDraftVisual(draft, 'base', { row: 8, col: 8 }, 4, 'b', 0)
    expect(draft.layers[0]?.heights?.[8]?.[8]).toBe(0)

    draft = eraseStampDraftVisual(draft, 'base', { row: 8, col: 7 })
    expect(draft.layers[0]?.tiles[8]?.[7]).toBeNull()
    expect(draft.layers[0]?.heights).toBeUndefined()

    draft = setStampDraftVisual(draft, 'base', { row: 8, col: 7 }, 3, 'b', 1)
    expect(draft.layers[0]?.heights?.[8]?.[7]).toBe(1)
    draft = eraseStampDraftVisual(draft, 'base', { row: 8, col: 8 })
    expect(draft.layers[0]?.heights?.[8]?.[7]).toBe(1)
  })

  test('零高度落笔不引入 heights 键', () => {
    const draft = setStampDraftVisual(
      createBlankStampDraft('d', '草稿', 'b'),
      'base',
      { row: 8, col: 7 },
      3,
      'b',
      0,
    )
    expect(draft.layers[0]?.tiles[8]?.[7]).toBe(3)
    expect('heights' in (draft.layers[0] ?? {})).toBe(false)
  })
})
