import type { Plugin } from 'vite'
import { battleSourceFile, observationAnchors } from './battle-source-file.mts'

const { after } = observationAnchors('stone elder combat shake')

// World gs.shakeTime misses the per-frame animation offset. Observe the
// completed output shift or translated render including the filled strip.
// Only the s067 fight with the elder in the center slot is in scope.
// The source also references team 34 at L41234, outside this encounter.
export const elderShake: Plugin = {
  name: 'guiyin-elder-shake',
  apply: 'serve',
  enforce: 'pre',
  transform(source, id) {
    if (battleSourceFile(id, 'game') === 'present/battle/present-battle.ts') {
      const code = after(
        source,
        'applyScreenShake(fb.indices, { shakeTime: fshake.time, shakeLevel: fshake.level })',
        `if (gs.wNumScene === 68 && state.enemies[1]?.objectId === 496) {
          const bytes = 320 * fshake.level
          globalThis.__defeat?.event('elder-shake', {
            time: fshake.time, level: fshake.level,
            top: fb.indices.subarray(0, bytes).every(index => index === 0),
            bottom: fb.indices.subarray(-bytes).every(index => index === 0)
          })
        }`,
      )
      return { code, map: null }
    }
    if (battleSourceFile(id, 'reforge') !== 'battle/battle-session.ts') return null
    const code = after(
      source,
      'else ctx.fillRect(0, ctx.canvas.height - band, ctx.canvas.width, band)',
      `if (this.state.enemies[1]?.def.id === 'enemy-496' &&
          globalThis.__tpObserve?.readRuntime()?.sceneId === 's067') {
        globalThis.__defeat?.event('elder-shake', { dy, worldScale, band })
      }`,
    )
    return { code, map: null }
  },
}
