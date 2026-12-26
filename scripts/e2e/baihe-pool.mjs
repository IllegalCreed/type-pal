import { BRIDGES_END, POOL_CAST, POOL_SOURCES } from './baihe-bridges-route.mjs'
import {
  POOL_BATTLES,
  POOL_END,
  POOL_ROUTE,
  POOL_STEP,
  readPoolStart,
} from './baihe-pool-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { observeStoryBattle } from './story-battle-observation.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { caveVictoryObserver, crossEncounters, unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'

const scene = 's059'
export function poolObservation(engine) {
  const src = observeStoryBattle([scene], {
    engine,
    scene,
    gameScene: 60,
    owner: 'e1057',
    watched: POOL_CAST,
    visitScenes: [scene],
    routeContacts: POOL_CAST.map((owner) => ({ scene, owner })),
    battleContacts: POOL_BATTLES.encounters.map(([, id]) => ({ scene, owner: `e${id}` })),
    encounterCount: POOL_BATTLES.encounters.length,
    seed: 4,
    longDialogue: true,
    longGameVisit: true,
  })
  return [observeRouteAudio(src), caveVictoryObserver(engine, POOL_BATTLES)].join(';')
}
export async function runPool(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '050',
    name: 'baihe-pool',
    start: BRIDGES_END,
    end: () => POOL_END,
    fresh: POOL_STEP,
    freshFacing: 'right',
    startEvent: 'last-bridge-control',
    endEvent: 'outside-red-king-control',
    scenes: [scene],
    maps: [76],
    extraSources: POOL_SOURCES,
    observation: poolObservation,
    beats: [],
    traceConfig: 'scripts/e2e/baihe-pool.config.mts',
    terminalFrames: [
      ['party', 3],
      ['party-member-1', 3],
      ['party-member-2', 3],
    ],
    readStart: readPoolStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    async story(ctx) {
      if (ctx.report.mode !== 'continuous') await unlockCaveAudio(ctx.page, ctx.engine, 83)
      await crossEncounters(ctx, POOL_ROUTE)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runPool()
