// @vitest-environment jsdom

import { act, createElement, useEffect, useRef } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { installJsdomStageSemantics, wheelOn } from '../__tests__/canvas-stage-test-ports.js'
import { installReactActEnvironment } from '../__tests__/react-io-wait.js'
import { fitStageView, mapBoxOf, type StageView, useViewZoomPan } from './scene-stage.js'

let host: HTMLDivElement
let root: Root
let restoreDom: () => void
let restoreActEnvironment: () => void

beforeEach(() => {
  restoreActEnvironment = installReactActEnvironment()
  restoreDom = installJsdomStageSemantics()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  restoreDom()
  vi.unstubAllGlobals()
  restoreActEnvironment()
})

function ZoomHarness(props: {
  initial: StageView
  centerAnchor?: boolean
  onView: (view: StageView) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { view } = useViewZoomPan({
    canvasRef,
    initial: props.initial,
    ...(props.centerAnchor !== undefined ? { centerAnchor: props.centerAnchor } : {}),
  })
  const { onView } = props
  useEffect(() => {
    onView(view)
  }, [onView, view])
  return createElement('canvas', { ref: canvasRef, width: 100, height: 100 })
}

async function mountZoom(
  initial: StageView,
  centerAnchor?: boolean,
): Promise<{ views: StageView[]; canvas: HTMLCanvasElement }> {
  const views: StageView[] = []
  await act(async () => {
    root.render(
      createElement(ZoomHarness, {
        // 同 root 复渲染时以 key 强制重挂载（initial 只在挂载时进入 useState）。
        key: `${initial.zoom}:${initial.panX}:${initial.panY}:${centerAnchor === true}`,
        initial,
        ...(centerAnchor !== undefined ? { centerAnchor } : {}),
        onView: (view) => views.push({ ...view }),
      }),
    )
  })
  const canvas = host.querySelector('canvas')!
  expect(canvas).not.toBeNull()
  return { views, canvas }
}

describe('scene stage viewport', () => {
  test('fits the contents with a centered margin', () => {
    const view = fitStageView({ minX: 10, minY: 20, maxX: 110, maxY: 70 }, { w: 400, h: 300 })
    expect(view.zoom).toBeCloseTo(3.68)
    expect(view.panX).toBeCloseTo(5.652173913)
    expect(view.panY).toBeCloseTo(4.239130435)
  })

  test('fitStageView 把极端纵横比夹进 [0.04,16]；mapBoxOf 支持房间偏移', () => {
    const huge = fitStageView({ minX: 0, minY: 0, maxX: 1, maxY: 1 }, { w: 10000, h: 10000 })
    expect(huge.zoom).toBe(16)
    const tiny = fitStageView(
      { minX: 0, minY: 0, maxX: 1_000_000, maxY: 1_000_000 },
      { w: 800, h: 600 },
    )
    expect(tiny.zoom).toBe(0.04)

    const whole = mapBoxOf({ width: 20, height: 10 }, undefined)
    expect(whole).toEqual({ minX: -32, minY: -40, maxX: 672, maxY: 176 })
    const room = mapBoxOf({ width: 20, height: 10 }, { col: 2, row: 1, cols: 3, rows: 2 })
    expect(room).toEqual({
      minX: 32,
      minY: -24,
      maxX: 192,
      maxY: 64,
    })
  })
  test('滚轮光标锚缩放：精数、往返对称与下限夹回', async () => {
    const mounted = await mountZoom({ zoom: 2, panX: 10, panY: 20 })
    // 放大：nz=2.24；锚点 (25,40) 的世界坐标 (22.5,40) 不动。
    await act(async () => {
      wheelOn(mounted.canvas, { deltaY: -100, clientX: 25, clientY: 40 })
    })
    let view = mounted.views.at(-1)!
    expect(view.zoom).toBeCloseTo(2.24, 10)
    expect(view.panX).toBeCloseTo(11.3393, 3)
    expect(view.panY).toBeCloseTo(22.1429, 3)
    // 缩小回到原视图（同一光标锚的往返对称）。
    await act(async () => {
      wheelOn(mounted.canvas, { deltaY: 100, clientX: 25, clientY: 40 })
    })
    view = mounted.views.at(-1)!
    expect(view.zoom).toBeCloseTo(2, 10)
    expect(view.panX).toBeCloseTo(10, 10)
    expect(view.panY).toBeCloseTo(20, 10)

    // 下限夹回：0.05 → 0.0446（未夹）→ 0.0398 夹到 0.04；继续缩小稳定在夹回后的不动点。
    const floored = await mountZoom({ zoom: 0.05, panX: 0, panY: 0 })
    await act(async () => {
      wheelOn(floored.canvas, { deltaY: 100, clientX: 25, clientY: 40 })
    })
    expect(floored.views.at(-1)!.zoom).toBeCloseTo(0.0446, 3)
    await act(async () => {
      wheelOn(floored.canvas, { deltaY: 100, clientX: 25, clientY: 40 })
    })
    let floorView = floored.views.at(-1)!
    expect(floorView.zoom).toBe(0.04)
    expect(floorView.panX).toBeCloseTo(-125, 10)
    expect(floorView.panY).toBeCloseTo(-200, 10)
    await act(async () => {
      wheelOn(floored.canvas, { deltaY: 100, clientX: 25, clientY: 40 })
    })
    floorView = floored.views.at(-1)!
    expect(floorView.zoom).toBe(0.04)
    expect(floorView.panX).toBeCloseTo(-125, 10)
    expect(floorView.panY).toBeCloseTo(-200, 10)
  })

  test('centerAnchor 预览模式：滚轮只改缩放，pan 偏移不动', async () => {
    const mounted = await mountZoom({ zoom: 2, panX: 7, panY: 9 }, true)
    await act(async () => {
      wheelOn(mounted.canvas, { deltaY: -100, clientX: 25, clientY: 40 })
    })
    let view = mounted.views.at(-1)!
    expect(view.zoom).toBeCloseTo(2.24, 10)
    expect(view.panX).toBe(7)
    expect(view.panY).toBe(9)
    await act(async () => {
      wheelOn(mounted.canvas, { deltaY: 100, clientX: 25, clientY: 40 })
    })
    view = mounted.views.at(-1)!
    expect(view.zoom).toBeCloseTo(2, 10)
    expect(view.panX).toBe(7)
    expect(view.panY).toBe(9)
  })
})
