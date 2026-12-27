import { fieldLeg, POOL_SOURCES } from './baihe-bridges-route.mjs'
import { fromSegment } from './guiyin-hike.mjs'
import { observeStoryBattle } from './story-battle-observation.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import { night } from './yangzhou-night.mjs'
import { playThiefBattle, thiefBattleObserver } from './yangzhou-thief-driver.mjs'
import { thiefFiles } from './yangzhou-thief-oracle.mjs'
export const inn = {
  fragment: '069',
  name: 'yangzhou-inn',
  entry: 'yangzhou-inn',
  start: night.end,
  startEvent: night.endEvent,
  end: { scene: 's093', position: [55, 8], facing: 'right' },
  endEvent: 'thief-jumps-to-roof',
  ranges: night.ranges,
  maps: night.maps,
  contacts: [
    ['s097', 1779],
    ['s093', 1759],
  ],
  visits: [{ owner: 1759, leg: 1, scene: 's093', first: 13777, last: 13829, pages: 7 }],
  walks: [
    fieldLeg('leave-room', [46, 13], 'L1 D8', [83, 8], 'ready', 's097', 's093'),
    fieldLeg('corner-thief', [83, 8], 'L24', [59, 8], 'dialogue', 's093'),
  ],
  freshStep: fieldLeg('run-out', [55, 8], 'D1', [55, 9], 'ready', 's093'),
  freshFacing: 'down',
  traceConfig: night.traceConfig,
  readStart: fromSegment(night),
  verifyStart: night.verifyStart,
}
export function observeThief(engine, spec, lane, scene, owner) {
  const scenes = Object.keys(spec.maps)
  const routeContacts = spec.ranges.flatMap(([index, lo, hi]) =>
    Array.from({ length: hi - lo + 1 }, (_, i) => ({
      scene: `s${String(index).padStart(3, '0')}`,
      owner: `e${lo + i}`,
    })),
  )
  return (
    observeRouteAudio(
      observeStoryBattle(scenes, {
        engine,
        scene,
        owner,
        gameScene: Number(scene.slice(1)) + 1,
        seed: 4,
        visitScenes: scenes,
        watched: routeContacts.map(({ owner }) => owner),
        routeContacts,
        longDialogue: true,
        longGameVisit: true,
      }),
    ) +
    ';' +
    thiefBattleObserver(engine, lane)
  )
}
export function runInn(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    ...inn,
    args,
    live,
    end: () => inn.end,
    fresh: inn.freshStep,
    scenes: Object.keys(inn.maps),
    maps: [86, 90],
    beats: Array(8).fill(0),
    extraSources: [...POOL_SOURCES, ...thiefFiles],
    playBattle: playThiefBattle,
    observation: (engine) => observeThief(engine, inn, 'inn', 's093', 'e1759'),
    async story({ engine, page, report, walk, advance, battle, control }) {
      if (!live) await unlockCaveAudio(page, engine, 36)
      report.before = await readTravelKit(page, engine)
      for (const leg of inn.walks) await walk(leg)
      await advance('stop-her', 1)
      await battle('inn', 'enemyFled')
      await advance('after-escape', 6)
      await control(inn.end)
      report.after = await readTravelKit(page, engine)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runInn()
