import base from '../../packages/reforge/vite.config'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { NIGHT_SCENES } from './night-exit-route.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'

export default withPalacePresentation(
  {
    ...base,
    plugins: [...base.plugins, islandEntranceTracePlugin(NIGHT_SCENES)],
  },
  { auditAmbience: true },
)
