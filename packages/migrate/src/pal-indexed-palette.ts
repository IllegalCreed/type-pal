import { readFileSync } from 'node:fs'
import type { Palette } from '@type-pal/shared'

export function readPalette(path: string): Palette {
  const value = JSON.parse(readFileSync(path, 'utf8')) as Partial<Palette>
  if (!Array.isArray(value.colors) || value.colors.length !== 256)
    throw new Error(`PAL 颜色表必须含 256 色: ${path}`)
  for (const [index, color] of value.colors.entries()) {
    if (
      !Array.isArray(color) ||
      color.length !== 3 ||
      color.some((channel) => !Number.isInteger(channel) || channel < 0 || channel > 255)
    )
      throw new Error(`PAL 颜色表 ${path} 第 ${index} 色非法`)
  }
  return value as Palette
}
