import { fileURLToPath } from 'node:url'
import { ambientPlayback } from './ambient-playback.mts'
import { withFieldMotion } from './baihe-field-motion.mjs'
import base from './boss-entrances/vite.config.mts'
import { battleDraws } from './inn-ambush.config.mts'
import { innBattleObservers } from './inn-rescue.config.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { hostileContact } from './suzhou-cave.config.mts'
import { travelMenuObservation } from './suzhou-travel-observation.mts'
export default withFieldMotion(
  {
    ...base,
    cacheDir: fileURLToPath(
      new URL(`../../build/e2e/vite-baihe-return-${process.env.Q2_DEFEAT_ENGINE}`, import.meta.url),
    ),
    plugins: [
      ...innBattleObservers,
      travelMenuObservation,
      hostileContact,
      islandEntranceTracePlugin(['s059', 's064', 's061', 's054', 's049']),
      battleDraws,
      ambientPlayback,
    ],
  },
  { auditAmbience: true, auditParty: true },
)
