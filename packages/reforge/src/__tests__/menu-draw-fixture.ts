import { vi } from 'vitest'
import type { BoxTiles, MenuAssets } from '../menu/menu-box.js'
import type { Glyph, GlyphTable } from '../text/glyph.js'

// 阴影测试单独替换 document 观察离屏表面。图块和主画布始终使用同一 jsdom 宿主。
const owner = document

/** 记录主画布贴图指令。裁剪、透明度与状态栈交给真实的 2D 上下文。 */
export function drawHost() {
  const canvas = owner.createElement('canvas')
  canvas.width = 320
  canvas.height = 200
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('菜单测试需要 2D 画布')
  const drawImage = vi.fn()
  ctx.drawImage = drawImage
  return {
    ctx,
    drawImage,
    rect: vi.spyOn(ctx, 'rect'),
    save: vi.spyOn(ctx, 'save'),
    restore: vi.spyOn(ctx, 'restore'),
    clip: vi.spyOn(ctx, 'clip'),
    fillRect: vi.spyOn(ctx, 'fillRect'),
  }
}

export function image(id: string, width = 8, height = 8): ImageBitmap {
  const tile = owner.createElement('canvas')
  return Object.assign(tile, {
    id,
    width,
    height,
    close() {
      tile.width = 0
      tile.height = 0
    },
  })
}

/** 右侧中段宽 9，两只右角宽 13。用不同宽度检出把角块当作列宽的回归。 */
export function boxTiles(prefix = 'b'): BoxTiles {
  return {
    tiles: [
      image(`${prefix}-tl`, 8, 4),
      image(`${prefix}-top`, 16, 4),
      image(`${prefix}-tr`, 13, 4),
      image(`${prefix}-left`, 8, 18),
      image(`${prefix}-center`, 16, 18),
      image(`${prefix}-right`, 9, 18),
      image(`${prefix}-bl`, 8, 4),
      image(`${prefix}-bottom`, 16, 4),
      image(`${prefix}-br`, 13, 4),
    ],
  }
}

export function menuAssets(): MenuAssets {
  const tiles = boxTiles()
  const red = boxTiles('r')
  const scroll = boxTiles('s')
  const itembox = boxTiles('i')
  const digits = (id: string): ImageBitmap[] =>
    Array.from({ length: 10 }, (_, d) => image(`${id}-${d}`, 6, 8))
  return {
    box: tiles,
    itembox,
    statusBg: image('statusbg', 320, 200),
    equipSlot: image('slot'),
    scroll,
    nums: digits('n'),
    avatar: undefined,
    numsBlue: digits('nb'),
    numsCyan: digits('nc'),
    slash: image('slash', 3, 8),
    itemIcons: { 'icon-61': image('icon-61', 32, 32) },
    redBox: red,
    magicPlayerBox: image('pbox', 74, 30),
    cursorGrid: image('cursor-grid'),
    cursorUp: image('cursor-up'),
    cursorUpRed: image('cursor-up-red'),
    cursorDown: image('cursor-down'),
    settleArrow: image('settle-arrow'),
    battleIcons: [],
  }
}

/** 手写 GlyphTable：'A'=半宽8、'中'=全宽16，其余缺失。 */
export function glyphTable(): GlyphTable {
  const half: Glyph = {
    width: 8,
    height: 16,
    bitmap: new Uint8Array(16),
  }
  const full: Glyph = {
    width: 16,
    height: 16,
    bitmap: new Uint8Array(32),
  }
  return {
    size: 2,
    has: (cp) => cp === 0x41 || cp === 0x4e2d,
    get: (cp) => (cp === 0x41 ? half : cp === 0x4e2d ? full : undefined),
  }
}
