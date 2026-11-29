import { projectMapStampPlacements } from '@type-pal/reforge'
import { describe, expect, test } from 'vitest'
import { legalGroupMap } from './__tests__/cursor-map-logic-fixtures.js'
import { captureStampGroupClipboard } from './stamp-group-clipboard.js'

describe('capturing stamp placement groups', () => {
  test('空列表 / 缺失组 → undefined；重复 id 去重仍捕获一份', () => {
    const map = legalGroupMap()
    expect(captureStampGroupClipboard('m1', map, [])).toBeUndefined()
    expect(captureStampGroupClipboard('m1', map, ['ghost'])).toBeUndefined()
    expect(captureStampGroupClipboard('m1', map, ['tree-a', 'ghost'])).toBeUndefined()
    const clipboard = captureStampGroupClipboard('m1', map, ['tree-a', 'tree-a'])
    expect(clipboard?.placements.map(({ sourceId }) => sourceId)).toEqual(['tree-a'])
  })

  test('clipboard 快照当前普通矩阵值，collision=0 仍显式包含', () => {
    const clip = captureStampGroupClipboard('map-a', legalGroupMap(), ['tree-a'])!
    expect(clip.sourceAnchor).toEqual({ row: 0, col: 0 })
    expect(clip.placements[0]).toMatchObject({
      sourceId: 'tree-a',
      sourceStampId: 'tree',
      visual: [
        { tileId: 1, tilesetId: 'tiles', height: 0 },
        { tileId: 2, tilesetId: 'tiles', height: 3 },
      ],
      collision: [{ value: 0 }],
    })
  })

  test('剪切快照保留原始身份，成员和锚点由剪贴板独立持有', () => {
    const map = legalGroupMap()
    const clipboard = captureStampGroupClipboard('map-a', map, ['tree-b'], 'preserve')
    expect(clipboard?.identity).toBe('preserve')
    expect(clipboard?.sourceMapId).toBe('map-a')
    expect(clipboard?.sourceAnchor).toEqual({ row: 4, col: 3 })
    const [placement] = clipboard?.placements ?? []
    expect(placement).toMatchObject({
      sourceId: 'tree-b',
      sourceStampId: 'tree',
      sourceStampName: '树 B',
      anchorOffset: { dRow: 0, du: 0 },
    })
    expect(placement?.collision).toEqual([
      { sourceRef: { row: 5, col: 3 }, offset: { dRow: 1, du: 1 }, value: 2 },
    ])
    const firstMember = placement?.visual[0]
    if (!firstMember || !clipboard) throw new Error('缺少已捕获的组成员')
    firstMember.sourceRef.col = 0
    clipboard.sourceAnchor.col = 0
    const original = projectMapStampPlacements(map).find(({ id }) => id === 'tree-b')
    expect(original?.anchor.col).toBe(3)
    expect(original?.visualSlots[0]?.col).toBe(3)
  })
})
