import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { CAVE_END } from './suzhou-cave-route.mjs'
import {
  APPROACH,
  GUARDIAN_END,
  GUARDIAN_STEP,
  guardianPlan,
  readGuardianStart,
} from './suzhou-guardian-route.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'

const scenes = ['s041']
export function guardianObservation(engine) {
  return observeRouteAudio(
    observeSuzhouBattle(
      engine,
      scenes,
      'e671',
      Array.from({ length: 16 }, (_, n) => `e${670 + n}`),
      ['e671'],
      's041',
      { longDialogue: true },
    ),
  )
}

export async function runSuzhouGuardian(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '034',
    name: 'suzhou-guardian',
    start: CAVE_END,
    end: () => GUARDIAN_END,
    fresh: GUARDIAN_STEP,
    freshFacing: 'right',
    startEvent: 'serpent-approach-control',
    endEvent: 'guardian-defeated-control',
    terminalFrames: [
      ['party', 3],
      ['party-member-1', 3],
    ],
    scenes,
    maps: [131],
    extraSources: [
      'data/extracted/data/enemy-pos.json',
      'data/extracted/data/level-up-exp.json',
      'data/extracted/data/level-up-magic.json',
      'projects/pal/content/actors.json',
    ],
    observation: guardianObservation,
    beats: [24, 51, 72, 93],
    traceConfig: 'scripts/e2e/suzhou-guardian.config.mts',
    readStart: readGuardianStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    async story({ report, walk, advance, battle, page, engine }) {
      if (report.mode !== 'continuous') await unlockCaveAudio(page, engine)
      await walk(APPROACH)
      await advance('guardian-challenge', 4)
      await battle(guardianPlan)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runSuzhouGuardian()
