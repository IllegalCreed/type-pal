import { fileURLToPath } from 'node:url'
import { ambientPlayback } from './ambient-playback.mts'
import base from './boss-entrances/vite.config.mts'
import { elderShake } from './guiyin-elder-shake.mts'
import { battleDraws } from './inn-ambush.config.mts'
import { innBattleObservers, innVictory } from './inn-rescue.config.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'
import { hostileContact } from './suzhou-cave.config.mts'
import { guardianGround } from './suzhou-guardian-ground.mts'
import { gamblingDeathFade } from './suzhou-jinyuan.config.mts'
export default withPalacePresentation(
  {
    ...base,
    cacheDir: fileURLToPath(
      new URL(`../../build/e2e/vite-guiyin-${process.env.Q2_DEFEAT_ENGINE}`, import.meta.url),
    ),
    plugins: [
      ...innBattleObservers,
      innVictory,
      gamblingDeathFade,
      hostileContact,
      islandEntranceTracePlugin([
        's049',
        's052',
        's053',
        's054',
        's055',
        ...Array.from({ length: 12 }, (_, i) => `s0${i + 67}`),
        's080',
        's083',
      ]),
      battleDraws,
      guardianGround,
      elderShake,
      ambientPlayback,
    ],
  },
  { auditAmbience: true, auditParty: true },
)
