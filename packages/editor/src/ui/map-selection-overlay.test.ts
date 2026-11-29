// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { GridPointRef, MapSelection, VisualSlotRef } from '../core/map-selection.js'
import { drawMapSelectionOverlay, mapSelectionBoundarySegments } from './map-selection-overlay.js'

type CanvasPoint = [x: number, y: number]

class RecordedPath {
  readonly start: CanvasPoint[] = []
  readonly lines: CanvasPoint[] = []

  moveTo(x: number, y: number): void {
    this.start.push([x, y])
  }

  lineTo(x: number, y: number): void {
    this.lines.push([x, y])
  }

  closePath(): void {}
}

function cells(
  gridPoints: GridPointRef[],
  visualSlots: VisualSlotRef[] = [],
): Extract<MapSelection, { kind: 'cells' }> {
  return { kind: 'cells', visualSlots, gridPoints, hitScope: 'active-layer' }
}

function captureOverlay(width = 320, height = 200) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Selection overlay needs a 2D canvas')

  const paths: { kind: 'fill' | 'stroke'; path: RecordedPath; style: unknown; width: number }[] = []
  vi.spyOn(context, 'fill').mockImplementation((path) => {
    if (!(path instanceof RecordedPath)) throw new Error('Expected a path for the selected cells')
    paths.push({ kind: 'fill', path, style: context.fillStyle, width: context.lineWidth })
  })
  vi.spyOn(context, 'stroke').mockImplementation((path) => {
    if (!(path instanceof RecordedPath))
      throw new Error('Expected a path for the selection outline')
    paths.push({ kind: 'stroke', path, style: context.strokeStyle, width: context.lineWidth })
  })
  return { context, paths }
}

const untransformed = { zoom: 1, panX: 0, panY: 0 }

function edgeKeys(points: readonly GridPointRef[]): string[] {
  return mapSelectionBoundarySegments(points)
    .map(({ from, to }) => [`${from.x}:${from.y}`, `${to.x}:${to.y}`].sort().join('|'))
    .sort()
}

describe('错排格的选区轮廓', () => {
  test('原点的一个格子保留四条菱形边', () => {
    expect(edgeKeys([{ row: 0, col: 0 }])).toEqual([
      '-16:0|0:-8',
      '-16:0|0:8',
      '0:-8|16:0',
      '0:8|16:0',
    ])
  })

  test('相邻的奇偶行抵消共享边，留下两格的外轮廓', () => {
    expect(
      edgeKeys([
        { row: 0, col: 0 },
        { row: 1, col: 0 },
      ]),
    ).toEqual(['-16:0|0:-8', '-16:0|0:8', '0:-8|16:0', '0:8|16:16', '16:0|32:8', '16:16|32:8'])
  })

  test('不连续格各自保留外轮廓，重复坐标不会消掉第一格', () => {
    expect(
      edgeKeys([
        { row: 0, col: 0 },
        { row: 0, col: 0 },
        { row: 0, col: 1 },
      ]),
    ).toEqual([
      '-16:0|0:-8',
      '-16:0|0:8',
      '0:-8|16:0',
      '0:8|16:0',
      '16:0|32:-8',
      '16:0|32:8',
      '32:-8|48:0',
      '32:8|48:0',
    ])
  })

  test('保留选区内部的四条洞边，选上中心格后移除这些边', () => {
    const aroundHole = [
      { row: 4, col: 5 },
      { row: 4, col: 6 },
      { row: 6, col: 5 },
      { row: 6, col: 6 },
    ]
    const holeEdges = ['160:40|176:32', '160:40|176:48', '176:32|192:40', '176:48|192:40']
    const withoutCenter = edgeKeys(aroundHole)
    const withCenter = edgeKeys([...aroundHole, { row: 5, col: 5 }])
    expect(withoutCenter).toHaveLength(16)
    expect(withCenter).toEqual(withoutCenter.filter((edge) => !holeEdges.includes(edge)))
    expect(withCenter).toHaveLength(12)
  })
})

describe('画布上的地图内容选区', () => {
  beforeEach(() => vi.stubGlobal('Path2D', RecordedPath))
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  test('视口外的格子跳过填充，边界仍用完整选区', () => {
    const { context, paths } = captureOverlay(64, 32)
    drawMapSelectionOverlay(
      context,
      cells([
        { row: 0, col: 0 },
        { row: 0, col: 40 },
      ]),
      untransformed,
    )
    expect(paths[0]?.path.start).toEqual([[0, -8]])
    expect(paths[1]?.path.start).toEqual([
      [0, -8],
      [16, 0],
      [0, 8],
      [-16, 0],
      [1280, -8],
      [1296, 0],
      [1280, 8],
      [1264, 0],
    ])
  })

  test('平移和缩放同时应用到填充与描边', () => {
    const { context, paths } = captureOverlay()
    drawMapSelectionOverlay(context, cells([{ row: 2, col: 2 }]), { zoom: 2, panX: 32, panY: 8 })
    expect(paths[0]?.path).toMatchObject({
      start: [[64, 0]],
      lines: [
        [96, 16],
        [64, 32],
        [32, 16],
      ],
    })
    expect(paths[1]?.path).toMatchObject({
      start: [
        [64, 0],
        [96, 16],
        [64, 32],
        [32, 16],
      ],
      lines: [
        [96, 16],
        [64, 32],
        [32, 16],
        [64, 0],
      ],
    })
  })

  test.each([
    { tone: undefined, fill: 'rgba(59, 155, 255, 0.22)', inner: '#77c8ff' },
    { tone: 'preview', fill: 'rgba(87, 224, 166, 0.18)', inner: '#62e6ad' },
    { tone: 'conflict', fill: 'rgba(255, 72, 78, 0.23)', inner: '#ff6870' },
    { tone: 'locked', fill: 'rgba(255, 196, 95, 0.16)', inner: '#ffc45f' },
  ] as const)('选区样式 $tone 使用双层描边并归还原画布状态', ({ tone, fill, inner }) => {
    const { context, paths } = captureOverlay()
    const previousColor = context.strokeStyle
    drawMapSelectionOverlay(context, cells([{ row: 1, col: 1 }]), untransformed, { tone })

    expect(paths.map(({ kind, width }) => [kind, width])).toEqual([
      ['fill', 1],
      ['stroke', 3],
      ['stroke', 1.25],
    ])
    expect(paths[0]?.style).toBe(fill)
    expect(paths[2]?.style).toBe(inner)
    expect(context.strokeStyle).toBe(previousColor)
    expect(context.lineWidth).toBe(1)
  })

  test('空选区与放置组选区交给各自的调用方，不画格子', () => {
    const { context, paths } = captureOverlay()
    drawMapSelectionOverlay(context, { kind: 'none' }, untransformed)
    drawMapSelectionOverlay(
      context,
      { kind: 'stamp-placements', placementIds: ['house'] },
      untransformed,
    )
    expect(paths).toEqual([])
  })

  test('共用格点的视觉槽和碰撞只画一个菱形', () => {
    const { context, paths } = captureOverlay()
    drawMapSelectionOverlay(
      context,
      cells([{ row: 3, col: 3 }], [{ layerId: 'objects', row: 3, col: 3 }]),
      untransformed,
    )
    expect(paths[0]?.path.start).toEqual([[112, 16]])
    expect(paths[1]?.path.start).toHaveLength(4)
  })
})
