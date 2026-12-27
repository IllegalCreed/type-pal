import { fieldLeg } from './baihe-bridges-route.mjs'
import { observe } from './baihe-services.mjs'
import { fromSegment } from './guiyin-hike.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import { lodging } from './yangzhou-lodging.mjs'

export const night = {
  fragment: '068',
  name: 'yangzhou-night',
  entry: 'yangzhou-night',
  start: lodging.end,
  startEvent: lodging.endEvent,
  end: { scene: 's097', position: [46, 13], facing: 'down' },
  endEvent: 'awakened-by-alarm',
  ranges: [
    [93, 1723, 1759],
    [97, 1779, 1787],
  ],
  maps: { s093: 'map-086', s097: 'map-090' },
  contacts: [
    ['s093', 1749, 1727],
    ['s097', 1785],
  ],
  visits: [{ owner: 1785, leg: 1, scene: 's097', first: 13606, last: 13732, pages: 11 }],
  walks: [
    fieldLeg('last-room', [58, 9], 'R24 U1', [82, 8], 'ready', 's093'),
    fieldLeg('enter-room', [82, 8], 'U2', [40, 10], 'dialogue', 's093', 's097'),
  ],
  freshStep: fieldLeg('leave-desk', [46, 13], 'L1', [45, 13], 'ready', 's097'),
  freshFacing: 'left',
  traceConfig: lodging.traceConfig,
  readStart: fromSegment(lodging),
  verifyStart: lodging.verifyStart,
}
export async function runNight(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    ...night,
    args,
    live,
    end: () => night.end,
    fresh: night.freshStep,
    scenes: Object.keys(night.maps),
    maps: [86, 90],
    beats: Array(11).fill(0),
    observation: (engine) => observe(engine, night),
    async story({ engine, page, walk, control, press, advance, report }) {
      if (!live) await unlockCaveAudio(page, engine, 54)
      report.before = await readTravelKit(page, engine)
      await walk(night.walks[0])
      const at = { scene: 's093', position: [82, 8], facing: 'up' }
      await control(at)
      await press(engine === 'game' ? 'Space' : 'Enter', 'open e1749')
      await control(at)
      await walk(night.walks[1])
      await advance('wake-at-night', 11, 's097')
      await control(night.end)
      report.after = await readTravelKit(page, engine)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runNight()
