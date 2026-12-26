import {
  BRIDGES_END,
  BRIDGES_ROUTE,
  BRIDGES_STEP,
  POOL_CAST,
  readBridgesStart,
} from './baihe-bridges-route.mjs'
import { GENERAL_END } from './baihe-general-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { observeStoryBattle } from './story-battle-observation.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'

export function bridgesObservation(engine) {
  const scene = 's059'
  return observeRouteAudio(
    observeStoryBattle([scene], {
      engine,
      scene,
      gameScene: 60,
      owner: 'e995',
      watched: POOL_CAST,
      visitScenes: [scene],
      routeContacts: POOL_CAST.map((owner) => ({ scene, owner })),
      seed: 4,
      longDialogue: true,
      longGameVisit: true,
    }),
  )
}
export async function runBridges(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '049',
    name: 'baihe-bridges',
    start: GENERAL_END,
    end: () => BRIDGES_END,
    fresh: BRIDGES_STEP,
    freshFacing: 'up',
    startEvent: 'pool-arrival-control',
    endEvent: 'last-bridge-control',
    scenes: ['s059'],
    maps: [76],
    observation: bridgesObservation,
    beats: [],
    traceConfig: 'scripts/e2e/baihe-bridges.config.mts',
    readStart: readBridgesStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    async story({ page, report, engine, walk }) {
      if (report.mode !== 'continuous') await unlockCaveAudio(page, engine, 83)
      for (const leg of BRIDGES_ROUTE) await walk({ ...leg, pressurePlate: true })
      // Control returns while the last bridge is still lowering. Saving before
      // its automatic runner settles can restart the bridge on the next load.
      const settled = await page.waitForFunction(
        (game) => {
          const actor = window.__routeReadActor('s059', 'e1029')
          const drawn = window.__readErrandPaintedActor('s059', 'e1029')?.pose
          if (actor?.frame !== 0 || drawn?.frame !== 0) return false
          return game
            ? actor.autoIp === 36517 && actor.auto === 'L_36513'
            : actor.behavior?.auto?.cursor?.at?.kind === 'completed'
        },
        engine === 'game',
        { timeout: 2500 },
      )
      await settled.dispose()
    },
  })
}
if (directStoryCommand(import.meta.url)) await runBridges()
