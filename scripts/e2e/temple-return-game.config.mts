import base from '../../packages/game/vite.config'
import { observeGameBattleDialogue } from './game-battle-dialogue-probe.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { islandGameBattlePlugin } from './island-game-battle.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'
import { TEMPLE_RETURN_SCENES } from './temple-return-route.mjs'

export default withPalacePresentation(
  {
    ...base,
    plugins: [
      ...base.plugins,
      islandEntranceTracePlugin(TEMPLE_RETURN_SCENES),
      {
        name: 'hillside-battle-dialogue',
        apply: 'serve',
        enforce: 'pre',
        transform: observeGameBattleDialogue,
      },
      islandGameBattlePlugin({ scene: 7, teams: [[165, 6]] }),
    ],
  },
  { auditAmbience: true },
)
