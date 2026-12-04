import base from '../../packages/reforge/vite.config'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { islandReforgeBattlePlugin } from './island-reforge-battle.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'
import { RETURN_SCENES } from './return-to-inn-route.mjs'

export default withPalacePresentation({
  ...base,
  plugins: [...base.plugins, islandEntranceTracePlugin(RETURN_SCENES), islandReforgeBattlePlugin()],
})
