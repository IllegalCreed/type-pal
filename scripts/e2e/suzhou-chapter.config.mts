import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import { ambientPlayback } from './ambient-playback.mts'
import { fieldMotion } from './baihe-field-motion.mjs'
import base from './boss-entrances/vite.config.mts'
import { withContinuousChapterProbes } from './continuous-chapter-probes.mjs'
import { chapterFrameParkingPlugin } from './continuous-frame-parking.mjs'
import { liveMapIdentity } from './continuous-map-identity.mts'
import { elderShake } from './guiyin-elder-shake.mts'
import { battleDraws } from './inn-ambush.config.mts'
import { innBattleObservers, innVictory } from './inn-rescue.config.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { teachingFilmPlugin } from './jiu-jianxian-film.mjs'
import { teachingFilmBinding } from './jiu-jianxian-teaching-reforge.config.mts'
import { watchWildlife } from './miao-wildlife-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'
import { shushanSummon } from './shushan-summon.mts'
import { sideStoryUiDraws } from './side-stories/choices.mjs'
import cave from './suzhou-cave.config.mts'
import { castOverlay } from './suzhou-encounter.config.mts'
import { guardianGround } from './suzhou-guardian-ground.mts'
import { gamblingDeathFade } from './suzhou-jinyuan.config.mts'
import serpent from './suzhou-serpent.config.mts'
import { travelMenuObservation } from './suzhou-travel-observation.mts'
import { watchTowerWater } from './tower-water-trace.mjs'

const engine = process.env.Q2_DEFEAT_ENGINE
assert(engine === 'game' || engine === 'reforge')
function unique(plugins: Plugin[], name: string) {
  const selected = plugins.filter((p) => p.name === name)
  assert.equal(selected.length, 1, name)
  return selected[0]
}
const shushan = process.env.CONTINUOUS_CHAPTER === '8'
const flight = process.env.CONTINUOUS_CHAPTER === '7'
const film = shushan || flight || process.env.CONTINUOUS_CHAPTER === '3'
const miao = process.env.CONTINUOUS_CHAPTER === '9'
const extra = miao
  ? [
      ...Array.from({ length: 19 }, (_, i) => 174 + i),
      ...Array.from({ length: 15 }, (_, i) => 201 + i),
    ]
  : shushan
    ? [
        ...Array.from({ length: 34 }, (_, i) => 144 + i),
        ...Array.from({ length: 7 }, (_, i) => 193 + i),
      ]
    : flight
      ? [100, 107, 108, 111, 112, ...Array.from({ length: 30 }, (_, i) => 114 + i), 155]
      : process.env.CONTINUOUS_CHAPTER === '5'
        ? Array.from({ length: 35 }, (_, i) => i + 79)
        : process.env.CONTINUOUS_CHAPTER === '4'
          ? [67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 80, 83]
          : []
const scenes = [
  21, 22, 23, 25, 26, 28, 32, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50,
  51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66,
]
  .concat(extra)
  .map((id) => `s${String(id).padStart(3, '0')}`)
// Install one transform per native call site. The actual fragment owns its
// collector and battle permissions, even on a later visit to the same map.
const sceneTrace = islandEntranceTracePlugin(scenes)
const chapterTrace = miao
  ? watchWildlife(sceneTrace)
  : shushan
    ? watchTowerWater(sceneTrace)
    : sceneTrace
const config = withPalacePresentation(
  {
    ...base,
    cacheDir: fileURLToPath(new URL(`../../build/e2e/vite-chapter-two-${engine}`, import.meta.url)),
    plugins: [
      ...innBattleObservers,
      innVictory,
      gamblingDeathFade,
      unique(cave.plugins, 'cave-encounter-owner'),
      withContinuousChapterProbes(chapterTrace, { early: false }),
      chapterFrameParkingPlugin(),
      battleDraws,
      guardianGround,
      elderShake,
      castOverlay,
      ...(shushan ? [shushanSummon] : []),
      unique(serpent.plugins, 'story-serpent-flight'),
      travelMenuObservation,
      ...(miao || shushan || flight || process.env.CONTINUOUS_CHAPTER === '5'
        ? [sideStoryUiDraws()]
        : []),
      ambientPlayback,
      ...(film ? [teachingFilmPlugin()] : []),
    ],
  },
  { auditAmbience: true, auditParty: true },
)
if (film || miao) config.plugins.push(fieldMotion)
if (film) config.plugins.push(teachingFilmBinding)
config.plugins.push(liveMapIdentity)
export default config
