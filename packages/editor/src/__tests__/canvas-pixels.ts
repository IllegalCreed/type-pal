import { expect } from 'vitest'

export type Rgb = readonly [number, number, number]
type Rgba = readonly [number, number, number, number]

interface Bounds {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

function contextOf(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas2D is required for pixel assertions')
  return context
}

/** Check actual write/read support before relying on transparency as an oracle. */
export function requireRealCanvas2d(): void {
  const canvas = document.createElement('canvas')
  canvas.width = 2
  canvas.height = 2
  const context = contextOf(canvas)
  context.fillStyle = 'rgb(12, 34, 56)'
  context.fillRect(0, 0, 1, 1)
  expect(pixelAt(canvas, 0, 0)).toEqual([12, 34, 56, 255])
}

function readImage(canvas: HTMLCanvasElement): ImageData {
  return contextOf(canvas).getImageData(0, 0, canvas.width, canvas.height)
}

// getImageData fills clipped pixels with transparent black. That could hide a size regression.
function checkPixel(canvas: HTMLCanvasElement, x: number, y: number): void {
  if (
    !Number.isInteger(x) ||
    !Number.isInteger(y) ||
    x < 0 ||
    x >= canvas.width ||
    y < 0 ||
    y >= canvas.height
  )
    throw new RangeError(`Invalid pixel (${x}, ${y}) on ${canvas.width}×${canvas.height} canvas`)
}

function firstPixel(data: Uint8ClampedArray): Rgba {
  const [r, g, b, a] = data
  if (r === undefined || g === undefined || b === undefined || a === undefined)
    throw new Error('A pixel requires four channels')
  return [r, g, b, a]
}

export function pixelAt(canvas: HTMLCanvasElement, x: number, y: number): Rgba {
  checkPixel(canvas, x, y)
  return firstPixel(contextOf(canvas).getImageData(x, y, 1, 1).data)
}

/** Partial alpha contributes to non-blank content but only fully opaque pixels define the box. */
export function opaqueBounds(canvas: HTMLCanvasElement): (Bounds & { count: number }) | undefined {
  const image = readImage(canvas)
  let minX = image.width
  let minY = image.height
  let maxX = -1
  let maxY = -1
  let count = 0
  for (let y = 0; y < image.height; y++)
    for (let x = 0; x < image.width; x++) {
      if (image.data[(y * image.width + x) * 4 + 3] !== 255) continue
      count++
      minX = Math.min(minX, x)
      maxX = Math.max(maxX, x)
      minY = Math.min(minY, y)
      maxY = Math.max(maxY, y)
    }
  return count ? { minX, maxX, minY, maxY, count } : undefined
}

export function isBlank(canvas: HTMLCanvasElement): boolean {
  const { data } = readImage(canvas)
  for (let at = 3; at < data.length; at += 4) if (data[at] !== 0) return false
  return true
}

export function colorCensus(canvas: HTMLCanvasElement) {
  const { data } = readImage(canvas)
  const opaque = new Set<string>()
  let translucent = 0
  let transparent = 0
  for (let at = 0; at < data.length; at += 4) {
    const alpha = data[at + 3]
    if (alpha === 255) opaque.add(data.subarray(at, at + 4).join(','))
    else if (alpha === 0) transparent++
    else translucent++
  }
  return { opaque, translucent, transparent }
}

/** Both corners are inclusive. */
export function uniformOpaque(canvas: HTMLCanvasElement, box: Bounds): Rgba | undefined {
  const { minX, minY, maxX, maxY } = box
  checkPixel(canvas, minX, minY)
  checkPixel(canvas, maxX, maxY)
  if (minX > maxX || minY > maxY) throw new RangeError('Inverted pixel bounds')
  const { data } = contextOf(canvas).getImageData(minX, minY, maxX - minX + 1, maxY - minY + 1)
  if (data[3] !== 255) return undefined
  for (let i = 4; i < data.length; i++) if (data[i] !== data[i % 4]) return undefined
  return firstPixel(data)
}
