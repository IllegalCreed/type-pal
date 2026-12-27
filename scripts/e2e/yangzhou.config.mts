import { fileURLToPath } from 'node:url'
import { ambientPlayback } from './ambient-playback.mts'
import base from './boss-entrances/vite.config.mts'
import { elderShake } from './guiyin-elder-shake.mts'
import { battleDraws } from './inn-ambush.config.mts'
import { innBattleObservers, innVictory } from './inn-rescue.config.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'
import { sideStoryUiDraws } from './side-stories/choices.mjs'
import { hostileContact } from './suzhou-cave.config.mts'
import { castOverlay } from './suzhou-encounter.config.mts'
import { guardianGround } from './suzhou-guardian-ground.mts'
import { gamblingDeathFade } from './suzhou-jinyuan.config.mts'
export default withPalacePresentation(
  {
    ...base,
    cacheDir: fileURLToPath(
      new URL(`../../build/e2e/vite-yangzhou-${process.env.Q2_DEFEAT_ENGINE}`, import.meta.url),
    ),
    plugins: [
      ...innBattleObservers,
      innVictory,
      gamblingDeathFade,
      hostileContact,
      islandEntranceTracePlugin(
        Array.from({ length: 35 }, (_, i) => `s${String(i + 79).padStart(3, '0')}`),
      ),
      sideStoryUiDraws(),
      battleDraws,
      castOverlay,
      guardianGround,
      elderShake,
      ambientPlayback,
    ],
  },
  { auditAmbience: true, auditParty: true },
)
