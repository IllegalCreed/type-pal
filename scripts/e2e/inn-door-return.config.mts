import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import game from './battle-enemy-escape-game.config.mts'
import reforge from './battle-enemy-escape-reforge.config.mts'
import { enemyEscapeRoutePlugins } from './enemy-escape-route-probe.mts'
import { INN_DOOR_RETURN_SCENES } from './inn-door-return-route.mjs'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'

const engine = process.env.INN_DOOR_RETURN_ENGINE
assert(engine === 'game' || engine === 'reforge')
const base = engine === 'game' ? game : reforge

export default withPalacePresentation(
  {
    ...base,
    cacheDir: fileURLToPath(
      new URL(`../../build/e2e/vite-inn-door-return-${engine}`, import.meta.url),
    ),
    plugins: [
      ...enemyEscapeRoutePlugins(engine, base.plugins, 'e206'),
      islandEntranceTracePlugin(INN_DOOR_RETURN_SCENES),
    ],
  },
  { auditAmbience: true },
)
