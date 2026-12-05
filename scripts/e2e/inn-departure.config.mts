import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import game from '../../packages/game/vite.config'
import reforge from '../../packages/reforge/vite.config'
import { INN_DEPARTURE_SCENES } from './inn-departure-route.mjs'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'

const engine = process.env.INN_DEPARTURE_ENGINE
assert(engine === 'game' || engine === 'reforge', 'choose an inn departure engine')
const base = engine === 'game' ? game : reforge

export default withPalacePresentation(
  {
    ...base,
    cacheDir: fileURLToPath(
      new URL(`../../build/e2e/vite-inn-departure-${engine}`, import.meta.url),
    ),
    plugins: [...base.plugins, islandEntranceTracePlugin(INN_DEPARTURE_SCENES)],
  },
  { auditAmbience: true },
)
