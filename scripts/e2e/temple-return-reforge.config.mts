import base from '../../packages/reforge/vite.config'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { islandReforgeBattlePlugin } from './island-reforge-battle.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'
import { TEMPLE_RETURN_SCENES } from './temple-return-route.mjs'

export default withPalacePresentation(
  {
    ...base,
    plugins: [
      ...base.plugins,
      islandEntranceTracePlugin(TEMPLE_RETURN_SCENES),
      islandReforgeBattlePlugin({
        scene: 's006',
        teams: [['e165', ['team-6', 'enemy-403', 'enemy-403', 'enemy-403']]],
      }),
    ],
  },
  { auditAmbience: true },
)
