import { fileURLToPath } from 'node:url'
import base from './boss-entrances/vite.config.mts'
import { innBattleObservers } from './inn-rescue.config.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'

export default withPalacePresentation(
  {
    ...base,
    cacheDir: fileURLToPath(
      new URL(
        `../../build/e2e/vite-suzhou-xiaohui-${process.env.Q2_DEFEAT_ENGINE}`,
        import.meta.url,
      ),
    ),
    plugins: [...innBattleObservers, islandEntranceTracePlugin(['s039', 's042', 's043', 's044'])],
  },
  { auditAmbience: true, auditParty: true },
)
