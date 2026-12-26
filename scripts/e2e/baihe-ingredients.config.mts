import { fileURLToPath } from 'node:url'
import base from './boss-entrances/vite.config.mts'
import { innBattleObservers } from './inn-rescue.config.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'
import { castOverlay } from './suzhou-encounter.config.mts'
import { travelMenuObservation } from './suzhou-travel-observation.mts'
export default withPalacePresentation(
  {
    ...base,
    cacheDir: fileURLToPath(
      new URL(
        `../../build/e2e/vite-baihe-ingredients-${process.env.Q2_DEFEAT_ENGINE}`,
        import.meta.url,
      ),
    ),
    plugins: [
      ...innBattleObservers,
      islandEntranceTracePlugin(['s052', 's049', 's051', 's048']),
      travelMenuObservation,
      castOverlay,
    ],
  },
  { auditAmbience: true, auditParty: true },
)
