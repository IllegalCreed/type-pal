import { vi } from 'vitest'
import { readIndexedBackgroundFixture } from './indexed-background-fixture.js'

const nativeGetContext = HTMLCanvasElement.prototype.getContext

function nativeContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = nativeGetContext.call(canvas, '2d', { willReadFrequently: true })
  if (!context || !('getImageData' in context)) throw new Error('Expected a native 2D canvas')
  return context
}

/** Decode the backdrop into a drawable surface; the surrounding shell owns teardown. */
export function installBattleBackgroundCanvas(background: Uint8Array): void {
  const originalBitmap = globalThis.createImageBitmap
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
    kind,
  ) {
    return kind === '2d' ? nativeContext(this) : null
  })
  vi.stubGlobal('createImageBitmap', async (blob: Blob): Promise<ImageBitmap> => {
    if (blob.size !== background.byteLength) return originalBitmap(blob)
    const bytes = new Uint8Array(await blob.arrayBuffer())
    if (!bytes.every((value, index) => value === background[index])) return originalBitmap(blob)

    const { width, height, rgba } = await readIndexedBackgroundFixture(bytes)
    const bitmap = document.createElement('canvas')
    bitmap.width = width
    bitmap.height = height
    const context = nativeContext(bitmap)
    const data = context.createImageData(width, height)
    data.data.set(rgba)
    context.putImageData(data, 0, 0)
    return Object.assign(bitmap, {
      close() {
        bitmap.width = 0
        bitmap.height = 0
      },
    })
  })
}
