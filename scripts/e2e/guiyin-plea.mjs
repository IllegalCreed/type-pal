import { fieldLeg } from './baihe-bridges-route.mjs'
import { readBaiheParent } from './baihe-parent.mjs'
import { observe } from './baihe-services.mjs'
import { rescue } from './guiyin-rescue.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'

export const readAfterRescue = (engine, from) =>
  readBaiheParent(engine, from, {
    id: rescue.fragment,
    entry: rescue.entry,
    end: rescue.end,
    read: rescue.readStart,
  })
export const plea = {
  ...rescue,
  fragment: '053-plea',
  name: 'guiyin-plea',
  entry: 'guiyin-plea',
  start: rescue.end,
  startEvent: 'doctor-again',
  endEvent: 'plea-finished',
  ranges: [[53, 903, 922]],
  maps: { s053: 'map-049' },
  contacts: [['s053', 907]],
  visits: [0, 1].map((leg) => ({ leg, owner: 907, pages: 1, first: 10802, last: 10804 })),
  walks: ['return-to-han', 'repeat-visit'].map((id) =>
    fieldLeg(id, rescue.end.position, 'R1 L1', rescue.end.position, 'ready', 's053'),
  ),
  readStart: readAfterRescue,
}

export async function runPlea(args = process.argv.slice(2)) {
  return runSuzhouStory({
    ...plea,
    args,
    end: () => plea.end,
    fresh: plea.freshStep,
    scenes: ['s053'],
    maps: [49],
    beats: [0, 0],
    observation: (engine) => observe(engine, plea),
    async story({ engine, page, walk, control, press, advance }) {
      await unlockCaveAudio(page, engine, 55)
      for (const leg of plea.walks) {
        await walk(leg)
        await control(plea.end)
        await press(engine === 'game' ? 'Space' : 'Enter', 'ask e907')
        await advance('plead-again', 1)
        await control(plea.end)
      }
    },
  })
}
if (directStoryCommand(import.meta.url)) await runPlea()
