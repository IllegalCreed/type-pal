// @vitest-environment jsdom

import { validateStampTemplates } from '@type-pal/content'
import {
  bakeFrame,
  buildBlankProjectMap,
  buildProjectMapLayer,
  insertProjectMapLayer,
  type Palette,
  paintProjectMapTiles,
  type RleFrame,
} from '@type-pal/reforge'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { planStampPlacement } from '../core/stamp-placement.js'
import { drawStampPlacementOverlay } from './stamp-placement-overlay.js'

vi.mock('@type-pal/reforge', async (importOriginal) => {
  const source = await importOriginal<typeof import('@type-pal/reforge')>()
  return { ...source, bakeFrame: vi.fn(source.bakeFrame) }
})

function tile(width: number, index: number, transparentLeft = 0): RleFrame {
  return {
    width,
    height: 16,
    pixels: new Uint8Array(width * 16).fill(index),
    opaque: Uint8Array.from({ length: width * 16 }, (_, pixel) =>
      pixel % width < transparentLeft ? 0 : 1,
    ),
  }
}

function palette(): Palette {
  return {
    colors: Array.from({ length: 256 }, (_, index): [number, number, number] =>
      index === 1 ? [255, 0, 0] : index === 2 ? [0, 0, 255] : [0, 0, 0],
    ),
    cycles: [],
  }
}

function context(): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas')
  canvas.width = 240
  canvas.height = 160
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Missing canvas for placement preview')
  return ctx
}

function pixel(ctx: CanvasRenderingContext2D, x: number, y: number): number[] {
  return [...ctx.getImageData(x, y, 1, 1).data]
}

function validPlan() {
  const [template] = validateStampTemplates([
    {
      id: 'tree',
      name: '树',
      origin: 'authored',
      anchor: { row: 0, col: 0 },
      width: 1,
      height: 1,
      tilesetRefs: ['tiles'],
      layers: [
        { id: 'top', name: '树冠', tiles: [[2], [null]], heights: [[5], [0]] },
        { id: 'ground', name: '地面', tiles: [[1], [null]] },
      ],
      collision: [[null], [null]],
    },
  ])
  if (!template) throw new Error('Missing placement seed')
  const map = buildBlankProjectMap(3, 2, 'tiles')
  return planStampPlacement({
    map: insertProjectMapLayer(map, buildProjectMapLayer(map, 'objects', '物件')),
    mapId: 'map-a',
    mapRevision: 3,
    template,
    anchor: { row: 2, col: 1 },
    placementBaseHeight: 2,
    mappings: [
      { layerSlotId: 'top', targetLayerId: 'objects' },
      { layerSlotId: 'ground', targetLayerId: 'floor' },
    ],
    permission: { hiddenLayerIds: [], lockedLayerIds: [] },
    availableTileIdsByTileset: new Map([['tiles', new Set([1, 2])]]),
    conflictPolicy: 'reject',
  })
}

