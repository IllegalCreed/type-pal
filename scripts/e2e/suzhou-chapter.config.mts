import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import base from './boss-entrances/vite.config.mts'
import { withContinuousChapterProbes } from './continuous-chapter-probes.mjs'
import { chapterFrameParkingPlugin } from './continuous-frame-parking.mjs'
import { liveMapIdentity } from './continuous-map-identity.mts'
import { battleDraws } from './inn-ambush.config.mts'
import { innBattleObservers, innVictory } from './inn-rescue.config.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'
import cave from './suzhou-cave.config.mts'
import { castOverlay } from './suzhou-encounter.config.mts'
import { guardianGround } from './suzhou-guardian-ground.mts'
import { gamblingDeathFade } from './suzhou-jinyuan.config.mts'
import serpent from './suzhou-serpent.config.mts'
import { travelMenuObservation } from './suzhou-travel-observation.mts'

const engine = process.env.Q2_DEFEAT_ENGINE
assert(engine === 'game' || engine === 'reforge')
function unique(plugins: Plugin[], name: string) {
  const selected = plugins.filter((p) => p.name === name)
  assert.equal(selected.length, 1, name)
  return selected[0]
}
const scenes = [
  21, 22, 23, 25, 26, 28, 32, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48,
].map((id) => `s0${id}`)
// Install one transform per native call site. The actual fragment owns its
// collector and battle permissions, even on a later visit to the same map.
const config = withPalacePresentation(
  {
    ...base,
    cacheDir: fileURLToPath(new URL(`../../build/e2e/vite-chapter-two-${engine}`, import.meta.url)),
    plugins: [
      ...innBattleObservers,
      innVictory,
      gamblingDeathFade,
      unique(cave.plugins, 'cave-encounter-owner'),
      withContinuousChapterProbes(islandEntranceTracePlugin(scenes), { early: false }),
      chapterFrameParkingPlugin(),
      battleDraws,
      guardianGround,
      castOverlay,
      unique(serpent.plugins, 'story-serpent-flight'),
      travelMenuObservation,
    ],
  },
  { auditAmbience: true, auditParty: true },
)
config.plugins.push(liveMapIdentity)
export default config
