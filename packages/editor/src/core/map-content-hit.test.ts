import {
  buildBlankProjectMap,
  buildProjectMapLayer,
  insertProjectMapLayer,
  paintProjectMapTiles,
  type RleFrame,
} from '@type-pal/reforge'
import { describe, expect, test } from 'vitest'
import { hitTestMapContent } from './map-content-hit.js'

function twoLayerMap() {
  const base = buildBlankProjectMap(3, 2, 'tiles')
  return insertProjectMapLayer(base, buildProjectMapLayer(base, 'objects', '物件'))
}

function frame(width: number, height: number, opaqueAt: [number, number][]): RleFrame {
  const opaque = new Uint8Array(width * height)
  for (const [x, y] of opaqueAt) opaque[y * width + x] = 1
  return { width, height, opaque, pixels: new Uint8Array(width * height) }
}

describe('map content hit testing', () => {
  test('活动层越出源格的 opaque 像素优先于光标逻辑格；逻辑格仍在候选', () => {
    let map = buildBlankProjectMap(3, 1, 'tiles')
    map = paintProjectMapTiles(map, [
      { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
      { layerId: 'floor', row: 0, col: 1, tileId: 2, tilesetId: 'tiles', height: 0 },
    ])
    const tiles = new Map<number, RleFrame>([
      [1, frame(64, 16, [[48, 8]])],
      [2, frame(32, 16, [[16, 8]])],
    ])
    const registry = new Map([['tiles', tiles]])
    const hit = hitTestMapContent(map, registry, 32, 0, { activeLayerId: 'floor' })
    expect(hit.logicalPoint).toEqual({ row: 0, col: 1 })
    // 同层有多个 opaque 重叠时与 renderer 的“后画在上”一致，逻辑格 tile #2 最后绘制。
    expect(hit.primary?.ref).toEqual({ layerId: 'floor', row: 0, col: 1 })
    expect(hit.candidates.map((item) => item.ref)).toEqual([
      { layerId: 'floor', row: 0, col: 0 },
      { layerId: 'floor', row: 0, col: 1 },
    ])

    // 让逻辑格像素透明后，仍命中越界可见像素的真实源格，而不是逻辑槽。
    tiles.set(2, frame(32, 16, []))
    const visible = hitTestMapContent(map, registry, 32, 0, { activeLayerId: 'floor' })
    expect(visible.primary?.ref).toEqual({ layerId: 'floor', row: 0, col: 0 })
    expect(visible.candidates.some((item) => item.logicalHit && item.ref.col === 1)).toBe(true)
  })

  test('Alt 候选按面板顶层优先再 row/col；跨层像素不抢活动层，locked 灰显', () => {
    let map = twoLayerMap()
    map = paintProjectMapTiles(map, [
      { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
      { layerId: 'objects', row: 0, col: 0, tileId: 2, tilesetId: 'tiles', height: 2 },
    ])
    const solid = frame(32, 16, [[16, 8]])
    const hit = hitTestMapContent(
      map,
      new Map([
        [
          'tiles',
          new Map([
            [1, solid],
            [2, solid],
          ]),
        ],
      ]),
      0,
      0,
      {
        activeLayerId: 'floor',
        lockedLayerIds: new Set(['objects']),
      },
    )
    expect(hit.primary?.ref.layerId).toBe('floor')
    expect(hit.candidates.map((item) => item.ref.layerId)).toEqual(['objects', 'floor'])
    expect(hit.candidates[0]).toMatchObject({ locked: true, selectable: false })
  })

  test('命中候选携带非空实例的真实绘制边界，空槽候选没有 imageBounds', () => {
    let map = buildBlankProjectMap(3, 1, 'tiles')
    map = paintProjectMapTiles(map, [
      { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
    ])
    const registry = new Map([['tiles', new Map([[1, frame(64, 16, [[32, 8]])]])]])
    const hit = hitTestMapContent(map, registry, 0, 0, { activeLayerId: 'floor' })
    const primary = hit.candidates.find((item) => item.ref.col === 0)
    expect(primary?.imageBounds).toEqual({ x: -16, y: -8, width: 64, height: 16 })
    expect(hit.logicalPoint).toEqual({ row: 0, col: 0 })

    const emptySlotHit = hitTestMapContent(buildBlankProjectMap(3, 1, 'tiles'), new Map(), 32, 0, {
      activeLayerId: 'floor',
    })
    const emptyCandidate = emptySlotHit.candidates.find((item) => item.ref.col === 1)
    expect(emptyCandidate?.tileId).toBeNull()
    expect(emptyCandidate?.imageBounds).toBeUndefined()
  })
})
