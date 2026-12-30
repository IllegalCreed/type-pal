import type { Plugin } from 'vite'
import { battleSourceFile, observationAnchors } from './battle-source-file.mts'

const { after, replaceOnce } = observationAnchors('Shushan summon draw')
const draw = 'ctx.drawImage(img, dx, dy)'

// Count all battle paints but emit only during a summon. A jump inside a single cast
// catches an entire missing overlay pass. Do not infer the image from the selected spell.
export const shushanSummon: Plugin = {
  name: 'shushan-summon-draw',
  enforce: 'pre',
  apply: 'serve',
  transform(source, id) {
    const prefix = 'let __shushanPaint = 0\n'
    if (source.includes(prefix)) throw new Error('duplicate summon probe')
    if (battleSourceFile(id, 'game') === 'present/battle/present-battle.ts') {
      const blit = 'blitFrame(fb, frame, summon.pos.x, summon.pos.y)'
      const code = replaceOnce(
        source,
        `      if (frame) ${blit}\n    }`,
        `      if (frame) {
        ${blit}
        __shushanDraw = [summon.spriteKey, god.frames.indexOf(frame),
          summon.pos.x, summon.pos.y, frame.width, frame.height]
      }
    }
    if (summon && globalThis.__battleEvidence?.mingPaint) globalThis.__defeat?.event('summon-paint', {
      paint: __shushanPaint, phase: summon.fadeDir ?? 'hold',
      step: summon.fadeStep ?? null, draw: __shushanDraw
    })`,
      )
      return {
        code:
          prefix +
          after(
            code,
            '    const liveRoles = getBattleLiveRoles(gs) ?? assets.playerRoles',
            `
    ++__shushanPaint
    globalThis.__battleEvidence?.mingPaint?.(__shushanPaint, liveRoles)
    let __shushanDraw = null`,
          ),
        map: null,
      }
    }
    if (battleSourceFile(id, 'reforge') !== 'battle/battle-session.ts') return null
    const record = `if (o.sheet === 'summon') {
          const found = [...this.assets.battleSprites.values()].find(s => s.sprite === sheet)
          __shushanDraw = [found?.definition.id, sheet.frames.indexOf(f),
            dx + Math.floor(f.width / 2), dy + f.height, f.width, f.height]
        }`
    let code = replaceOnce(
      source,
      '    const sv = this.summonVis',
      `    ++__shushanPaint
    globalThis.__battleEvidence?.mingPaint?.(__shushanPaint)
    let __shushanDraw = null
    const sv = this.summonVis`,
    )
    code = after(code, `            ${draw}\n            ctx.restore()`, record)
    code = after(code, `\n        ${draw}`, record)
    code = replaceOnce(
      code,
      '    // UI 层(320 逻辑坐标 ×scale)',
      `    if ((sv || __shushanDraw) && globalThis.__battleEvidence?.mingPaint) globalThis.__defeat?.event('summon-paint', {
      paint: __shushanPaint, phase: sv?.phase ?? null, alpha: summonShow,
      players: players.length, draw: __shushanDraw
    })
    // UI 层(320 逻辑坐标 ×scale)`,
    )
    return { code: prefix + code, map: null }
  },
}
