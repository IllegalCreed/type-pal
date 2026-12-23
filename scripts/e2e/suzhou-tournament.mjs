import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { ARENA_END, ARENA_STEP } from './suzhou-arena-route.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'
import {
  EAST_ROOM,
  ROOM_STEP,
  readTournamentStart,
  TOURNAMENT_BEATS,
  TOURNAMENT_SCENES,
  tournamentPlan,
} from './suzhou-tournament-route.mjs'

export function tournamentObservation(engine) {
  return observeSuzhouBattle(
    engine,
    TOURNAMENT_SCENES,
    'e550',
    ['e547', 'e548', 'e549', 'e551'],
    ['e550'],
    's032',
    { longDialogue: true },
  )
}

export async function runSuzhouTournament(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '029',
    name: 'suzhou-tournament',
    exitActor: 'e624',
    start: ARENA_END,
    end: () => EAST_ROOM,
    fresh: ROOM_STEP,
    freshFacing: 'left',
    startEvent: 'before-arena-greeting',
    endEvent: 'east-room-control',
    scenes: TOURNAMENT_SCENES,
    maps: [31, 32, 34],
    observation: tournamentObservation,
    beats: TOURNAMENT_BEATS,
    traceConfig: 'scripts/e2e/suzhou-tournament.config.mts',
    readStart: readTournamentStart,
    verifyStart: (engine, trace, bytes) => verifyTempleRestore(engine, trace, JSON.parse(bytes)),
    async beforeConfirm({ page, engine, id, index }) {
      if (engine !== 'game') return
      // PAL's staggered walk (0x7c) advances on the actor's parity. Choose
      // the confirmation beat so Liu's last step is drawn before he hides.
      const parity =
        id === 'lin-hall' && [23, 24].includes(index)
          ? 0
          : id === 'east-room'
            ? 1 - index
            : undefined
      if (parity === undefined) return
      await page.waitForFunction(
        (target) => {
          const frame = window.__palacePresentation.read().frames.at(-1)
          return window.__tpgs.frameNum % 2 === target && performance.now() - frame.atMs < 50
        },
        parity,
        { timeout: 1000 },
      )
    },
    async story({ walk, advance, battle }) {
      await walk(ARENA_STEP)
      await advance('greeting-and-challenge', 35)
      await battle(tournamentPlan)
      await advance('announcement', 13)
      await advance('lin-hall', 42, 's034')
      await advance('east-room', 2, 's038')
    },
  })
}
if (directStoryCommand(import.meta.url)) await runSuzhouTournament()
