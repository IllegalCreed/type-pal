import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import game from './battle-enemy-escape-game.config.mts'
import reforge from './battle-enemy-escape-reforge.config.mts'
import { enemyEscapeRoutePlugins } from './enemy-escape-route-probe.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { ISLAND_RETURN_SCENES } from './island-return-route.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'

const engine = process.env.ISLAND_RETURN_ENGINE
assert(engine === 'game' || engine === 'reforge')
const base = engine === 'game' ? game : reforge

export default withPalacePresentation(
  {
    ...base,
    cacheDir: fileURLToPath(
      new URL(`../../build/e2e/vite-island-return-${engine}`, import.meta.url),
    ),
    plugins: [
      ...enemyEscapeRoutePlugins(engine, base.plugins, 'e207'),
      islandEntranceTracePlugin(ISLAND_RETURN_SCENES),
    ],
  },
  { auditAmbience: true },
)
