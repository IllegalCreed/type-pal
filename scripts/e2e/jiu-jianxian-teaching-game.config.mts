import base from '../../packages/game/vite.config'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { teachingFilmPlugin } from './jiu-jianxian-film.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'

export default withPalacePresentation(
  {
    ...base,
    plugins: [...base.plugins, islandEntranceTracePlugin(['s011']), teachingFilmPlugin()],
  },
  { auditAmbience: true },
)
