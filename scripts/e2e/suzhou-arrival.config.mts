import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import game from '../../packages/game/vite.config'
import reforge from '../../packages/reforge/vite.config'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'
import { SUZHOU_SCENES } from './suzhou-arrival-route.mjs'
import { travelMenuObservation } from './suzhou-travel-observation.mts'

const engine = process.env.SUZHOU_ARRIVAL_ENGINE
assert(engine === 'game' || engine === 'reforge', 'choose a Suzhou arrival engine')
const base = engine === 'game' ? game : reforge

export { travelMenuObservation }
export default withPalacePresentation({
  ...base,
  cacheDir: fileURLToPath(
    new URL(`../../build/e2e/vite-suzhou-arrival-${engine}`, import.meta.url),
  ),
  plugins: [...base.plugins, islandEntranceTracePlugin(SUZHOU_SCENES), travelMenuObservation],
})
