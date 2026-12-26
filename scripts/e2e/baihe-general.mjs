import { bossVictoryObserver, winGeneral } from './baihe-boss-victory.mjs'
import { CRYPT_END } from './baihe-crypt-route.mjs'
import {
  GENERAL_BEATS,
  GENERAL_END,
  GENERAL_SCENES,
  GENERAL_STEP,
  readGeneralStart,
  WAKE_GENERAL,
} from './baihe-general-route.mjs'
import { installTeachingFilm } from './jiu-jianxian-film.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { observeStoryBattle } from './story-battle-observation.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'

// Keep the film timeline inside the same presentation artifact for
// standalone and continuous recordings, without a second export pass.
function bindFilm() {
  const presentation = globalThis.__palacePresentation
  const read = presentation.read.bind(presentation)
  presentation.read = () => ({ ...read(), film: globalThis.__teachingFilm.read() })
}
export function generalObservation(engine) {
  const watched = [
    [1237, 1338],
    [983, 1116],
  ].flatMap(([lo, hi]) => Array.from({ length: hi - lo + 1 }, (_, i) => `e${lo + i}`))
  const source = observeStoryBattle(GENERAL_SCENES, {
    engine,
    scene: 's065',
    gameScene: 66,
    owner: 'e1302',
    watched,
    visitScenes: GENERAL_SCENES,
    seed: 4,
    handoffScene: 's066',
    longDialogue: true,
    routeContacts: [{ scene: 's065', owner: 'e1302' }],
  })
  return observeRouteAudio(
    [source, bossVictoryObserver(engine, 26), `(${installTeachingFilm})()`, `(${bindFilm})()`].join(
      ';',
    ),
  )
}
export async function runGeneral(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '048',
    name: 'baihe-general',
    start: CRYPT_END,
    end: () => GENERAL_END,
    fresh: GENERAL_STEP,
    freshFacing: 'down',
    startEvent: 'general-approach-control',
    endEvent: 'pool-arrival-control',
    scenes: GENERAL_SCENES,
    maps: [57, 76],
    extraSources: [
      'data/extracted/data/enemy-pos.json',
      'data/extracted/data/level-up-exp.json',
      'data/extracted/data/level-up-magic.json',
      'data/extracted/data/enemy-objects.json',
      'data/extracted/data/enemy-teams.json',
      'data/extracted/data/enemies.json',
      'projects/pal/content/actors.json',
      'projects/pal/content/battle-sprites.json',
      'data/extracted/data/rng-frames.json',
      'data/extracted/data/animation/rng-00.rle',
      'projects/pal/assets/migrated/frame-animations/000.tpfs',
      'packages/game/src/shell/rng-player.ts',
      'packages/reforge/src/frame-animation-player.ts',
    ],
    quickVictory: winGeneral,
    observation: generalObservation,
    beats: GENERAL_BEATS,
    traceConfig: 'scripts/e2e/baihe-general.config.mts',
    readStart: readGeneralStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    async story({ report, page, engine, walk, advance, battle }) {
      if (report.mode !== 'continuous') await unlockCaveAudio(page, engine, 78)
      await walk(WAKE_GENERAL)
      await advance('general-challenge', 1)
      await battle()
      await advance('pool-landing', 6, 's059')
    },
  })
}
if (directStoryCommand(import.meta.url)) await runGeneral()
