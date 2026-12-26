import { BEAD_END } from './baihe-bead-route.mjs'
import {
  readTombStart,
  TOMB,
  TOMB_BATTLES,
  TOMB_END,
  TOMB_MAPS,
  TOMB_SCENES,
  TOMB_STEP,
} from './baihe-tomb-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { observeStoryBattle } from './story-battle-observation.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { caveVictoryObserver, crossCave } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'

export function observeTomb(engine, battles) {
  const [map, id] = battles.encounters[0]
  const ranges = [
    [60, 1117, 1173],
    [65, 1237, 1335],
  ]
  const routeContacts = ranges.flatMap(([id, lo, hi]) =>
    Array.from({ length: hi - lo + 1 }, (_, i) => ({ scene: `s0${id}`, owner: `e${lo + i}` })),
  )
  const observation = observeStoryBattle(TOMB_SCENES, {
    engine,
    scene: `s0${map}`,
    gameScene: map + 1,
    owner: `e${id}`,
    watched: routeContacts.map((t) => t.owner),
    visitScenes: TOMB_SCENES,
    routeContacts,
    battleContacts: battles.encounters.map(([s, id]) => ({
      scene: `s0${s}`,
      owner: `e${id}`,
    })),
    encounterCount: battles.encounters.length,
    seed: 4,
    longDialogue: true,
  })
  return [observeRouteAudio(observation), caveVictoryObserver(engine, battles)].join(';')
}
export function runTombVisit({ route, ...options }) {
  return runSuzhouStory({
    ...options,
    scenes: TOMB_SCENES,
    maps: TOMB_MAPS,
    extraSources: [
      'data/extracted/data/enemy-pos.json',
      'data/extracted/data/level-up-exp.json',
      'data/extracted/data/level-up-magic.json',
      'data/extracted/data/enemy-objects.json',
      'data/extracted/data/enemy-teams.json',
      'data/extracted/data/enemies.json',
      'projects/pal/content/actors.json',
    ],

    beats: [],
    traceConfig: 'scripts/e2e/baihe-tomb.config.mts',
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    story: (ctx) => crossCave(ctx, route),
  })
}
export const tombObservation = (engine) => observeTomb(engine, TOMB_BATTLES)
export async function runTomb(args = process.argv.slice(2), live) {
  return runTombVisit({
    args,
    live,
    fragment: '046',
    name: 'baihe-tomb',
    start: BEAD_END,
    end: () => TOMB_END,
    fresh: TOMB_STEP,
    freshFacing: 'down',
    startEvent: 'tomb-entrance-control',
    endEvent: 'tomb-descent-control',
    observation: tombObservation,
    terminalFrames: [
      ['party', 1],
      ['party-member-1', 0],
      ['party-member-2', 0],
    ],
    readStart: readTombStart,
    route: TOMB,
  })
}
if (directStoryCommand(import.meta.url)) await runTomb()
