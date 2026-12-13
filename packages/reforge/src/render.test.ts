// @vitest-environment jsdom
import type { Palette, RleFrame } from '@type-pal/shared'
import { expect, test, vi } from 'vitest'
import {
  buildBlankProjectMap,
  buildProjectMapLayer,
  insertProjectMapLayer,
  paintProjectMapTiles,
} from './project-map.js'
import { Canvas2DRenderer, type SpriteDraw } from './render.js'
import { WorldScenePresentation } from './world-scene-presentation.js'

function frame(width: number, height: number, index: number): RleFrame {
  return {
    width,
    height,
    pixels: new Uint8Array(width * height).fill(index),
    opaque: new Uint8Array(width * height).fill(1),
  }
}

test('脚下投影排序依赖层偏移，精灵的可见像素在原位置', () => {
  let map = buildBlankProjectMap(3, 3, 'tileset-test')
  map = insertProjectMapLayer(map, buildProjectMapLayer(map, 'cover', '高物'))
  map = paintProjectMapTiles(map, [
    { layerId: 'cover', col: 0, row: 3, tileId: 7, tilesetId: 'tileset-test', height: 2 },
  ])
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 48
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas is required')
  const pixel = (x: number, y: number) => [...ctx.getImageData(x, y, 1, 1).data]
  const palette: Palette = {
    colors: [
      [0, 0, 0],
      [255, 0, 0],
      [0, 0, 255],
    ],
    cycles: [],
  }
  const tiles = new Map([['tileset-test', new Map([[7, frame(32, 16, 2)]])]])
  const renderer = new Canvas2DRenderer(ctx, palette, tiles)
  const sprite: SpriteDraw = {
    frame: frame(10, 10, 1),
    worldX: 32,
    worldY: 32,
    anchorX: 5,
    anchorY: 10,
  }
  const view = { col: 0, row: 0, cols: 3, rows: 3 }
  const camera = { x: 0, y: 0 }

  renderer.renderScene(map, view, camera, [sprite])
  expect(pixel(29, 29)).toEqual([0, 0, 255, 255])
  expect(pixel(29, 32)).toEqual([255, 0, 0, 255])

  renderer.renderScene(map, view, camera, [
    { ...sprite, baseYBias: 6, coverILayer: 50, coverSortOffset: 57 },
  ])
  expect(pixel(29, 29)).toEqual([255, 0, 0, 255])

  renderer.renderScene(map, view, camera, [
    { ...sprite, baseYBias: 6, sortOffset: 10, coverILayer: 54, coverSortOffset: 58 },
  ])
  expect(pixel(29, 29)).toEqual([255, 0, 0, 255])
})

test('底图只跳过整块出屏的图像，错排长瓦片和底边最后一行都保留', () => {
  const tilesetId = 'tileset-test'
  const map = paintProjectMapTiles(buildBlankProjectMap(5, 4, tilesetId), [
    { layerId: 'floor', tilesetId, col: 0, row: 1, tileId: 1, height: 0 },
    { layerId: 'floor', tilesetId, col: 1, row: 4, tileId: 2, height: 0 },
    { layerId: 'floor', tilesetId, col: 2, row: 4, tileId: 2, height: 0 },
    { layerId: 'floor', tilesetId, col: 3, row: 3, tileId: 2, height: 0 },
    { layerId: 'floor', tilesetId, col: 4, row: 6, tileId: 2, height: 0 },
  ])
  const canvas = document.createElement('canvas')
  canvas.width = 96
  canvas.height = 32
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas is required')
  ctx.scale(2, 2)
  ctx.imageSmoothingEnabled = false
  const tiles = new Map([
    [
      tilesetId,
      new Map([
        [1, frame(49, 10, 1)],
        [2, frame(32, 16, 2)],
      ]),
    ],
  ])
  const renderer = new Canvas2DRenderer(
    ctx,
    {
      colors: [
        [0, 0, 0],
        [255, 0, 0],
        [0, 255, 0],
      ],
      cycles: [],
    },
    tiles,
  )
  const draw = vi.spyOn(ctx, 'drawImage')
  try {
    renderer.renderScene(map, { col: 0, row: 0, cols: 5, rows: 4 }, { x: 48, y: 9 }, [], {
      eventViewport: { width: 48, height: 16 },
    })
    const pixel = (x: number, y: number) => [...ctx.getImageData(x, y, 1, 1).data]
    expect(pixel(0, 0)).toEqual([255, 0, 0, 255])
    expect(pixel(2, 0)).toEqual([0, 0, 0, 0])
    expect(pixel(0, 31)).toEqual([0, 255, 0, 255])
    expect(draw).toHaveBeenCalledTimes(2)
    // A translated context brings the tile at x=48 back inside the canvas.
    ctx.translate(-1, 0)
    renderer.renderScene(map, { col: 0, row: 0, cols: 5, rows: 4 }, { x: 48, y: 9 }, [], {
      eventViewport: { width: 48, height: 16 },
    })
    expect(pixel(95, 16)).toEqual([0, 255, 0, 255])
  } finally {
    draw.mockRestore()
  }
})

