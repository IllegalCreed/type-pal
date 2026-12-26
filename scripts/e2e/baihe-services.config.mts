import { fileURLToPath } from 'node:url'
import base from './boss-entrances/vite.config.mts'
import { innBattleObservers } from './inn-rescue.config.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'
import { sideStoryUiDraws } from './side-stories/choices.mjs'
import { castOverlay } from './suzhou-encounter.config.mts'
export default withPalacePresentation(
  {
    ...base,
    cacheDir: fileURLToPath(
      new URL(
        `../../build/e2e/vite-baihe-services-${process.env.Q2_DEFEAT_ENGINE}`,
        import.meta.url,
      ),
    ),
    plugins: [
      ...innBattleObservers,
      islandEntranceTracePlugin(['s049', 's050', 's052']),
      sideStoryUiDraws(),
      castOverlay,
    ],
  },
  { auditAmbience: true, auditParty: true },
)
