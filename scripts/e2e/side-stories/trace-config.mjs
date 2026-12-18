import { islandEntranceTracePlugin } from '../island-entrance-trace.mjs'
import { withPalacePresentation } from '../palace-overnight-presentation.mjs'
import { sideStoryUiDraws } from './choices.mjs'
import { observeFenceMovement } from './fence-collision.mjs'
import { SIDE_STORY_SCENES } from './scenes.mjs'

// Preserve the selected engine’s Vite providers before installing the route's observers.
export function sideStoryConfig(base, engine) {
  return withPalacePresentation(
    {
      ...base,
      cacheDir: 'node_modules/.vite-side-stories',
      plugins: [
        ...base.plugins,
        islandEntranceTracePlugin(SIDE_STORY_SCENES),
        sideStoryUiDraws(),
        observeFenceMovement(engine),
      ],
    },
    { auditAmbience: true, auditParty: true },
  )
}
