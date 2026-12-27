import { fieldLeg } from './baihe-bridges-route.mjs'
import { observe } from './baihe-services.mjs'
import { fromSegment } from './guiyin-hike.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import { arrival } from './yangzhou-arrival.mjs'

export const lodging = {
  fragment: '067',
  name: 'yangzhou-lodging',
  entry: 'yangzhou-lodging',
  start: arrival.end,
  startEvent: arrival.endEvent,
  end: { scene: 's093', position: [58, 9], facing: 'right' },
  endEvent: 'lady-upstairs',
  ranges: [[93, 1723, 1759]],
  maps: { s093: 'map-086' },
  contacts: [['s093', 1730, 1738]],
  visits: [
    { owner: 1740, leg: 0, first: 13733, last: 13766, pages: 8 },
    { owner: 1738, leg: 2, first: 13547, last: 13578, pages: 5 },
  ],
  walks: [
    fieldLeg('innkeeper', [82, 31], 'U2 L1', [81, 29], 'ready', 's093'),
    fieldLeg('upstairs', [81, 29], 'U4 L12 D5 L8', [52, 27], 'ready', 's093'),
    fieldLeg('meet-the-ruffians', [52, 27], 'L1 U3 R2 U7', [53, 17], 'dialogue', 's093'),
    fieldLeg('follow-the-lady', [53, 17], 'R1 U8 R4', [58, 9], 'ready', 's093'),
  ],
  freshStep: fieldLeg('walk-corridor', [58, 9], 'R1', [59, 9], 'ready', 's093'),
  freshFacing: 'right',
  traceConfig: arrival.traceConfig,
  readStart: fromSegment(arrival),
  verifyStart: arrival.verifyStart,
}
export async function runLodging(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    ...lodging,
    args,
    live,
    end: () => lodging.end,
    fresh: lodging.freshStep,
    scenes: ['s093'],
    maps: [86],
    exitActor: 'e1739',
    waitForRemoval: true,
    beats: Array(13).fill(0),
    observation: (engine) => observe(engine, lodging),
    async story({ engine, page, walk, control, press, advance }) {
      if (!live) await unlockCaveAudio(page, engine, 54)
      await walk(lodging.walks[0])
      await control({ scene: 's093', position: [81, 29], facing: 'left' })
      await press(engine === 'game' ? 'Space' : 'Enter', 'ask e1740')
      await advance('rent-room', 8)
      await control({ scene: 's093', position: [81, 29] })
      await walk(lodging.walks[1])
      await walk(lodging.walks[2])
      await advance('ruffians', 5)
      await control({ scene: 's093', position: [53, 17], facing: 'up' })
      await walk(lodging.walks[3])
      // The guest is still returning to her room after control returns.
      await page.waitForFunction(
        (game) =>
          game
            ? window.__tpgs.npcs.find((n) => n.id === 1739)?.sState === 0
            : window.__rfWorld.script.entityState?.s093?.e1739 === 0,
        engine === 'game',
        { timeout: 12000 },
      )
      await control(lodging.end)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runLodging()
