// @vitest-environment jsdom

import type { Palette, RleFrame } from '@type-pal/reforge'
import { bakeFrame, buildBlankProjectMap, paintProjectMapTiles } from '@type-pal/reforge'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/canvas-test-ports.js'
import { unmountHost } from '../__tests__/react-host-cleanup.js'
import { installReactActEnvironment } from '../__tests__/react-io-wait.js'
import { MapContentSelectionPreview } from './MapContentSelectionPreview.js'

vi.mock('@type-pal/reforge', async (importOriginal) => {
  const original = await importOriginal<typeof import('@type-pal/reforge')>()
  return { ...original, bakeFrame: vi.fn(original.bakeFrame) }
})

const palette: Palette = {
  colors: Array.from({ length: 256 }, (): [number, number, number] => [0, 0, 0]),
  cycles: [],
}
palette.colors[1] = [255, 0, 0]
palette.colors[2] = [0, 0, 255]

function frame(width: number, height: number, index: number): RleFrame {
  return {
    width,
    height,
    pixels: new Uint8Array(width * height).fill(index),
    opaque: new Uint8Array(width * height).fill(1),
  }
}

let host: HTMLDivElement
let root: Root
let restoreAct: () => void

beforeEach(() => {
  installBrowserHardwarePorts()
  restoreAct = installReactActEnvironment()
  vi.mocked(bakeFrame).mockClear()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  try {
    await unmountHost({ root, host })
  } finally {
    restoreAct()
    vi.unstubAllGlobals()
  }
})

describe('所选地图内容的 Inspector 预览', () => {
  test('重复源帧只烘焙一次，屏幕上各实例仍按地图顺序和位置绘制', async () => {
    const map = paintProjectMapTiles(buildBlankProjectMap(2, 2, 'tiles'), [
      { layerId: 'floor', row: 0, col: 0, tileId: 7, tilesetId: 'tiles', height: 0 },
      { layerId: 'floor', row: 0, col: 1, tileId: 7, tilesetId: 'tiles', height: 0 },
      { layerId: 'floor', row: 1, col: 0, tileId: 8, tilesetId: 'tiles', height: 0 },
    ])
    const redTile = frame(32, 16, 1)
    const blueTile = frame(48, 32, 2)

    await act(async () =>
      root.render(
        <MapContentSelectionPreview
          map={map}
          visualSlots={[
            { layerId: 'floor', row: 1, col: 0 },
            { layerId: 'floor', row: 0, col: 1 },
            { layerId: 'floor', row: 0, col: 0 },
          ]}
          tilesets={
            new Map([
              [
                'tiles',
                new Map([
                  [7, redTile],
                  [8, blueTile],
                ]),
              ],
            ])
          }
          palette={palette}
          title="当前选区"
          subtitle="实际地图值"
        />,
      ),
    )

    const canvas = host.querySelector<HTMLCanvasElement>('canvas[role="img"]')
    const context = canvas?.getContext('2d')
    if (!canvas || !context) throw new Error('Expected selectable map tile preview')
    expect(canvas.getAttribute('aria-label')).toBe('当前选区：3 个实际地图瓦片实例')
    expect([canvas.width, canvas.height]).toEqual([176, 128])
    const pixel = (x: number, y: number) => [...context.getImageData(x, y, 1, 1).data]
    expect(pixel(40, 32)).toEqual([255, 0, 0, 255])
    expect(pixel(104, 32)).toEqual([255, 0, 0, 255])
    expect(pixel(72, 48)).toEqual([0, 0, 255, 255])
    expect(pixel(0, 0)[3]).toBe(0)
    expect(vi.mocked(bakeFrame).mock.calls).toEqual([
      [redTile, palette],
      [blueTile, palette],
    ])
  })

  test('瓦片表缺所选实例时报告精确来源和 tileId', async () => {
    const map = paintProjectMapTiles(buildBlankProjectMap(1, 1, 'tiles'), [
      { layerId: 'floor', row: 0, col: 0, tileId: 99, tilesetId: 'tiles', height: 0 },
    ])

    await act(async () =>
      root.render(
        <MapContentSelectionPreview
          map={map}
          visualSlots={[{ layerId: 'floor', row: 0, col: 0 }]}
          tilesets={new Map([['tiles', new Map()]])}
          palette={palette}
          title="当前选区"
          subtitle="实际地图值"
        />,
      ),
    )

    expect(host.querySelector('canvas')).toBeNull()
    expect(host.textContent).toContain('所选瓦片帧不可用')
    expect(host.textContent).toContain('瓦片资源缺失：tiles #99')
  })
})
