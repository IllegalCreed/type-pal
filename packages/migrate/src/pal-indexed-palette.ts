import { readFileSync } from 'node:fs'
import type { Palette } from '@type-pal/shared'
import { isAssetMetadata } from './pal-asset-source.js'

function isRgb(color: unknown): color is Palette['colors'][number] {
  return (
    Array.isArray(color) &&
    color.length === 3 &&
    color.every((channel) => Number.isInteger(channel) && channel >= 0 && channel <= 255)
  )
}

// Baking consumes the fixed RGB table only. No palette cycling state is required.
export function readPaletteColors(path: string): Palette['colors'] {
  const table: unknown = JSON.parse(readFileSync(path, 'utf8'))
  if (!isAssetMetadata(table) || !Array.isArray(table.colors) || table.colors.length !== 256)
    throw new Error(`PAL 颜色表必须含 256 色: ${path}`)
  return table.colors.map((color: unknown, index) => {
    if (!isRgb(color)) throw new Error(`PAL 颜色表 ${path} 第 ${index} 色非法`)
    return color
  })
}
