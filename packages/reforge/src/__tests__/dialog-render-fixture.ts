import type { Locale } from '@type-pal/content'
import { onTestFinished } from 'vitest'
import { installShellHost } from './runtime-shell/dom-host.js'

export async function installDialogRenderer(locale: Locale = {}) {
  const host = await installShellHost()
  onTestFinished(() => host.close())
  const { DialogBox } = await import('../dialog/dialog-box.js')
  const { startDialogue } = await import('../dialogue.js')
  const context = document.querySelector('canvas')?.getContext('2d')
  if (!context) throw new Error('test canvas unavailable')
  // 固定 8px 实心字模使颜色、阴影与位置可从画布调用中独立辨认。
  const glyph = { width: 8, height: 8, bitmap: new Uint8Array(8).fill(255) }
  const glyphs = { has: () => true, get: () => glyph }
  return { ui: new DialogBox(context, glyphs, [], new Map(), locale), startDialogue, h: host }
}
