// @vitest-environment jsdom
import {
  buildBlankProjectMap,
  Canvas2DRenderer,
  paintProjectMapTiles,
  type RleFrame,
  type TilesetFrameRegistry,
} from '@type-pal/reforge'
import { expect, test } from 'vitest'
import { SEED_PALETTE } from '../core/seed-assets.js'
import { drawIsometricMapBase } from './isometric-map-render.js'

test('同镜头恢复缓存底图，平移和隐层重画实际像素', () => {
  const frame = (color: number): RleFrame => ({
    width: 32,
    height: 16,
    pixels: new Uint8Array(32 * 16).fill(color),
    opaque: new Uint8Array(32 * 16).fill(1),
  })
  const tilesets: TilesetFrameRegistry = new Map([
    [
      'ground',
      new Map([
        [0, frame(1)],
        [1, frame(7)],
      ]),
    ],
  ])
  const map = paintProjectMapTiles(buildBlankProjectMap(4, 2, 'ground'), [
    { row: 0, col: 1, layerId: 'floor', tileId: 0, tilesetId: 'ground', height: 0 },
    { row: 0, col: 2, layerId: 'floor', tileId: 1, tilesetId: 'ground', height: 0 },
  ])
  const canvas = document.createElement('canvas')
  canvas.width = 32
  canvas.height = 16
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Map render test needs a real Canvas2D backend')
  const pixel = () => [...context.getImageData(16, 8, 1, 1).data]
  const renderer = new Canvas2DRenderer(context, SEED_PALETTE, tilesets)
  const initial = {
    map,
    assets: { renderer, tilesets },
    view: { zoom: 1, panX: 16, panY: -8 },
    showGrid: false,
    showCollision: false,
  }
  const baseline = drawIsometricMapBase(context, initial)
  expect(pixel()).toEqual([104, 158, 74, 255])

  context.fillStyle = '#ff0000'
  context.fillRect(16, 8, 1, 1)
  expect(pixel()).toEqual([255, 0, 0, 255])
  expect(drawIsometricMapBase(context, initial, baseline)).toBe(baseline)
  expect(pixel()).toEqual([104, 158, 74, 255])

  const panned = { ...initial, view: { ...initial.view, panX: 48 } }
  const moved = drawIsometricMapBase(context, panned, baseline)
  expect(pixel()).toEqual([74, 108, 176, 255])
  drawIsometricMapBase(context, { ...panned, hiddenLayerIds: new Set(['floor']) }, moved)
  expect(pixel()).toEqual([0, 0, 0, 255])
})
