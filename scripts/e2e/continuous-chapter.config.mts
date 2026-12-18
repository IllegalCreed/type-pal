import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import game from '../../packages/game/vite.config'
import reforge from '../../packages/reforge/vite.config'
import escapeGame from './battle-enemy-escape-game.config.mts'
import escapeReforge from './battle-enemy-escape-reforge.config.mts'
import { withContinuousChapterProbes } from './continuous-chapter-probes.mjs'
import { chapterFrameParkingPlugin } from './continuous-frame-parking.mjs'
import { CHAPTER_SCENES } from './continuous-story.mjs'
import { enemyEscapeRoutePlugins } from './enemy-escape-route-probe.mts'
import { fairyIslandMazeTracePlugin } from './fairy-island-maze-reforge-trace.mjs'
import { battleDraws } from './inn-ambush.config.mts'
import { recoveryMenuObservation } from './inn-recovery-reforge.config.mts'
import { innBattleObservers, innVictory } from './inn-rescue.config.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { islandGameAdmission, islandGameBattlePlugin } from './island-game-battle.mjs'
import { islandReforgeAdmission, islandReforgeBattlePlugin } from './island-reforge-battle.mjs'
import { teachingFilmPlugin } from './jiu-jianxian-film.mjs'
import { teachingFilmBinding } from './jiu-jianxian-teaching-reforge.config.mts'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'
import { storyTraceSource } from './story-trace-source.mjs'
import { travelMenuObservation } from './suzhou-arrival.config.mts'
import { observeRecoveryHost } from './water-moon-palace-reforge-trace.mjs'

const engine = process.env.CONTINUOUS_CHAPTER_ENGINE
if (engine !== 'game' && engine !== 'reforge') throw new Error('continuous chapter engine missing')
const base = engine === 'game' ? game : reforge
const escapeProbe = enemyEscapeRoutePlugins(
  engine,
  (engine === 'game' ? escapeGame : escapeReforge).plugins,
  undefined,
).find((plugin) => plugin.name === `${engine}-native-enemy-escape`)
assert(escapeProbe, 'continuous chapter lacks native escape instrumentation')
const requiredBattleObservers = ['scripted-defeat-observation', 'world-boss-frame-observation']
const boss = innBattleObservers.filter((plugin) => requiredBattleObservers.includes(plugin.name))
// Preserve the configured transform order. Equal lengths alone can hide a duplicate.
assert.deepEqual(
  boss.map((plugin) => plugin.name).sort(),
  [...requiredBattleObservers].sort(),
  'continuous chapter lacks unique native battle observers',
)
const palaceRecovery: Plugin = {
  name: 'continuous-water-moon-recovery',
  apply: 'serve',
  enforce: 'pre',
  transform(code, id) {
    const path = 'packages/reforge/src/main.ts'
    return storyTraceSource(id) === path ? observeRecoveryHost(code, path) : null
  },
}

// Initial scene commits occur before the native runtime observation is ready.
// Keep the actual materialized positions and mark the controls unavailable until boot finishes.
const mazeTrace = fairyIslandMazeTracePlugin({ scenes: CHAPTER_SCENES, continuous: true })
const chapterReforgeTrace = {
  ...mazeTrace,
  transform(source: string, id: string) {
    const result = mazeTrace.transform(source, id)
    if (!result || storyTraceSource(id) !== 'packages/reforge/src/main.ts') return result
    const anchors = [
      [
        'control:!runner&&!dialogBox.active&&!presentation.busy()',
        'control:runtimeObservationReady&&!runner&&!dialogBox.active&&!presentation.busy()',
      ],
      [
        'routeReady:!runner&&!dialogBox.active',
        'routeReady:runtimeObservationReady&&!runner&&!dialogBox.active',
      ],
      ['routeDialogue:dialogBox.active', 'routeDialogue:runtimeObservationReady&&dialogBox.active'],
      [
        'actors[e.id]=',
        `if (!runtimeObservationReady) {
          actors[e.id] = {
            position: [e.pos.col, e.pos.row, e.pos.height],
            facing: e.facing ?? 'down',
            visible: !e.hidden,
            state: world.script.entityState?.[sid]?.[e.id] ?? null,
            frame: null,
            behavior: binding(sid,e.id),
          };
          continue;
        }
        actors[e.id]=`,
      ],
    ]
    let { code } = result
    for (const [anchor, replacement] of anchors) {
      assert.equal(code.split(anchor).length, 2, `continuous runtime observation anchor: ${anchor}`)
      code = code.replace(anchor, replacement)
    }
    return { ...result, code }
  },
}

const liveMapIdentity: Plugin = {
  name: 'continuous-chapter-map-identity',
  enforce: 'pre',
  apply: 'serve',
  transform(source, id) {
    const file = storyTraceSource(id)
    const mappings =
      file === 'packages/game/src/shell/bootstrap.ts'
        ? [
            ['sceneAssets.tilemap', 'sceneAssets.mapNum'],
            ['replacement.tilemap', 'mapNum'],
          ]
        : file === 'packages/reforge/src/main.ts'
          ? [['assets.map', 'id']]
          : []
    if (!mappings.length) return null
    let code = source
    for (const [map, mapId] of mappings) {
      const tap = `globalThis.__palacePresentation?.map(${map}, ${mapId})`
      assert.equal(code.split(tap).length, 2, 'continuous map identity tap changed')
      code = code.replace(tap, `globalThis.__liveStoryMapIds?.set(${map}, ${mapId}); ${tap}`)
    }
    return { code, map: null }
  },
}

const config = withPalacePresentation(
  {
    ...base,
    cacheDir: fileURLToPath(new URL(`../../build/e2e/vite-chapter-one-${engine}`, import.meta.url)),
    plugins: [
      ...base.plugins,
      ...boss,
      escapeProbe,
      withContinuousChapterProbes(
        engine === 'game' ? islandEntranceTracePlugin(CHAPTER_SCENES) : chapterReforgeTrace,
      ),
      chapterFrameParkingPlugin(),
      innVictory,
      engine === 'game'
        ? islandGameBattlePlugin([islandGameAdmission, { scene: 7, teams: [[165, 6]] }])
        : islandReforgeBattlePlugin([
            islandReforgeAdmission,
            { scene: 's006', teams: [['e165', ['team-6', 'enemy-403', 'enemy-403', 'enemy-403']]] },
          ]),
      battleDraws,
      teachingFilmPlugin(),
      travelMenuObservation,
      ...(engine === 'reforge' ? [recoveryMenuObservation, palaceRecovery] : []),
    ],
  },
  { auditAmbience: true },
)

config.plugins.push(liveMapIdentity)
if (engine === 'reforge') config.plugins.push(teachingFilmBinding)
export default config
