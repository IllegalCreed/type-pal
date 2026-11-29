// @vitest-environment jsdom
import { type StampTemplate, validateStampTemplates } from '@type-pal/content'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import { colorCensus, isBlank, opaqueBounds } from '../__tests__/cursor-asset-r1/canvas-pixels.js'
import { waitForReact } from '../__tests__/react-io-wait.js'
import { deferred } from '../__tests__/test-promises.js'
import { createEditorAssetReader, type EditorAssetReader } from '../core/editor-asset-reader.js'
import { loadLegalUiProject } from './__tests__/authoring-project-fixture.js'
import { StampMiniPreview } from './StampPreviewCanvas.js'

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  installBrowserHardwarePorts()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function ground(width = 1, height = 1): StampTemplate {
  const matrix = (kind: number | null) =>
    Array.from({ length: height * 2 }, () => Array<number | null>(width).fill(kind))
  return validateStampTemplates([
    {
      id: 'terrain-section',
      name: '地形组合',
      origin: 'authored',
      anchor: { row: 0, col: 0 },
      width,
      height,
      tilesetRefs: ['starter'],
      layers: [{ id: 'floor', name: '地板', tiles: matrix(0), sources: matrix(0) }],
      collision: matrix(null),
    },
  ])[0]!
}

async function miniature(template: StampTemplate) {
  const project = await loadLegalUiProject('stamp-miniature')
  const reader = createEditorAssetReader(project.source, project.state)
  const render = async (assetReader: EditorAssetReader = reader, key = 'miniature') => {
    await act(async () =>
      root.render(
        <StampMiniPreview
          key={key}
          template={template}
          tilesets={project.state.tilesets ?? []}
          assetCatalog={project.state.assetCatalog}
          assetReader={assetReader}
          assetBase={project.assetBase}
        />,
      ),
    )
  }
  return { reader, render }
}

function canvas(): HTMLCanvasElement {
  const element = host.querySelector('canvas')
  if (!element) throw new Error('缺少组合缩略图画布')
  return element
}

async function waitForGrass(): Promise<void> {
  // The anchor is blue. Opaque green can only come from the decoded frame.
  await waitForReact(() => expect(colorCensus(canvas()).opaque).toContain('104,158,74,255'))
}

describe('图章缩略图的真实像素与资源所有权', () => {
  test('合法密集模板的 131,072 个视觉格可缩放绘制', async () => {
    const preview = await miniature(ground(256, 256))
    await preview.render()
    await waitForReact(() => expect(opaqueBounds(canvas())?.count).toBeGreaterThan(50))
    expect([canvas().width, canvas().height]).toEqual([34, 34])
  })

  test('切到失败的实际资源读者后不显示旧缩略图', async () => {
    const preview = await miniature(ground())
    await preview.render()
    await waitForGrass()
    const failed = deferred<ArrayBuffer>()
    const read = vi.fn(() => failed.promise)
    await preview.render({ ...preview.reader, readBytes: read })
    expect(read).toHaveBeenCalledWith('tileset.generated.starter', 'tileset')
    await act(async () => failed.reject(new Error('读取瓦片集失败')))
    expect(isBlank(canvas())).toBe(true)
  })

  test('同资源再次挂载时重新尝试一次失败的读取', async () => {
    const preview = await miniature(ground())
    const failed = deferred<ArrayBuffer>()
    const read = vi
      .fn<EditorAssetReader['readBytes']>(preview.reader.readBytes)
      .mockImplementationOnce(() => failed.promise)
    const reader = { ...preview.reader, readBytes: read }
    await preview.render(reader)
    expect(read).toHaveBeenCalledOnce()
    await act(async () => failed.reject(new Error('第一次资源读取失败')))
    await preview.render(reader, 'next-mount')
    expect(read).toHaveBeenCalledTimes(2)
    await waitForGrass()
  })
})
