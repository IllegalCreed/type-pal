import { fileURLToPath } from 'node:url'
import gameFlight from './battle-enemy-escape-game.config.mts'
import reforgeFlight from './battle-enemy-escape-reforge.config.mts'
import { battleSourceFile, observationAnchors } from './battle-source-file.mts'
import base from './boss-entrances/vite.config.mts'
import { battleDraws } from './inn-ambush.config.mts'
import { innBattleObservers } from './inn-rescue.config.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'
import { castOverlay } from './suzhou-encounter.config.mts'

const engine = process.env.Q2_DEFEAT_ENGINE
const { after, replaceOnce } = observationAnchors('serpent instrumentation changed')
const flight = (engine === 'game' ? gameFlight : reforgeFlight).plugins.at(-1)
if (
  !flight ||
  typeof flight !== 'object' ||
  !('transform' in flight) ||
  typeof flight.transform !== 'function'
)
  throw new Error('missing escape taps')
const tap = flight.transform
export default withPalacePresentation(
  {
    ...base,
    cacheDir: fileURLToPath(
      new URL(
        `../../build/e2e/vite-suzhou-serpent-${process.env.Q2_DEFEAT_ENGINE}`,
        import.meta.url,
      ),
    ),
    plugins: [
      ...innBattleObservers,
      islandEntranceTracePlugin(['s034', 's035', 's036', 's037', 's039']),
      battleDraws,
      castOverlay,
      {
        name: 'story-serpent-flight',
        enforce: 'pre',
        apply: 'serve',
        transform(source: string, id: string) {
          const file = battleSourceFile(id, engine)
          if (engine === 'game' && file === 'core/scene-system.ts') {
            // The shared observer already instruments walking.
            return after(
              source,
              'if (loadEventFromNpc(gs, npc)) {',
              'globalThis.__enemyEscape?.entry(gs.wNumScene, npc.id, gs.party)',
            )
          }
          if (engine === 'reforge' && file === 'main.ts') {
            // Combat owns a different dialog box from the scene.
            source = replaceOnce(
              source,
              'routeDialogue:dialogBox.active',
              'routeDialogue:dialogBox.active||Boolean(battleHost.active&&globalThis.__tpObserve?.readRuntime()?.dialogue)',
            )
            // The shared movement tap already consumed the position assignment.
            const trigger = after(
              source,
              "    const triggerOwnerId = source.kind === 'trigger' ? source.entityId : null",
              'globalThis.__enemyEscape?.entry(activeScene.scene.id,triggerOwnerId,player.pos)',
            )
            const world = after(
              trigger,
              '    if (showingGameOver) return',
              'globalThis.__enemyEscape?.reforgeWorld(false)',
            )
            return after(
              world,
              '      battleHost.active.render(ctx, WORLD_SCALE)',
              `globalThis.__enemyEscape?.reforgeWorld(true)
      if (globalThis.__tpObserve?.readRuntime()?.dialogue) __openingPoint('render:battle')`,
            )
          }
          return tap.call(this, source, id)
        },
      },
    ],
  },
  { auditAmbience: true, auditParty: true },
)
