import { fieldLeg } from './baihe-bridges-route.mjs'
import { observe } from './baihe-services.mjs'
import { fromSegment } from './guiyin-hike.mjs'
import { outskirts } from './guiyin-outskirts.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'

// L15046 advances the conversation only after both parties ask for directions.
// Take the detour from the chapter endpoint and leave its main save untouched.
export const guide = {
  fragment: '065-guide',
  entry: 'guiyin-guide',
  name: 'guiyin-guide',
  startEvent: outskirts.endEvent,
  endEvent: 'directions-repeated',
  start: outskirts.end,
  end: { scene: 's083', position: [88, 3], facing: 'left' },
  ranges: [[83, 1570, 1572]],
  maps: outskirts.maps,
  contacts: [['s083', 1571, 1572]],
  visits: [
    { leg: 0, owner: 1572, pages: 4, first: 15033, last: 15050 },
    { leg: 1, owner: 1572, pages: 1, first: 15047, last: 15050 },
  ],
  walks: [
    fieldLeg(
      'speak-to-gai',
      [101, -7],
      'D36 L9 U3 L1 U13 R1 U5 L2 U5 L2',
      [88, 3],
      'ready',
      's083',
    ),
    fieldLeg('speak-again', [88, 3], 'R1 L1', [88, 3], 'ready', 's083'),
  ],
  freshStep: fieldLeg('resume-trail', [88, 3], 'R1', [89, 3], 'ready', 's083'),
  freshFacing: 'right',
  readStart: fromSegment(outskirts),
  verifyStart: outskirts.verifyStart,
  traceConfig: outskirts.traceConfig,
}
export function runGuide(args = process.argv.slice(2)) {
  return runSuzhouStory({
    ...guide,
    args,
    end: () => guide.end,
    fresh: guide.freshStep,
    scenes: ['s083'],
    maps: [78],
    beats: Array(5).fill(0),
    observation: (engine) => observe(engine, guide),
    async story({ engine, page, walk, control, press, advance }) {
      await unlockCaveAudio(page, engine, 33)
      for (const { leg, pages } of guide.visits) {
        const route = guide.walks[leg]
        await walk(route)
        await control(guide.end)
        await press(engine === 'game' ? 'Space' : 'Enter', 'ask e1572')
        await advance(route.id, pages)
        await control(guide.end)
        // Wait with no held key. The last text-free tick can still show
        // the interaction pose until L35630 resumes its two-beat cycle.
        await page.waitForFunction(
          () => {
            const { frames, worlds } = window.__palacePresentation.read()
            const last = frames.at(-1)
            const actor = worlds[last?.world]?.cast.find((a) => a.id === 'e1572')
            return last?.painted && actor?.facing === 'up' && actor.frame === 6
          },
          undefined,
          { timeout: 1500 },
        )
      }
    },
  })
}
if (directStoryCommand(import.meta.url)) await runGuide()