beforeEach(() => {
  vi.mocked(bakeFrame).mockClear()
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('组合放置预览', () => {
  test('按目标层绘制真实规划帧，透明区露出底层，随后复用同色盘的帧', () => {
    const plan = validPlan()
    expect(plan.canApply).toBe(true)
    const low = tile(32, 1)
    const high = tile(48, 2, 8)
    const options = {
      plan,
      tilesets: new Map([
        [
          'tiles',
          new Map([
            [1, low],
            [2, high],
          ]),
        ],
      ]),
      palette: palette(),
      view: { zoom: 2, panX: -16, panY: -16 },
      alpha: 1,
    }
    const readyPlan = structuredClone(plan)
    const first = context()
    drawStampPlacementOverlay(first, options)

    expect(pixel(first, 68, 52)).toEqual([255, 0, 0, 255])
    expect(pixel(first, 90, 51)).toEqual([0, 0, 255, 255])
    expect(pixel(first, 150, 52)).toEqual([0, 0, 255, 255])
    expect(pixel(first, 160, 52)[3]).toBe(0)
    expect(vi.mocked(bakeFrame).mock.calls.map(([frame]) => frame)).toEqual([low, high])

    const second = context()
    drawStampPlacementOverlay(second, options)
    expect(pixel(second, 68, 52)).toEqual([255, 0, 0, 255])
    expect(pixel(second, 90, 51)).toEqual([0, 0, 255, 255])
    expect(bakeFrame).toHaveBeenCalledTimes(2)
    expect(plan).toEqual(readyPlan)
  })

  test('标记竞争占用、越界和碰撞，问题锚点使用错误颜色', () => {
    const [template] = validateStampTemplates([
      {
        id: 'gate',
        name: '围栏',
        origin: 'authored',
        anchor: { row: 0, col: 0 },
        width: 3,
        height: 1,
        tilesetRefs: ['tiles'],
        layers: [
          {
            id: 'ground',
            name: '地面',
            tiles: [
              [1, null, 1],
              [null, null, null],
            ],
          },
        ],
        collision: [
          [null, 0, null],
          [2, null, null],
        ],
      },
    ])
    if (!template) throw new Error('Missing issue seed')
    const map = paintProjectMapTiles(buildBlankProjectMap(3, 2, 'tiles'), [
      { layerId: 'floor', row: 0, col: 1, tileId: 2, tilesetId: 'tiles', height: 0 },
    ])
    const plan = planStampPlacement({
      map,
      mapId: 'map-a',
      mapRevision: 3,
      template,
      anchor: { row: 0, col: 1 },
      placementBaseHeight: 0,
      mappings: [{ layerSlotId: 'ground', targetLayerId: 'floor' }],
      permission: { hiddenLayerIds: [], lockedLayerIds: [] },
      availableTileIdsByTileset: new Map([['tiles', new Set([1, 2])]]),
      conflictPolicy: 'reject',
    })
    expect(plan.conflicts).toHaveLength(1)
    expect(plan.issues.map(({ code }) => code)).toContain('out-of-bounds')
    const ctx = context()
    const nativeFill = ctx.fill.bind(ctx)
    const fills: unknown[] = []
    vi.spyOn(ctx, 'fill').mockImplementation(() => {
      fills.push(ctx.fillStyle)
      nativeFill()
    })

    const originalStyle = ctx.fillStyle
    drawStampPlacementOverlay(ctx, {
      plan,
      tilesets: new Map([['tiles', new Map([[1, tile(32, 1)]])]]),
      palette: palette(),
      view: { zoom: 1, panX: -24, panY: -24 },
    })
    expect(fills).toEqual([
      'rgba(67, 151, 255, 0.16)',
      'rgba(255, 137, 79, 0.24)',
      'rgba(255, 76, 83, 0.24)',
      'rgba(255, 54, 74, 0.18)',
      '#ff5364',
    ])
    expect(pixel(ctx, 56, 24)).toEqual([255, 83, 100, 255])
    expect(ctx.fillStyle).toBe(originalStyle)
  })

  test('烘焙抛错时继续抛出原错误，同时归还画布绘制状态', () => {
    const plan = validPlan()
    expect(plan.canApply).toBe(true)
    const ctx = context()
    const missingContext = new Error('reforge: 2d context 不可用')
    vi.mocked(bakeFrame).mockImplementationOnce(() => {
      throw missingContext
    })
    ctx.globalAlpha = 0.4
    ctx.imageSmoothingEnabled = true
    const previousAlpha = ctx.globalAlpha

    expect(() =>
      drawStampPlacementOverlay(ctx, {
        plan,
        tilesets: new Map([['tiles', new Map([[1, tile(32, 1)]])]]),
        palette: palette(),
        view: { zoom: 1, panX: 0, panY: 0 },
      }),
    ).toThrow(missingContext)
    expect(ctx.globalAlpha).toBe(previousAlpha)
    expect(ctx.imageSmoothingEnabled).toBe(true)
  })
})
