import base from '../../packages/game/vite.config'
import { RECOVERY_SCENES } from './inn-recovery-route.mjs'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'

export default withPalacePresentation({
  ...base,
  plugins: [...base.plugins, islandEntranceTracePlugin(RECOVERY_SCENES)],
})
