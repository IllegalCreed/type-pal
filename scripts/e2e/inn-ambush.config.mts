import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import { instrumentGameBattle } from './battle-game-instrumentation.mjs'
import nativeInnProbes from './inn-rescue.config.mts'

const engine = process.env.Q2_DEFEAT_ENGINE
const plugins = nativeInnProbes.plugins.filter(
  (plugin: Plugin) => plugin.name !== 'inn-rescue-quick-victory',
)
assert.equal(nativeInnProbes.plugins.length - plugins.length, 1)

export const battleDraws: Plugin = {
  name: 'inn-ambush-battle-draws',
  apply: 'serve',
  enforce: 'pre',
  transform(code, id) {
    const effects = '/packages/game/src/present/battle/draw-battle-effect.ts'
    if (id.endsWith(effects)) return { code: instrumentGameBattle(code, effects).code, map: null }
    if (id.endsWith('/packages/reforge/src/battle/battle-session.ts')) {
      const anchor = '      players.push(draw)'
      assert.equal(code.split(anchor).length, 2, 'native player battle draw boundary changed')
      return {
        code: code.replace(
          anchor,
          `${anchor}
      globalThis.__battleEvidence?.labelFighter(draw, 'player', i, false, undefined, appearance.definition.id)`,
        ),
        map: null,
      }
    }
    if (!id.endsWith('/packages/game/src/present/battle/present-battle.ts')) return null
    const anchor = '    const settlement = state.settlement'
    assert.equal(code.split(anchor).length, 2, 'native battle dialogue draw boundary changed')
    return {
      code: code.replace(
        anchor,
        `    globalThis.__openingCauseDialogueDraw?.('game', gs, assets.dialogAssets)
${anchor}`,
      ),
      map: null,
    }
  },
}

export default {
  ...nativeInnProbes,
  cacheDir: fileURLToPath(new URL(`../../build/e2e/vite-inn-ambush-${engine}`, import.meta.url)),
  plugins: [...plugins, battleDraws],
}
