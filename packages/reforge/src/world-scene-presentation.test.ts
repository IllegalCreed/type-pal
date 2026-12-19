// @vitest-environment jsdom
import type { Palette } from '@type-pal/shared'
import { afterEach, expect, test, vi } from 'vitest'
import { buildBlankProjectMap } from './project-map.js'
import type { Renderer, SpriteDraw } from './render.js'
import { WorldScenePresentation } from './world-scene-presentation.js'

afterEach(() => vi.restoreAllMocks())

function contextFor(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d')
  if (!context) throw new Error('2D canvas is required')
  return context
}

function worldPainter() {
  const canvas = document.createElement('canvas')
  canvas.width = 1280
  canvas.height = 800
  const context = contextFor(canvas)
  const waveCanvas = document.createElement('canvas')
  const log: string[] = []
  const palette: Palette = { colors: [[0, 0, 0]], cycles: [] }
  const sprites: SpriteDraw[] = [
    {
      frame: { width: 1, height: 1, pixels: Uint8Array.of(0), opaque: Uint8Array.of(1) },
      worldX: 6,
      worldY: 7,
      anchorX: 0,
      anchorY: 1,
    },
  ]
  function renderer(ctx: CanvasRenderingContext2D, label: string): Renderer {
    return {
      context: ctx,
      clear: () => {
        log.push(`${label}:clear`)
        ctx.clearRect(0, 0, 1280, 800)
      },
      renderScene: (_map, _room, camera, draws, layers) => {
        log.push(
          `${label}:render:${camera.x},${camera.y}:${draws.length}:${layers?.skipBase ? 'skipBase' : layers?.skipCover ? 'skipCover' : 'all'}`,
        )
        if (!layers?.skipBase) {
          ctx.fillStyle = 'red'
          ctx.fillRect(4, 7, 1, 1)
        }
        for (const sprite of draws) {
          ctx.fillStyle = 'blue'
          ctx.fillRect(sprite.worldX, sprite.worldY, 1, 1)
        }
      },
      drawSprite: () => {
        throw new Error('unexpected standalone draw')
      },
    }
  }
  const instance = new WorldScenePresentation({
    canvas,
    context,
    worldScale: 4,
    createCanvas: () => waveCanvas,
    contextFor,
    createRenderer: (ctx) => renderer(ctx, 'wave'),
  })
  let waveRenderer: Renderer | undefined
  const scene = {
    map: buildBlankProjectMap(2, 2, 'tiles'),
    room: { col: 0, row: 0, cols: 2, rows: 2 },
    palette,
    tiles: new Map(),
    renderer: renderer(context, 'main'),
    rendererForWave(create: () => Renderer) {
      if (!waveRenderer) {
        log.push('wave:create')
        waveRenderer = create()
      }
      return waveRenderer
    },
  }
  const vars = { 'sys:screenWave': 4, 'sys:waveProgression': 0 }
  const draw = () =>
    instance.renderWorld({
      scene,
      camera: { x: 1, y: 2 },
      sprites,
      vars,
      advanceWaveFrame: true,
    })
  const pixel = (x: number, y: number) => [...context.getImageData(x, y, 1, 1).data]
  return { context, draw, log, pixel, scene, vars, waveCanvas }
}

test('波动只卷动离屏背景，再按原位覆盖精灵，不清除已合成的行', () => {
  const f = worldPainter()
  f.draw()
  expect(f.waveCanvas).toMatchObject({ width: 1280, height: 800 })
  expect(f.log).toEqual([
    'wave:create',
    'wave:clear',
    'wave:render:1,2:0:skipCover',
    'main:render:1,2:1:skipBase',
  ])
  // 第 7 行的偏移等于波幅，背景左移四个逻辑像素。精灵不参与逐行搬移。
  expect(f.pixel(0, 28)).toEqual([255, 0, 0, 255])
  expect(f.pixel(16, 28)).toEqual([0, 0, 0, 0])
  expect(f.pixel(24, 28)).toEqual([0, 0, 255, 255])
  expect(f.vars['sys:screenWave']).toBe(4)
})

test.each(['background', 'sprites'])('波动画面在 %s 绘制失败后恢复调用方画布', (pass) => {
  const f = worldPainter()
  const failure = new Error('draw failed')
  const fail = () => {
    throw failure
  }
  if (pass === 'background') vi.spyOn(f.context, 'drawImage').mockImplementationOnce(fail)
  else vi.spyOn(f.scene.renderer, 'renderScene').mockImplementationOnce(fail)
  f.context.translate(2, 3)
  f.context.imageSmoothingEnabled = true
  expect(f.draw).toThrow(failure)
  expect(f.context.getTransform()).toMatchObject({ a: 1, d: 1, e: 2, f: 3 })
  expect(f.context.imageSmoothingEnabled).toBe(true)
})
