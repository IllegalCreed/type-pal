// @vitest-environment jsdom

import type { SceneDef } from '@type-pal/content'
import { buildBlankProjectMap } from '@type-pal/reforge'
import { afterEach, expect, test, vi } from 'vitest'
import { installJsdomStageSemantics } from '../__tests__/canvas-stage-test-ports.js'
import { drawGridBlocked, drawTriggerHighlight, isCollisionOverlayMarked } from './scene-stage.js'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function context2d(): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas')
  canvas.width = 400
  canvas.height = 300
  const context = canvas.getContext('2d')
  if (!context) throw new Error('2d context unavailable')
  return context
}

test('collision overlays mark explicit blocked cells and ignore unrecorded group cells', () => {
  const stamp = {
    ...buildBlankProjectMap(2, 1, 'starter'),
    collision: [
      [null, 0],
      [1, 7],
    ],
  }
  expect(isCollisionOverlayMarked(stamp, { row: 0, col: 0 })).toBe(false)
  expect(isCollisionOverlayMarked(stamp, { row: 0, col: 1 })).toBe(false)
  expect(isCollisionOverlayMarked(stamp, { row: 1, col: 0 })).toBe(true)
  expect(isCollisionOverlayMarked(stamp, { row: 1, col: 1 })).toBe(true)
})

test('the grid clips to the rectangular map instead of its culling margin', () => {
  const restoreDom = installJsdomStageSemantics()
  try {
    const context = context2d()
    const rect = vi.spyOn(context, 'rect')
    // jsdom exposes a native 2d context, but its stroke cannot consume a browser Path2D.
    const strokes = vi.spyOn(context, 'stroke').mockImplementation(() => undefined)
    drawGridBlocked(
      context,
      buildBlankProjectMap(3, 3, 'starter'),
      { col: 0, row: 0, cols: 3, rows: 3 },
      { zoom: 1, panX: -100, panY: -100 },
      { grid: true, blocked: false },
    )

    expect(rect.mock.calls).toEqual([[0, 0, 96, 48]])
    expect(strokes).toHaveBeenCalledOnce()
  } finally {
    restoreDom()
  }
})

test('canonical trigger activation paints the exact diamond ring and owner cell', () => {
  const context = context2d()
  const moveTo = vi.spyOn(context, 'moveTo')
  const fill = vi.spyOn(context, 'fill')
  const entity: SceneDef['entities'][number] = {
    id: 'arrival-zone',
    zone: true,
    pos: { col: 4, row: 7, height: 0 },
  }

  drawTriggerHighlight(context, entity, { x: 0, y: 0 }, 1, 0, {
    activation: { on: 'interact', range: 1 },
  })
  expect(moveTo.mock.calls.slice(0, 9)).toEqual([
    [-48, 64],
    [-64, 72],
    [-80, 80],
    [-32, 72],
    [-64, 88],
    [-16, 80],
    [-32, 88],
    [-48, 96],
    [-48, 80],
  ])
  expect(fill).toHaveBeenCalledTimes(9)

  moveTo.mockClear()
  fill.mockClear()
  drawTriggerHighlight(context, entity, { x: 0, y: 0 }, 1, 0, {
    activation: { on: 'touch', range: 0 },
  })
  expect(moveTo.mock.calls).toEqual([
    [-48, 80],
    [-53, 88],
    [-48, 83],
  ])
  expect(fill).toHaveBeenCalledOnce()
})
