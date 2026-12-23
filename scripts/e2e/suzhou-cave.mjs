import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { observeStoryBattle } from './story-battle-observation.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { CAVE_FIGHTS } from './suzhou-cave-admission.mjs'
import { caveVictoryObserver, crossCave } from './suzhou-cave-encounter.mjs'
import {
  CAVE_END,
  CAVE_ROUTE,
  CAVE_SCENES,
  CAVE_STEP,
  readCaveStart,
} from './suzhou-cave-route.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import { XIAOHUI_END } from './suzhou-xiaohui-route.mjs'

export function caveObservation(engine) {
  const ranges = [
    [40, 635, 669],
    [41, 670, 685],
    [44, 698, 722],
    [45, 723, 744],
    [46, 745, 756],
  ]
  const routeContacts = ranges.flatMap(([id, lo, hi]) =>
    Array.from({ length: hi - lo + 1 }, (_, i) => ({ scene: `s0${id}`, owner: `e${lo + i}` })),
  )
  const observation = observeStoryBattle(CAVE_SCENES, {
    engine,
    scene: 's044',
    gameScene: 45,
    owner: 'e702',
    watched: routeContacts.map((t) => t.owner),
    visitScenes: CAVE_SCENES,
    routeContacts,
    battleContacts: CAVE_FIGHTS.map(([s, id]) => ({ scene: `s0${s}`, owner: `e${id}` })),
    encounterCount: 21,
    seed: 4,
    longDialogue: true,
  })
  return [observeRouteAudio(observation), caveVictoryObserver(engine)].join(';')
}
export async function runSuzhouCave(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '033',
    name: 'suzhou-cave',
    start: XIAOHUI_END,
    end: () => CAVE_END,
    fresh: CAVE_STEP,
    freshFacing: 'left',
    startEvent: 'cave-entrance-control',
    endEvent: 'serpent-approach-control',
    terminalFrames: [
      ['party', 3],
      ['party-member-1', 3],
    ],
    scenes: CAVE_SCENES,
    maps: [40, 70, 41, 42, 131],
    extraSources: [
      'data/extracted/data/enemy-pos.json',
      'data/extracted/data/level-up-exp.json',
      'data/extracted/data/level-up-magic.json',
      'projects/pal/content/actors.json',
    ],
    observation: caveObservation,
    beats: [],
    traceConfig: 'scripts/e2e/suzhou-cave.config.mts',
    readStart: readCaveStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    story: (ctx) => crossCave(ctx, CAVE_ROUTE),
  })
}
if (directStoryCommand(import.meta.url)) await runSuzhouCave()
