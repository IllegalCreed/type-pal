import { fieldLeg, POOL_SOURCES } from './baihe-bridges-route.mjs'
import { readBaiheParent } from './baihe-parent.mjs'
import { observeStoryBattle } from './story-battle-observation.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { caveVictoryObserver, crossEncounters, unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'

export const fromSegment = (previous) => (engine, from) =>
  readBaiheParent(engine, from, {
    id: previous.fragment,
    entry: previous.entry,
    read: previous.readStart,
    end: previous.end,
  })

// A transition keeps the facing of the final key unless the source overrides it.
// The restored step is separate from every live leg, even when a cave is revisited.
export function hike(previous, { fragment, name, endEvent, music, ranges, legs, step, fights }) {
  const maps = Object.fromEntries(ranges.map(([scene, , , map]) => [scene, map]))
  const start = previous.end
  const walks = []
  let point = start
  for (const [id, moves, scene, position] of legs) {
    walks.push(fieldLeg(id, point.position, moves, position, 'ready', point.scene, scene))
    point = { scene, position }
  }
  const [facing, move, freshPosition, freshFacing] = step
  const end = { ...point, facing }
  return {
    fragment,
    name,
    entry: name,
    start,
    end,
    startEvent: previous.endEvent,
    endEvent,
    maps,
    ranges,
    walks,
    freshStep: fieldLeg('resume-trail', end.position, move, freshPosition, 'ready', end.scene),
    freshFacing,
    readStart: fromSegment(previous),
    verifyStart: previous.verifyStart,
    traceConfig: previous.traceConfig,
    music,
    fights,
  }
}

export function watchTrail(spec, engine) {
  const scenes = Object.keys(spec.maps)
  const routeContacts = spec.ranges.flatMap(([scene, lo, hi]) =>
    Array.from({ length: hi - lo + 1 }, (_, i) => ({ scene, owner: `e${lo + i}` })),
  )
  const battleContacts = spec.fights.encounters.map(([scene, id]) => ({
    scene: `s${String(scene).padStart(3, '0')}`,
    owner: `e${id}`,
  }))
  const { scene, owner } = battleContacts[0] ?? routeContacts[0]
  const observation = observeStoryBattle(scenes, {
    engine,
    scene,
    gameScene: Number(scene.slice(1)) + 1,
    owner,
    watched: routeContacts.map((t) => t.owner),
    visitScenes: scenes,
    routeContacts,
    // With no encounters, the first route owner can be a transfer. Preserve
    // its scene contact and disable the single-battle fallback for that owner.
    contactScene: battleContacts.length ? scene : null,
    battleContacts,
    encounterCount: battleContacts.length,
    seed: 4,
    longDialogue: true,
    longGameVisit: true,
  })
  return [observeRouteAudio(observation), caveVictoryObserver(engine, spec.fights)].join(';')
}
export function runHike(spec, args, live) {
  return runSuzhouStory({
    ...spec,
    args,
    live,
    end: () => spec.end,
    fresh: spec.freshStep,
    scenes: Object.keys(spec.maps),
    maps: Object.values(spec.maps).map((id) => Number(id.slice(4))),
    extraSources: POOL_SOURCES,
    observation: (engine) => watchTrail(spec, engine),
    beats: [],
    async story(context) {
      if (context.report.mode !== 'continuous')
        await unlockCaveAudio(context.page, context.engine, spec.music)
      return crossEncounters(context, spec.walks)
    },
  })
}
