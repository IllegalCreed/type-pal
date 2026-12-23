import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import base from './boss-entrances/vite.config.mts'
import { battleDraws } from './inn-ambush.config.mts'
import { innBattleObservers, innVictory } from './inn-rescue.config.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'
import { storyTraceSource } from './story-trace-source.mjs'

// Quick victory skips the action that would normally collect pending deaths.
// Once the guarded first-menu request has applied, let the real battle session
// own the three death sounds, the fade clock and the release of the reward.
export const gamblingDeathFade: Plugin = {
  name: 'gambling-house-death-fade',
  apply: 'serve',
  enforce: 'pre',
  transform(code, id) {
    if (storyTraceSource(id) !== 'packages/reforge/src/battle/battle-session.ts') return null
    const applied = 'if (globalThis.__innVictory?.apply(s, () => resolveInnVictory(s)))'
    const anchor = `${applied} return`
    assert.equal(code.split(anchor).length, 2, 'quick victory dispatch changed')
    return {
      code: code.replace(
        anchor,
        `${applied} {
        this.pendingDeaths = s.enemies.flatMap((enemy, i) =>
          enemy?.rewardCounted && enemy.hp === 0 ? [i] : [])
        this.startEnemyDeathFade()
        return
      }`,
      ),
      map: null,
    }
  },
}

export default withPalacePresentation(
  {
    ...base,
    cacheDir: fileURLToPath(
      new URL(
        `../../build/e2e/vite-suzhou-jinyuan-${process.env.Q2_DEFEAT_ENGINE}`,
        import.meta.url,
      ),
    ),
    plugins: [
      ...innBattleObservers,
      innVictory,
      gamblingDeathFade,
      islandEntranceTracePlugin(['s022', 's023', 's025', 's028', 's026']),
      battleDraws,
    ],
  },
  { auditAmbience: true, auditParty: true },
)
