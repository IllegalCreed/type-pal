import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import base from './boss-entrances/vite.config.mts'
import { battleDraws } from './inn-ambush.config.mts'
import { innBattleObservers, innVictory } from './inn-rescue.config.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'
import { storyTraceSource } from './story-trace-source.mjs'
import { gamblingDeathFade } from './suzhou-jinyuan.config.mts'

// Engine encounters do not start a trigger script. Record the actual owner
// at the same point as the island verifier, before the battle is prepared.
export const hostileContact: Plugin = {
  name: 'cave-encounter-owner',
  enforce: 'pre',
  apply: 'serve',
  transform(code, id) {
    if (storyTraceSource(id) !== 'packages/reforge/src/main.ts') return null
    const anchor = '    const encounterSignal = encounterController.signal\n'
    assert.equal(code.split(anchor).length, 2)
    const busy = '    hostileBusy = busy\n'
    assert.equal(code.split(busy).length, 2)
    return {
      code: code
        .replace(busy, `${busy}    __openingPoint('commit:hostile-ownership')\n`)
        .replace(
          anchor,
          anchor +
            '    globalThis.__caveContact?.(activeScene.scene.id, e.id, player.pos, h.enemyTeamId)\n',
        ),
      map: null,
    }
  },
}
export default withPalacePresentation(
  {
    ...base,
    cacheDir: fileURLToPath(
      new URL(`../../build/e2e/vite-suzhou-cave-${process.env.Q2_DEFEAT_ENGINE}`, import.meta.url),
    ),
    plugins: [
      ...innBattleObservers,
      innVictory,
      gamblingDeathFade,
      hostileContact,
      islandEntranceTracePlugin(['s044', 's046', 's045', 's040', 's041']),
      battleDraws,
    ],
  },
  { auditAmbience: true, auditParty: true },
)
