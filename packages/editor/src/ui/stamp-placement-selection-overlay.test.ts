// @vitest-environment jsdom

import {
  buildBlankProjectMap,
  buildProjectMapLayer,
  insertProjectMapLayer,
  paintProjectMapTiles,
  withProjectMapStampPlacements,
} from '@type-pal/reforge'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { stampPlacementAllMemberSelection } from '../core/map-selection.js'
import { buildStampPlacementIndex } from '../core/stamp-ownership.js'
import { drawMapSelectionOverlay } from './map-selection-overlay.js'
import { drawStampPlacementSelectionOverlay } from './stamp-placement-selection-overlay.js'

vi.mock('./map-selection-overlay.js', () => ({ drawMapSelectionOverlay: vi.fn() }))

function mapFixture() {
  let map = buildBlankProjectMap(2, 2, 'tiles')
  map = insertProjectMapLayer(map, buildProjectMapLayer(map, 'objects', '物件'))
  map = paintProjectMapTiles(map, [
    { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId: 'tiles', height: 0 },
    { layerId: 'objects', row: 0, col: 0, tileId: 2, tilesetId: 'tiles', height: 3 },
  ])
  return withProjectMapStampPlacements(map, [
    {
      id: 'tree-1',
      anchor: { row: 0, col: 0 },
      visualSlots: [
        { layerId: 'floor', row: 0, col: 0 },
        { layerId: 'objects', row: 0, col: 0 },
      ],
      gridPoints: [{ row: 0, col: 0 }],
    },
  ])
}

function context() {
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) throw new Error('Missing canvas for placement selection')
  return ctx
}

describe('stamp placement selection overlay', () => {
  beforeEach(() => {
    vi.mocked(drawMapSelectionOverlay).mockClear()
  })

  test('hidden visual 不画但 collision=0 membership 仍画，并标 anchor', () => {
    const ctx = context()
    const map = mapFixture()
    const view = { zoom: 1, panX: -20, panY: -20 }
    drawStampPlacementSelectionOverlay(ctx, {
      map,
      placementIds: ['tree-1'],
      view,
      hiddenLayerIds: new Set(['objects']),
      lockedLayerIds: new Set(),
      showCollision: true,
      activeLayerId: 'floor',
    })
    expect(vi.mocked(drawMapSelectionOverlay)).toHaveBeenCalledExactlyOnceWith(
      ctx,
      {
        kind: 'cells',
        visualSlots: [{ layerId: 'floor', row: 0, col: 0 }],
        gridPoints: [{ row: 0, col: 0 }],
        hitScope: 'visible-unlocked-layers',
      },
      view,
      { tone: 'selected' },
    )
    expect([...ctx.getImageData(21, 22, 1, 1).data]).toEqual([11, 23, 40, 255])
    expect(ctx.getImageData(40, 40, 1, 1).data[3]).toBe(0)
  })

  test('组内模式先画整组轮廓，再只突出活动层视觉与独立碰撞', () => {
    const ctx = context()
    const map = mapFixture()
    const view = { zoom: 1, panX: 0, panY: 0 }
    drawStampPlacementSelectionOverlay(ctx, {
      map,
      placementIds: ['tree-1'],
      view,
      hiddenLayerIds: new Set(),
      lockedLayerIds: new Set(),
      showCollision: true,
      editingPlacementId: 'tree-1',
      editingSelection: stampPlacementAllMemberSelection(
        buildStampPlacementIndex(map).byId.get('tree-1'),
      ),
      activeLayerId: 'objects',
    })
    const [outer, inner] = vi.mocked(drawMapSelectionOverlay).mock.calls
    expect(outer).toEqual([
      ctx,
      {
        kind: 'cells',
        visualSlots: [
          { layerId: 'floor', row: 0, col: 0 },
          { layerId: 'objects', row: 0, col: 0 },
        ],
        gridPoints: [{ row: 0, col: 0 }],
        hitScope: 'visible-unlocked-layers',
      },
      view,
      { tone: 'preview' },
    ])
    expect(inner).toEqual([
      ctx,
      {
        kind: 'cells',
        visualSlots: [{ layerId: 'objects', row: 0, col: 0 }],
        gridPoints: [{ row: 0, col: 0 }],
        hitScope: 'visible-unlocked-layers',
      },
      view,
    ])
    expect(drawMapSelectionOverlay).toHaveBeenCalledTimes(2)
  })

  test('组内显式清空时只留完整组合轮廓', () => {
    const ctx = context()
    const map = mapFixture()
    const view = { zoom: 1, panX: -20, panY: -20 }
    drawStampPlacementSelectionOverlay(ctx, {
      map,
      placementIds: ['tree-1'],
      view,
      hiddenLayerIds: new Set(),
      lockedLayerIds: new Set(),
      showCollision: true,
      editingPlacementId: 'tree-1',
      editingSelection: { kind: 'none' },
      activeLayerId: 'objects',
    })
    expect(vi.mocked(drawMapSelectionOverlay)).toHaveBeenCalledExactlyOnceWith(
      ctx,
      {
        kind: 'cells',
        visualSlots: [
          { layerId: 'floor', row: 0, col: 0 },
          { layerId: 'objects', row: 0, col: 0 },
        ],
        gridPoints: [{ row: 0, col: 0 }],
        hitScope: 'visible-unlocked-layers',
      },
      view,
      { tone: 'preview' },
    )
  })
})
