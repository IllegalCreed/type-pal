import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import game from './battle-enemy-escape-game.config.mts'
import reforge from './battle-enemy-escape-reforge.config.mts'
import { enemyEscapeRoutePlugins } from './enemy-escape-route-probe.mts'
import { observeGameBattleDialogue } from './game-battle-dialogue-probe.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'

// Game draws battle dialogue outside the world overlay. The continuous
// chapter already observes it through battleDraws. Standalone crossings do not.
const battleDialogue: Plugin = {
  name: 'island-game-battle-dialogue',
  apply: 'serve',
  enforce: 'pre',
  transform: observeGameBattleDialogue,
}

export function islandCrossingConfig(
  engine: string | undefined,
  route: { name: string; scenes: string[]; enemy: string },
) {
  assert(engine === 'game' || engine === 'reforge')
  const base = engine === 'game' ? game : reforge
  return withPalacePresentation(
    {
      ...base,
      cacheDir: fileURLToPath(
        new URL(`../../build/e2e/vite-${route.name}-${engine}`, import.meta.url),
      ),
      plugins: [
        ...enemyEscapeRoutePlugins(engine, base.plugins, route.enemy),
        islandEntranceTracePlugin(route.scenes),
        ...(engine === 'game' ? [battleDialogue] : []),
      ],
    },
    { auditAmbience: true },
  )
}
