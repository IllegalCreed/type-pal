import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { SERPENT_END } from './suzhou-serpent-route.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'
import {
  readXiaohuiStart,
  XIAOHUI_BEATS,
  XIAOHUI_END,
  XIAOHUI_ROUTE,
  XIAOHUI_SCENES,
  XIAOHUI_STEP,
} from './suzhou-xiaohui-route.mjs'

export function xiaohuiObservation(engine) {
  const objects = (start, end) => Array.from({ length: end - start + 1 }, (_, i) => `e${start + i}`)
  return observeRouteAudio(
    observeSuzhouBattle(
      engine,
      XIAOHUI_SCENES,
      'e687',
      [...objects(632, 634), ...objects(686, 722)],
      [
        { scene: 's039', owner: 'e632' },
        ...['e686', 'e687', 'e688'].map((owner) => ({ scene: 's042', owner })),
        { scene: 's043', owner: 'e696' },
        { scene: 's043', owner: 'e697' },
        { scene: 's044', owner: 'e698' },
      ],
      's042',
      { longDialogue: true },
    ),
  )
}

export async function runSuzhouXiaohui(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '032',
    name: 'suzhou-xiaohui',
    start: SERPENT_END,
    end: () => XIAOHUI_END,
    fresh: XIAOHUI_STEP,
    freshFacing: 'left',
    startEvent: 'hillside-partners-control',
    terminalFrames: XIAOHUI_STEP.poses,
    endEvent: 'cave-entrance-control',
    scenes: XIAOHUI_SCENES,
    maps: [35, 39, 44, 40],
    observation: xiaohuiObservation,
    beats: XIAOHUI_BEATS,
    traceConfig: 'scripts/e2e/suzhou-xiaohui.config.mts',
    readStart: readXiaohuiStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    async story({ walk, advance, press, control, engine }) {
      const [hill, house, meet, leave, cave] = XIAOHUI_ROUTE
      await walk(hill)
      await walk(house)
      await walk(meet)
      // L9277 changes the activation mode. Both subsequent conversations
      // start only after the player has control at the same tile.
      await advance(meet.id, 3)
      const talk = engine === 'game' ? 'Space' : 'Enter'
      await control(meet.completion)
      await press(talk, 'ask the elder about his granddaughter')
      await advance('ask-about-xiaohui', 4)
      await control(meet.completion)
      await press(talk, 'hear the final warning')
      await advance('cave-warning', 1)
      await control(meet.completion)
      await walk(leave)
      await walk(cave)
      await advance(cave.id, 8)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runSuzhouXiaohui()
