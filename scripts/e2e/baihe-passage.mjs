import {
  PASSAGE,
  PASSAGE_BATTLES,
  PASSAGE_END,
  PASSAGE_MAPS,
  PASSAGE_SCENES,
  PASSAGE_STEP,
  readPassageStart,
} from './baihe-passage-route.mjs'
import { ABBOT_END } from './jade-abbot-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { observeStoryBattle } from './story-battle-observation.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { caveVictoryObserver, crossCave } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'

export function passageObservation(engine) {
  const ranges = [
    [57, 944, 944],
    [54, 923, 930],
    [61, 1174, 1189],
    [63, 1204, 1217],
    [64, 1218, 1236],
  ]
  const routeContacts = ranges.flatMap(([id, lo, hi]) =>
    Array.from({ length: hi - lo + 1 }, (_, i) => ({ scene: `s0${id}`, owner: `e${lo + i}` })),
  )
  const observation = observeStoryBattle(PASSAGE_SCENES, {
    engine,
    scene: 's061',
    gameScene: 62,
    owner: 'e1182',
    watched: routeContacts.map((t) => t.owner),
    visitScenes: PASSAGE_SCENES,
    routeContacts,
    battleContacts: PASSAGE_BATTLES.encounters.map(([s, id]) => ({
      scene: `s0${s}`,
      owner: `e${id}`,
    })),
    encounterCount: PASSAGE_BATTLES.encounters.length,
    seed: 4,
    longDialogue: true,
  })
  return [observeRouteAudio(observation), caveVictoryObserver(engine, PASSAGE_BATTLES)].join(';')
}
export async function runPassage(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '044',
    name: 'baihe-passage',
    start: ABBOT_END,
    end: () => PASSAGE_END,
    fresh: PASSAGE_STEP,
    freshFacing: 'up',
    startEvent: 'vanished-temple-control',
    endEvent: 'cemetery-entrance-control',
    scenes: PASSAGE_SCENES,
    maps: PASSAGE_MAPS,
    extraSources: [
      'data/extracted/data/enemy-pos.json',
      'data/extracted/data/level-up-exp.json',
      'data/extracted/data/level-up-magic.json',
      'data/extracted/data/enemy-objects.json',
      'data/extracted/data/enemy-teams.json',
      'data/extracted/data/enemies.json',
      'projects/pal/content/actors.json',
    ],
    observation: passageObservation,
    beats: [],
    traceConfig: 'scripts/e2e/baihe-passage.config.mts',
    terminalFrames: [
      ['party', 6],
      ['party-member-1', 6],
      ['party-member-2', 6],
    ],
    readStart: readPassageStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    story: (ctx) => crossCave(ctx, PASSAGE),
  })
}
if (directStoryCommand(import.meta.url)) await runPassage()
