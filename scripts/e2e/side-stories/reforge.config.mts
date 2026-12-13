import base from '../../../packages/reforge/vite.config'
import { islandEntranceTracePlugin } from '../island-entrance-trace.mjs'
import { withPalacePresentation } from '../palace-overnight-presentation.mjs'
import { sideStoryUiDraws } from './choices.mjs'
import { observeFenceMovement } from './fence-collision.mjs'
import { SIDE_STORY_SCENES } from './scenes.mjs'

export default withPalacePresentation(
  {
    ...base,
    cacheDir: 'node_modules/.vite-side-stories',
    plugins: [
      ...base.plugins,
      islandEntranceTracePlugin(SIDE_STORY_SCENES),
      sideStoryUiDraws(),
      observeFenceMovement('reforge'),
    ],
  },
  { auditAmbience: true, auditParty: true },
)
