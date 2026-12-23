import { fileURLToPath } from 'node:url'
import base from './boss-entrances/vite.config.mts'
import { battleDraws } from './inn-ambush.config.mts'
import { innBattleObservers } from './inn-rescue.config.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'
import { castOverlay } from './suzhou-encounter.config.mts'

import { guardianGround } from './suzhou-guardian-ground.mts'

export default withPalacePresentation(
  {
    ...base,
    cacheDir: fileURLToPath(
      new URL(
        `../../build/e2e/vite-suzhou-guardian-${process.env.Q2_DEFEAT_ENGINE}`,
        import.meta.url,
      ),
    ),
    plugins: [
      ...innBattleObservers,
      islandEntranceTracePlugin(['s041']),
      battleDraws,
      guardianGround,
      castOverlay,
    ],
  },
  { auditAmbience: true, auditParty: true },
)