test('event sprite admission clips the last two bottom pixels and keeps the adjacent valid draw', () => {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 400
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas is required')
  const pixel = (x: number, y: number) => [...ctx.getImageData(x * 2, y * 2, 1, 1).data]
  const palette: Palette = {
    colors: [
      [0, 0, 0],
      [255, 0, 0],
      [0, 255, 0],
    ],
    cycles: [],
  }
  const tiles = new Map()
  const renderer = new Canvas2DRenderer(ctx, palette, tiles)
  const painter = new WorldScenePresentation({
    canvas,
    context: ctx,
    worldScale: 2,
    createCanvas: () => document.createElement('canvas'),
    contextFor: (surface) => surface.getContext('2d') ?? ctx,
    createRenderer: (surface) => new Canvas2DRenderer(surface, palette, tiles),
  })
  const event = { id: 'door', sprite: 'door', pos: { col: 141, row: 50, height: 0 }, zBias: 2 }
  const door = frame(32, 64, 2)
  door.opaque.fill(0)
  door.opaque.set([1, 1], 14)
  const eventDraws = painter.sprites({
    entities: [event],
    visible: () => true,
    entitySprite: () => ({ id: 'door', label: 'Door', asset: 'door', layout: { kind: 'static' } }),
    loadedSprite: () => ({ frames: [frame(32, 64, 1), door], anchorX: 0, anchorY: 0 }),
    entityGait: () => undefined,
    entityExplicitAnimation: () => undefined,
    entityActionFrame: () => 1,
    entityLayer: () => undefined,
    party: [],
    partyVisual: () => undefined,
    player: { pos: event.pos, facing: 'down', walking: false, stepFrame: 0, layer: 0 },
    followers: [],
    extraFollowerSpriteIds: [],
    extraFollowerPosition: () => ({ pos: event.pos, facing: 'down' }),
    spriteById: () => undefined,
    now: () => 0,
  })
  const sprites: SpriteDraw[] = [
    ...eventDraws,
    {
      frame: frame(1, 1, 1),
      worldX: 1300,
      worldY: 1465,
      anchorX: 0,
      anchorY: 1,
      occlusionTrigger: true,
    },
  ]
  const scene = {
    map: buildBlankProjectMap(3, 3, 'test'),
    room: { col: 0, row: 0, cols: 3, rows: 3 },
    palette,
    tiles,
    renderer,
    rendererForWave: () => renderer,
  }
  const draw = (y: number) =>
    painter.renderWorld({
      scene,
      sprites,
      camera: { x: 1168, y },
      vars: {},
      advanceWaveFrame: false,
    })
  const black = [0, 0, 0, 255]
  draw(1272)
  expect([pixel(286, 199), pixel(287, 199)]).toEqual([black, black])
  expect(pixel(132, 199)).toEqual([255, 0, 0, 255])
  draw(1275)
  expect(pixel(286, 196)).toEqual(black)
  draw(1276)
  expect([pixel(286, 195), pixel(287, 195)]).toEqual([
    [0, 255, 0, 255],
    [0, 255, 0, 255],
  ])
  expect(painter.renderedEntityFrame('door')).toBe(1)
})
