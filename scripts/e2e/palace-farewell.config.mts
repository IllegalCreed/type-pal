import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import game from '../../packages/game/vite.config'
import reforge from '../../packages/reforge/vite.config'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { PALACE_FAREWELL_SCENES } from './palace-farewell-route.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'

const engine = process.env.PALACE_FAREWELL_ENGINE
assert(engine === 'game' || engine === 'reforge', 'choose a palace farewell engine')
const base = engine === 'game' ? game : reforge

export default withPalacePresentation(
  {
    ...base,
    cacheDir: fileURLToPath(
      new URL(`../../build/e2e/vite-palace-farewell-${engine}`, import.meta.url),
    ),
    plugins: [...base.plugins, islandEntranceTracePlugin(PALACE_FAREWELL_SCENES)],
  },
  { auditAmbience: true },
)
