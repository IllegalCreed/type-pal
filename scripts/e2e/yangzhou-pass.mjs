import { POOL_SOURCES } from './baihe-bridges-route.mjs'
import { patrolLeg } from './mountain-departure.mjs'
import { mountainHike, watchTrail } from './mountain-hike.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { crossEncounters, unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import { sword } from './yangzhou-sword.mjs'

const priorFields = ['084']
export const pass = {
  ...mountainHike(sword, {
    n: 102,
    fragment: '085',
    name: 'yangzhou-pass',
    endEvent: 'reach-mountain-bridge',
  }),
  priorFields,
  visits: [],
}
export function runPass(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    ...pass,
    args,
    live,
    end: () => pass.end,
    fresh: pass.freshStep,
    scenes: Object.keys(pass.maps),
    maps: Object.values(pass.maps).map((id) => Number(id.slice(4))),
    extraSources: POOL_SOURCES,
    beats: [],
    observation: (engine) => watchTrail(pass, engine),
    async story(ctx) {
      const { engine, page } = ctx
      if (!live) await unlockCaveAudio(page, engine, pass.music)
      return crossEncounters(ctx, [
        patrolLeg(ctx, pass.walks[0], [1894, 1901, 14]),
        ...pass.walks.slice(1),
      ])
    },
  })
}
if (directStoryCommand(import.meta.url)) await runPass()
