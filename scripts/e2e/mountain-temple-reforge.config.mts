import base from '../../packages/reforge/vite.config'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { TEMPLE_SCENES } from './mountain-temple-route.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'

export default withPalacePresentation(
  {
    ...base,
    plugins: [...base.plugins, islandEntranceTracePlugin(TEMPLE_SCENES)],
  },
  { auditAmbience: true },
)
