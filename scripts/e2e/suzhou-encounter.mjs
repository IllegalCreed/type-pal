import { directStoryCommand } from './story-journey.mjs'
import {
  APPROACH,
  CONFIRM_BEATS,
  encounterEnd,
  encounterPlan,
  FRESH,
  readSuzhouStart,
  SCENES,
  START,
  verifyDockRestore,
} from './suzhou-encounter-route.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'

export function encounterObservation(engine) {
  return observeSuzhouBattle(
    engine,
    SCENES,
    'e397',
    ['e395', 'e400', 'e401', 'e402', 'e403', 'e404', 'e405', 'e406'],
    ['e395'],
  )
}

export async function runSuzhouEncounter(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '025',
    name: 'suzhou-encounter',
    start: START,
    end: encounterEnd,
    fresh: FRESH,
    freshFacing: 'down',
    startEvent: 'suzhou-dock-control',
    endEvent: 'bound-yueru-control',
    scenes: SCENES,
    maps: [18],
    observation: encounterObservation,
    beats: CONFIRM_BEATS,
    readStart: readSuzhouStart,
    verifyStart: verifyDockRestore,
    async story({ walk, advance, battle }) {
      await walk(APPROACH)
      await advance('intervene', 14)
      await battle(encounterPlan)
      await advance('aftermath', 12)
    },
  })
}

if (directStoryCommand(import.meta.url)) await runSuzhouEncounter()
