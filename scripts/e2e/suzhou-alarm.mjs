import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import {
  ALARM_BEATS,
  ALARM_END,
  ALARM_ROUTE,
  ALARM_SCENES,
  ALARM_STEP,
  readAlarmStart,
} from './suzhou-alarm-route.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'
import { EAST_ROOM } from './suzhou-tournament-route.mjs'
export function alarmObservation(engine) {
  return observeSuzhouBattle(
    engine,
    ALARM_SCENES,
    'e573',
    [
      'e573',
      'e574',
      'e575',
      'e577',
      'e578',
      'e579',
      'e580',
      'e581',
      'e583',
      'e584',
      'e585',
      'e590',
      'e591',
      'e592',
      'e593',
      'e594',
      'e601',
      'e603',
      'e604',
      'e605',
      'e606',
      'e625',
      'e626',
    ],
    [
      { scene: 's038', owner: 'e621' },
      { scene: 's035', owner: 'e589' },
      { scene: 's036', owner: 'e601' },
      { scene: 's036', owner: 'e600' },
      { scene: 's035', owner: 'e590' },
      { scene: 's035', owner: 'e594' },
      { scene: 's035', owner: 'e582' },
    ],
    's034',
    { longDialogue: true },
  )
}
export async function runSuzhouAlarm(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '030',
    name: 'suzhou-alarm',
    start: EAST_ROOM,
    end: () => ALARM_END,
    fresh: ALARM_STEP,
    freshFacing: 'left',
    exitActor: 'e575',
    terminalFrames: [['party', 0]],
    startEvent: 'east-room-control',
    endEvent: 'hall-alarm-control',
    scenes: ALARM_SCENES,
    maps: [34, 15, 51, 32],
    observation: alarmObservation,
    beats: ALARM_BEATS,
    traceConfig: 'scripts/e2e/suzhou-alarm.config.mts',
    readStart: readAlarmStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    async story({ walk, press, advance, control, engine }) {
      const [east, garden, bed, west, flowers, message, hall, lin] = ALARM_ROUTE
      const talk = async (point, who, count) => {
        await walk(point)
        await press(engine === 'game' ? 'Space' : 'Enter', who)
        await advance(point.id, count)
        await control(point.completion)
      }
      await walk(east)
      await walk(garden)
      await talk(bed, 'ask Linger how she feels', 9)
      await walk(west)
      await talk(flowers, 'meet Yueru in the garden', 17)
      await walk(message)
      await advance('qiujus-message', 1)
      await control(message.completion)
      await walk(hall)
      await walk(lin)
      await advance('match-and-alarm', 15)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runSuzhouAlarm()
