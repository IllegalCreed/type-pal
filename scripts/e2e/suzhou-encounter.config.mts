import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import base from './boss-entrances/vite.config.mts'
import { battleDraws } from './inn-ambush.config.mts'
import { innBattleObservers } from './inn-rescue.config.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'
import { storyTraceSource } from './story-trace-source.mjs'

// Magic sprites are observed in the sorted battle compositor. The cast
// windup uses the generic effect sheet, blitted separately after that pass.
export const castOverlay: Plugin = {
  name: 'story-cast-overlay',
  enforce: 'pre',
  apply: 'serve',
  transform(code, id) {
    if (storyTraceSource(id) !== 'packages/reforge/src/battle/battle-session.ts') return null
    const draw = '        ctx.drawImage(img, dx, dy)\n      }\n      ctx.restore()'
    assert.equal(code.split(draw).length, 2, 'native cast overlay draw changed')
    return {
      code: code.replace(
        draw,
        `        ctx.drawImage(img, dx, dy)
        if (o.sheet === 'effect')
          globalThis.__battleEvidence?.physicalOverlayDrawn(dx + Math.floor(f.width / 2), dy + f.height, o.frameIdx)
      }
      ctx.restore()`,
      ),
      map: null,
    }
  },
}

export default withPalacePresentation(
  {
    ...base,
    cacheDir: fileURLToPath(
      new URL(
        `../../build/e2e/vite-suzhou-encounter-${process.env.Q2_DEFEAT_ENGINE}`,
        import.meta.url,
      ),
    ),
    plugins: [
      ...innBattleObservers,
      islandEntranceTracePlugin(['s021', 's022']),
      battleDraws,
      castOverlay,
    ],
  },
  { auditAmbience: true, auditParty: true },
)
