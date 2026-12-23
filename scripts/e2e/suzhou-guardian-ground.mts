import type { Plugin } from 'vite'
import { battleSourceFile, observationAnchors } from './battle-source-file.mts'

const { replaceOnce, after } = observationAnchors('guardian persistent magic')

// The Game painter submits the last frame again behind the fighters on
// each paint. Reforge bakes it once, then reuses the working background.
// Use the same background argument as the Q2 instrumented battle painter.
// Run after battleDraws has instrumented draw-battle-effect.ts.
export const guardianGround: Plugin = {
  name: 'guardian-persistent-magic',
  apply: 'serve',
  enforce: 'pre',
  transform(source, id) {
    const game = battleSourceFile(id, 'game')
    if (game === 'present/battle/present-battle.ts') {
      const draw = "drawBattleMagicOverlay(fb, { kind: 'magic', ...blit }, assets.magicSprites)"
      return { code: replaceOnce(source, draw, `${draw.slice(0, -1)}, true)`), map: null }
    }
    if (game === 'present/battle/draw-battle-effect.ts') {
      const draw = 'if (__battleMagicChunk !== undefined && !__battleBackground)'
      const stamp = `if (__battleBackground) globalThis.__defeat?.event('guardian-ground', {
        x: baseX + (frame.width >> 1), y: baseY + frame.height,
        frame: frameIdx, source: __battleMagicChunk,
        count: globalThis.__tpgs.battleState.persistentBgBlits.length,
        size: [frame.width,frame.height],
      })`
      return { code: replaceOnce(source, draw, `${stamp}\n${draw}`), map: null }
    }
    if (battleSourceFile(id, 'reforge') !== 'battle/battle-session.ts') return null
    const code = after(
      source,
      'this.burnCount++',
      `globalThis.__defeat?.event('guardian-stamp', {
      x:m.x,y:m.y,frame:m.frameIdx,count:this.burnCount,size:[f.width,f.height]
    })`,
    )
    return {
      code: after(
        code,
        '} else renderBattleScene(ctx, scene, worldScale)',
        `if (this.burnCount > 0) globalThis.__defeat?.event('guardian-ground', {
          count:this.burnCount,working:bgSrc===this.bgWorking,tag:bgTag
        })`,
      ),
      map: null,
    }
  },
}
