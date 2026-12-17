import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import { instrumentGameBattle } from './battle-game-instrumentation.mjs'
import { battleSourceFile } from './battle-source-file.mts'
import { observeGameBattleDialogue } from './game-battle-dialogue-probe.mts'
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
    const gameSource = battleSourceFile(id, 'game')
    if (gameSource === 'present/battle/draw-battle-effect.ts') {
      return {
        code: instrumentGameBattle(code, `/packages/game/src/${gameSource}`).code,
        map: null,
      }
    }
    if (battleSourceFile(id, 'reforge') === 'battle/battle-session.ts') {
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
    return observeGameBattleDialogue(code, id)
  },
}

export default {
  ...nativeInnProbes,
  cacheDir: fileURLToPath(new URL(`../../build/e2e/vite-inn-ambush-${engine}`, import.meta.url)),
  plugins: [...plugins, battleDraws],
}
