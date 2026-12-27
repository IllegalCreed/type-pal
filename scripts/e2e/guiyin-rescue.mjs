import { fieldLeg } from './baihe-bridges-route.mjs'
import { RETURN_END } from './baihe-return-route.mjs'
import { observe } from './baihe-services.mjs'
import { readChapterThreeCheckpoint } from './chapter-three-checkpoint.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'

// L10760–10801. Return to the house after L12384. The person to ask is
// the doctor by the table, not the bed or the e907 follow-up at the same tile.
export const rescue = {
  name: 'guiyin-rescue',
  entry: 'guiyin-rescue',
  fragment: '053',
  start: RETURN_END,
  end: { scene: 's053', position: [81, 2], facing: 'left' },
  startEvent: 'return-to-doctor',
  endEvent: 'rescue-agreed',
  ranges: [
    [49, 800, 842],
    [52, 884, 902],
    [53, 903, 922],
  ],
  maps: { s049: 'map-046', s052: 'map-047', s053: 'map-049' },
  contacts: [
    ['s049', 802],
    ['s052', 885],
    ['s053', 906, 907],
  ],
  visits: [{ leg: 2, owner: 906, pages: 7, first: 10760, last: 10801 }],
  walks: [
    fieldLeg(
      'return-courtyard',
      RETURN_END.position,
      'U2 R26 U13',
      [92, 66],
      'ready',
      's049',
      's052',
    ),
    fieldLeg('seek-doctor', [92, 66], 'U42 L13', [95, 15], 'ready', 's052', 's053'),
    fieldLeg('reach-doctor', [95, 15], 'L10 U13 L4', [81, 2], 'ready', 's053'),
  ],
  freshStep: fieldLeg('leave-doctor', [81, 2], 'R1', [82, 2], 'ready', 's053'),
  freshFacing: 'right',
  traceConfig: 'scripts/e2e/baihe-prescription.config.mts',
  readStart: readChapterThreeCheckpoint,
  verifyStart: (engine, trace, bytes) => verifyTempleRestore(engine, trace, JSON.parse(bytes)),
}

export async function runGuiyinRescue(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    ...rescue,
    args,
    live,
    end: () => rescue.end,
    fresh: rescue.freshStep,
    scenes: Object.keys(rescue.maps),
    maps: [46, 47, 49],
    beats: Array(7).fill(0),
    observation: (engine) => observe(engine, rescue),
    async story({ engine, page, report, walk, control, press, advance }) {
      if (!live || live.chapterEntry) await unlockCaveAudio(page, engine, 55)
      report.before = await readTravelKit(page, engine)
      for (const leg of rescue.walks) await walk(leg)
      await control(rescue.end)
      await press(engine === 'game' ? 'Space' : 'Enter', 'ask e906')
      await advance('rescue-mengci', 7)
      await control(rescue.end)
      report.after = await readTravelKit(page, engine)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runGuiyinRescue()
