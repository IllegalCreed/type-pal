// @vitest-environment jsdom
import type { StampTemplate } from '@type-pal/content'
import {
  buildBlankProjectMap,
  buildProjectMapLayer,
  insertProjectMapLayer,
  paintProjectMapCollision,
  paintProjectMapTiles,
} from '@type-pal/reforge'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test, vi } from 'vitest'
import { createBlankStampDraft, setStampDraftVisual } from '../core/stamp-draft.js'
import { planStampPlacement } from '../core/stamp-placement.js'
import { StampPlacementInspector } from './StampPlacementInspector.js'

function template(): StampTemplate {
  return {
    id: 'multi-conflict',
    name: '多冲突图章',
    origin: 'authored',
    anchor: { row: 0, col: 0 },
    width: 1,
    height: 1,
    tilesetRefs: ['tiles'],
    layers: [
      { id: 'floor-slot', name: '地面', tiles: [[1], [null]], sources: [[0], [null]] },
      { id: 'object-slot', name: '物件', tiles: [[1], [null]], sources: [[0], [null]] },
    ],
    collision: [[1], [null]],
  }
}

describe('StampPlacementInspector', () => {
  test('逐项列出全部普通冲突的通道、坐标与 current → incoming', () => {
    let map = buildBlankProjectMap(2, 2, 'tiles')
    map = insertProjectMapLayer(map, buildProjectMapLayer(map, 'objects', '物件'))
    map = paintProjectMapTiles(map, [
      { layerId: 'floor', row: 0, col: 0, tileId: 2, tilesetId: 'tiles', height: 0 },
      { layerId: 'objects', row: 0, col: 0, tileId: 3, tilesetId: 'tiles', height: 0 },
    ])
    map = paintProjectMapCollision(map, [{ row: 0, col: 0, value: 4 }])
    const stamp = template()
    const mappings = [
      { layerSlotId: 'floor-slot', targetLayerId: 'floor' },
      { layerSlotId: 'object-slot', targetLayerId: 'objects' },
    ]
    const plan = planStampPlacement({
      mapId: 'map-a',
      map,
      mapRevision: 7,
      template: stamp,
      anchor: { row: 0, col: 0 },
      placementBaseHeight: 0,
      mappings,
      permission: { hiddenLayerIds: [], lockedLayerIds: [] },
      availableTileIdsByTileset: new Map([['tiles', new Set([1, 2, 3])]]),
      conflictPolicy: 'reject',
    })

    const host = document.createElement('div')
    host.innerHTML = renderToStaticMarkup(
      <StampPlacementInspector
        template={stamp}
        map={map}
        mappings={mappings}
        plan={plan}
        activeLayerId="floor"
        hiddenLayerIds={new Set()}
        lockedLayerIds={new Set()}
        onMapSlot={vi.fn()}
        onCommit={vi.fn()}
        onOverwrite={vi.fn()}
        onCancel={vi.fn()}
      />,
    )

    const details = host.querySelector('[aria-label="组合放置问题明细"]')!
    expect(details.querySelectorAll('.ds-diagnostic-row--warning')).toHaveLength(3)
    expect(details.textContent).toMatch(/普通视觉.*floor · r0:c0.*2 → 1/s)
    expect(details.textContent).toMatch(/普通视觉.*objects · r0:c0.*3 → 1/s)
    expect(details.textContent).toMatch(/普通碰撞.*r0:c0.*4 → 1/s)
  })

  test('同一瓦片的重复素材缺失分别显示自身的目标格', () => {
    const map = buildBlankProjectMap(5, 1, 'tiles')
    let stamp = createBlankStampDraft('missing-tiles', '小径', 'tiles')
    for (let offset = 0; offset < 5; offset++) {
      stamp = setStampDraftVisual(stamp, 'base', { row: 8, col: 7 + offset }, 1, 'tiles', 0)
    }
    const mappings = [{ layerSlotId: 'base', targetLayerId: 'floor' }]
    const plan = planStampPlacement({
      mapId: 'map-a',
      map,
      mapRevision: 0,
      template: stamp,
      anchor: { row: 0, col: 0 },
      placementBaseHeight: 0,
      mappings,
      permission: { hiddenLayerIds: [], lockedLayerIds: [] },
      availableTileIdsByTileset: new Map([['tiles', new Set([0])]]),
      conflictPolicy: 'reject',
    })
    expect(plan.canApply).toBe(false)
    const host = document.createElement('div')
    host.innerHTML = renderToStaticMarkup(
      <StampPlacementInspector
        template={stamp}
        map={map}
        mappings={mappings}
        plan={plan}
        activeLayerId="floor"
        hiddenLayerIds={new Set()}
        lockedLayerIds={new Set()}
        onMapSlot={vi.fn()}
        onCommit={vi.fn()}
        onOverwrite={vi.fn()}
        onCancel={vi.fn()}
      />,
    )
    const details = host.querySelector('[aria-label="组合放置问题明细"]')!
    const rows = [...details.querySelectorAll('.ds-diagnostic-row--error')]
    expect(rows).toHaveLength(5)
    for (const [index, row] of rows.entries()) {
      expect(row.textContent).toContain('瓦片集 tiles 缺少 #1')
      expect(row.textContent).toContain(`floor · r0:c${index}`)
    }
  })
})
