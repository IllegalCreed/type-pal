import { POOL_SOURCES } from './baihe-bridges-route.mjs'
import { observeStoryBattle } from './story-battle-observation.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'

export const encounterFiles = [
  ...POOL_SOURCES,
  'data/extracted/data/object-magics.json',
  'data/extracted/data/magic.json',
]
export function encounterObserver(spec, engine) {
  const contacts = spec.ranges.flatMap(([n, lo, hi]) =>
    Array.from({ length: hi - lo + 1 }, (_, i) => ({ scene: `s${n}`, owner: `e${lo + i}` })),
  )
  const scenes = Object.keys(spec.maps)
  return observeRouteAudio(
    observeStoryBattle(scenes, {
      engine,
      scene: spec.battleScene,
      contactScene: spec.contactScene ?? spec.battleScene,
      gameScene: Number(spec.battleScene.slice(1)) + 1,
      owner: spec.actor,
      seed: 4,
      watched: contacts.map((c) => c.owner),
      routeContacts: contacts,
      visitScenes: scenes,
      longGameVisit: true,
      longDialogue: true,
    }),
  )
}
export function playEncounter(spec, args, live, perform, verify) {
  return runSuzhouStory({
    ...spec,
    args,
    live,
    scenes: Object.keys(spec.maps),
    end: () => spec.end,
    fresh: spec.freshStep,
    maps: [...new Set(Object.values(spec.maps).map((id) => Number(id.slice(4))))],
    beats: Array(spec.pages + spec.battlePages).fill(0),
    observation: (engine) =>
      [encounterObserver(spec, engine), ...(spec.observers ?? []).map((f) => `(${f})()`)].join(';'),
    async story(ctx) {
      const { page, engine, report } = ctx
      if (!live) await unlockCaveAudio(page, engine, spec.track)
      report.before = await readTravelKit(page, engine)
      await perform(ctx)
      await ctx.control(spec.end)
      report.after = await readTravelKit(page, engine)
      verify(report)
    },
  })
}
