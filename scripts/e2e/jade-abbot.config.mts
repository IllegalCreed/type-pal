import { fileURLToPath } from 'node:url'
import base from './boss-entrances/vite.config.mts'
import { battleDraws } from './inn-ambush.config.mts'
import { innBattleObservers, innVictory } from './inn-rescue.config.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'

import { castOverlay } from './suzhou-encounter.config.mts'
import { guardianGround } from './suzhou-guardian-ground.mts'
import { gamblingDeathFade } from './suzhou-jinyuan.config.mts'
export default withPalacePresentation(
  {
    ...base,
    cacheDir: fileURLToPath(
      new URL(`../../build/e2e/vite-jade-abbot-${process.env.Q2_DEFEAT_ENGINE}`, import.meta.url),
    ),
    plugins: [
      ...innBattleObservers,
      innVictory,
      gamblingDeathFade,
      islandEntranceTracePlugin(['s058', 's057']),
      battleDraws,
      guardianGround,
      castOverlay,
    ],
  },
  { auditAmbience: true, auditParty: true },
)
