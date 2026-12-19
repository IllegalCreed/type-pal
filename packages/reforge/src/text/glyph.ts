import { ENGINE_CHROME } from '../engine-chrome/registry.js'

import { type Glyph, type GlyphTable, parseBdfGlyphs } from './glyph-table.js'

export { FALLBACK_GLYPH_WIDTH, type Glyph, type GlyphTable, parseBdfGlyphs } from './glyph-table.js'

/** 点阵逐行按最高位在前解码。亮点使用指定 RGB，未置位的像素保持透明。 */
export function decodeGlyph(glyph: Glyph, rgb: readonly [number, number, number]): Uint8Array {
  const out = new Uint8Array(glyph.width * glyph.height * 4)
  const bytesPerRow = Math.ceil(glyph.width / 8)
  for (let row = 0; row < glyph.height; row++) {
    for (let col = 0; col < glyph.width; col++) {
      const byteIdx = row * bytesPerRow + Math.floor(col / 8)
      const bit = ((glyph.bitmap[byteIdx] ?? 0) >> (7 - (col % 8))) & 1
      if (bit) {
        const o = (row * glyph.width + col) * 4
        out[o] = rgb[0]
        out[o + 1] = rgb[1]
        out[o + 2] = rgb[2]
        out[o + 3] = 255
      }
    }
  }
  return out
}

export async function loadGlyphs(url = ENGINE_CHROME.fontBdf): Promise<GlyphTable> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`引擎 chrome 字形加载失败(${res.status}):${url}`)
  return parseBdfGlyphs(await res.text(), url)
}

const cache = new WeakMap<Glyph, Map<string, HTMLCanvasElement>>()

/** 缓存归字形对象。同一字符在不同字形表中可以有不同点阵。 */
export function bakeGlyph(glyph: Glyph, rgb: readonly [number, number, number]): HTMLCanvasElement {
  const key = rgb.join(',')
  const colors = cache.get(glyph)
  const hit = colors?.get(key)
  if (hit) return hit
  const cvs = document.createElement('canvas')
  cvs.width = glyph.width
  cvs.height = glyph.height
  const ctx = cvs.getContext('2d')
  if (!ctx) throw new Error('reforge: glyph 2d context 不可用')
  const img = ctx.createImageData(glyph.width, glyph.height)
  img.data.set(decodeGlyph(glyph, rgb))
  ctx.putImageData(img, 0, 0)
  if (colors) colors.set(key, cvs)
  else cache.set(glyph, new Map([[key, cvs]]))
  return cvs
}
