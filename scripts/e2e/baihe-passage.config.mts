import { fileURLToPath } from 'node:url'
import { ambientPlayback } from './ambient-playback.mts'
import base from './boss-entrances/vite.config.mts'
import { battleDraws } from './inn-ambush.config.mts'
import { innBattleObservers, innVictory } from './inn-rescue.config.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'

import { hostileContact } from './suzhou-cave.config.mts'
import { gamblingDeathFade } from './suzhou-jinyuan.config.mts'
export default withPalacePresentation(
  {
    ...base,
    cacheDir: fileURLToPath(
      new URL(
        `../../build/e2e/vite-baihe-passage-${process.env.Q2_DEFEAT_ENGINE}`,
        import.meta.url,
      ),
    ),
    plugins: [
      ...innBattleObservers,
      innVictory,
      gamblingDeathFade,
      hostileContact,
      islandEntranceTracePlugin(['s057', 's054', 's061', 's063', 's064']),
      battleDraws,
      ambientPlayback,
    ],
  },
  { auditAmbience: true, auditParty: true },
)
