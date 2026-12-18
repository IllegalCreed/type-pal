import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import {
  ARENA_BEATS,
  ARENA_END,
  ARENA_ROUTE,
  ARENA_SCENES,
  ARENA_STEP,
  readArenaStart,
} from './suzhou-arena-route.mjs'
import { JINYUAN_END } from './suzhou-jinyuan-route.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'

export function arenaObservation(engine) {
  return observeSuzhouBattle(
    engine,
    ARENA_SCENES,
    'e550',
    ['e507', 'e508', 'e425', 'e547', 'e549'],
    [
      { scene: 's026', owner: 'e507' },
      { scene: 's026', owner: 'e502' },
      { scene: 's025', owner: 'e479' },
      { scene: 's025', owner: 'e492' },
      { scene: 's023', owner: 'e423' },
    ],
    's032',
  )
}
export async function runSuzhouArena(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '028',
    name: 'suzhou-arena',
    start: JINYUAN_END,
    end: () => ARENA_END,
    fresh: ARENA_STEP,
    terminalFrames: [
      ['party', 3],
      ['party-member-1', 3],
    ],
    freshFacing: 'left',
    startEvent: 'jinyuan-farewell-control',
    endEvent: 'before-arena-greeting',
    scenes: ARENA_SCENES,
    maps: [36, 26, 23, 31],
    observation: arenaObservation,
    beats: ARENA_BEATS,
    traceConfig: 'scripts/e2e/suzhou-arena.config.mts',
    readStart: readArenaStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    async story({ walk, press, advance, control, engine }) {
      const [bed, room, stairs, inn, street, arena] = ARENA_ROUTE
      await walk(bed)
      await press(engine === 'game' ? 'Space' : 'Enter', 'wake Linger at the bedside')
      await advance('wake-linger', 4)
      await control(bed.completion)
      await walk(room)
      await walk(stairs)
      await walk(inn)
      await advance('fortune-teller', 15)
      await control({ scene: street.scene, position: street.start })
      await walk(street)
      await walk(arena)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runSuzhouArena()
