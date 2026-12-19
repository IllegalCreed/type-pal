import type { TextSpan } from '@type-pal/content'

/** 文本没有可用字模时仍保留一个全宽字符的间距。 */
export const FALLBACK_GLYPH_WIDTH = 16

export interface Glyph {
  width: number
  height: number
  bitmap: Uint8Array
}

export interface GlyphTable {
  /** 真实解析表提供；轻量测试/调用方实现可省略。 */
  readonly size?: number
  has(codepoint: number): boolean
  get(codepoint: number): Glyph | undefined
}

/** 从引擎自带的 Unifont 取字形。编码 0 和未分配码点不进入显示表。 */
export function parseBdfGlyphs(text: string, source = 'BDF'): GlyphTable {
  const lines = text.split(/\r?\n/)
  const map = new Map<number, Glyph>()
  for (let index = 0; index < lines.length; index++) {
    if (!lines[index]?.trim().startsWith('STARTCHAR')) continue
    let codepoint = -1
    let width = 16
    let height = 16
    while (index < lines.length) {
      const line = lines[index]?.trim() ?? ''
      if (line.startsWith('ENCODING')) codepoint = Number.parseInt(line.split(/\s+/)[1] ?? '', 10)
      else if (line.startsWith('BBX')) {
        const parts = line.split(/\s+/)
        width = Number.parseInt(parts[1] ?? '16', 10)
        height = Number.parseInt(parts[2] ?? '16', 10)
      } else if (line === 'BITMAP') {
        index++
        break
      }
      index++
    }
    const bytesPerRow = Math.ceil(width / 8)
    const bitmap = new Uint8Array(bytesPerRow * height)
    for (let row = 0; row < height && index < lines.length; row++, index++) {
      const hexRow = lines[index]?.trim() ?? ''
      if (hexRow === 'ENDCHAR') break
      for (let byte = 0; byte < bytesPerRow; byte++)
        bitmap[row * bytesPerRow + byte] =
          Number.parseInt(hexRow.slice(byte * 2, byte * 2 + 2), 16) || 0
    }
    while (index < lines.length && lines[index]?.trim() !== 'ENDCHAR') index++
    if (codepoint > 0) map.set(codepoint, { width, height, bitmap })
  }
  if (map.size === 0) throw new Error(`引擎 chrome 字形为空:${source}`)
  return {
    size: map.size,
    has: (cp) => map.has(cp),
    get: (cp) => map.get(cp),
  }
}

/** 逻辑像素宽度，供光标定位和离线排版核对。 */
export function measureSpans(spans: readonly TextSpan[], glyphs: GlyphTable): number {
  let w = 0
  for (const span of spans) {
    for (const ch of span.text) {
      w += glyphs.get(ch.codePointAt(0) ?? 0)?.width ?? FALLBACK_GLYPH_WIDTH
    }
  }
  return w
}
