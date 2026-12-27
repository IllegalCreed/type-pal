import { fieldLeg } from './baihe-bridges-route.mjs'
import { observe } from './baihe-services.mjs'
import { hall } from './guiyin-hall.mjs'
import { fromSegment } from './guiyin-hike.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'

export const doors = {
  fragment: '061-doors',
  entry: 'guiyin-doors',
  name: 'guiyin-doors',
  startEvent: hall.endEvent,
  endEvent: 'stone-door-locked',
  start: hall.end,
  end: { scene: 's067', position: [92, 21], facing: 'up' },
  ranges: [[67, 1339, 1356]],
  maps: hall.maps,
  contacts: [['s067', 1340, 1341, 1342]],
  visits: [1340, 1341].map((owner, leg) => ({ leg, owner, first: 12817, last: 12819, pages: 1 })),
  walks: [
    fieldLeg('east-stone-door', [103, 24], 'L10 U3', [93, 21], 'ready', 's067'),
    fieldLeg('west-stone-door', [93, 21], 'D1 L1 U1', [92, 21], 'ready', 's067'),
  ],
  freshStep: fieldLeg('step-back', [92, 21], 'D1', [92, 22], 'ready', 's067'),
  freshFacing: 'down',
  readStart: fromSegment(hall),
  verifyStart: hall.verifyStart,
  traceConfig: hall.traceConfig,
}
export function runDoors(args = process.argv.slice(2)) {
  return runSuzhouStory({
    ...doors,
    args,
    end: () => doors.end,
    fresh: doors.freshStep,
    scenes: ['s067'],
    maps: [73],
    beats: [],
    observation: (engine) => observe(engine, doors),
    async story({ engine, page, walk, control, press }) {
      await unlockCaveAudio(page, engine, 19)
      for (const { owner, leg } of doors.visits) {
        const route = doors.walks[leg]
        await walk(route)
        await control(route.completion)
        await press(engine === 'game' ? 'Space' : 'Enter', `ask e${owner}`)
        // L12817 is a timed notice. Confirmation would dismiss it early.
        await page.waitForFunction(() => {
          const { frames, dialogues } = window.__palacePresentation.read()
          return dialogues[frames.at(-1).dialogue]?.some(
            (slot) => slot.slot === 'narration' && slot.lines.join('') === '推不动石门',
          )
        })
        await page.waitForFunction(() => {
          const { frames, dialogues } = window.__palacePresentation.read()
          return !dialogues[frames.at(-1).dialogue]?.length
        })
        await control(route.completion)
      }
    },
  })
}
if (directStoryCommand(import.meta.url)) await runDoors()
