import { observe } from './baihe-services.mjs'
import { fromSegment } from './guiyin-hike.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import {
  bagObserver,
  bagReturned,
  bagSources,
  merchantExitStep,
  merchantWalks,
  visitMerchant,
} from './yangzhou-bag.mjs'
import { pickup } from './yangzhou-pickup.mjs'

export const delivery = {
  fragment: '074',
  name: 'yangzhou-delivery',
  entry: 'yangzhou-delivery',
  start: pickup.end,
  startEvent: pickup.endEvent,
  end: bagReturned,
  endEvent: 'merchant-reports-missing-gourd',
  maps: { s093: 'map-086', s097: 'map-090' },
  ranges: [
    [93, 1723, 1759],
    [97, 1779, 1787],
  ],
  walks: merchantWalks,
  freshStep: merchantExitStep,
  freshFacing: 'down',
  contacts: [
    ['s093', 1730, 1751, 1728],
    ['s097', 1782],
  ],
  visits: [{ owner: 1782, leg: 3, scene: 's097', first: 14063, last: 14126, pages: 11 }],
  readStart: fromSegment(pickup),
  verifyStart: pickup.verifyStart,
  traceConfig: 'scripts/e2e/yangzhou-delivery.config.mts',
}
export function runDelivery(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    ...delivery,
    args,
    live,
    end: () => delivery.end,
    fresh: delivery.freshStep,
    scenes: Object.keys(delivery.maps),
    maps: [86, 90],
    beats: Array(11).fill(0),
    extraSources: bagSources,
    observation: (engine) => bagObserver(observe(engine, delivery)),
    async story(ctx) {
      if (!live) await unlockCaveAudio(ctx.page, ctx.engine, 54)
      ctx.report.before = await readTravelKit(ctx.page, ctx.engine)
      await visitMerchant(ctx)
      ctx.report.after = await readTravelKit(ctx.page, ctx.engine)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runDelivery()
