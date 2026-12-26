import { fileURLToPath } from 'node:url'
import { withFieldMotion } from './baihe-field-motion.mjs'
import base from './boss-entrances/vite.config.mts'
import { battleDraws } from './inn-ambush.config.mts'
import { innBattleObservers, innVictory } from './inn-rescue.config.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { teachingFilmPlugin } from './jiu-jianxian-film.mjs'
import { teachingFilmBinding } from './jiu-jianxian-teaching-reforge.config.mts'

import { castOverlay } from './suzhou-encounter.config.mts'
import { guardianGround } from './suzhou-guardian-ground.mts'
import { gamblingDeathFade } from './suzhou-jinyuan.config.mts'

const config = withFieldMotion(
  {
    ...base,
    cacheDir: fileURLToPath(
      new URL(
        `../../build/e2e/vite-baihe-general-${process.env.Q2_DEFEAT_ENGINE}`,
        import.meta.url,
      ),
    ),
    plugins: [
      ...innBattleObservers,
      innVictory,
      gamblingDeathFade,
      islandEntranceTracePlugin(['s065', 's066', 's059']),
      battleDraws,
      guardianGround,
      castOverlay,
      teachingFilmPlugin(),
    ],
  },
  { auditAmbience: true, auditParty: true },
)

config.plugins.push(teachingFilmBinding)
export default config
