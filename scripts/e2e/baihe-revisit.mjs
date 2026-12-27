import assert from 'node:assert/strict'
import { fieldLeg } from './baihe-bridges-route.mjs'
import { RETURN_END } from './baihe-return-route.mjs'
import { riceSpec } from './baihe-rice.mjs'
import { observe } from './baihe-services.mjs'
import { serviceSources, serviceSpec } from './baihe-services-route.mjs'
import { readChapterThreeCheckpoint } from './chapter-three-checkpoint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'

const arms = serviceSpec('arms')
const rice = riceSpec()
// Reuse the pre-victory counter approaches. Each search is made from the
// original tile, so a hidden but active clerk is observable as well.
const walks = [
  fieldLeg('ask-bridge', RETURN_END.position, 'D2 R1 L1', [69, 11], 'ready', 's049'),
  fieldLeg('return-to-shop', [69, 11], 'D14 R12 U1', [83, 32], 'ready', 's049', 's050'),
  ...arms.walks.slice(1),
  fieldLeg('back-to-aisle', [76, 24], 'D2', [76, 26], 'ready', 's050'),
  ...rice.walks.slice(2),
]
export const revisit = {
  ranges: arms.ranges,
  maps: arms.maps,
  traceConfig: arms.traceConfig,
  verifyStart: arms.verifyStart,
  name: 'baihe-revisit',
  entry: 'baihe-revisit',
  fragment: '052-market',
  start: RETURN_END,
  startEvent: 'after-king',
  endEvent: 'last-counter-empty',
  end: rice.end,
  freshStep: rice.freshStep,
  freshFacing: rice.freshFacing,
  walks,
  contacts: [
    ['s049', 813, 829],
    ['s050', 844, 845, 846, 848],
  ],
  visits: [
    { leg: 0, owner: 813, pages: 4, first: 11061, last: 11075 },
    { leg: 0, owner: 813, pages: 1, first: 11076, last: 11078 },
    { leg: 2, owner: 844, pages: 1, first: 11053, last: 11056 },
    { leg: 2, owner: 844, pages: 1, first: 11057, last: 11060 },
    { leg: 3, owner: 848, pages: 0 },
    { leg: 5, owner: 845, pages: 0 },
    { leg: 6, owner: 846, pages: 0 },
  ],
  readStart: readChapterThreeCheckpoint,
}

// The other surviving owners switched by L12401–L12404. Approach e878
// across the workbench at range two. All doors lead back into the village.
export const residents = {
  ...revisit,
  fragment: '052-residents',
  endEvent: 'household-thanks',
  ranges: [
    [49, 800, 842],
    [51, 870, 883],
  ],
  maps: { s049: 'map-046', s051: 'map-048' },
  traceConfig: 'scripts/e2e/baihe-ingredients.config.mts',
  contacts: [
    ['s049', 811, 807, 805, 804],
    ['s051', 878, 874, 883, 872, 882],
  ],
  walks: [
    fieldLeg('village-news', [69, 9], 'D18 R24 D14 R24 D6 L1', [116, 47], 'ready', 's049'),
    fieldLeg('enter-workshop', [116, 47], 'D6 R14 U5 L1', [80, -23], 'ready', 's049', 's051'),
    fieldLeg('ask-carver', [80, -23], 'L12 U4 L3 D1', [65, -26], 'ready', 's051'),
    fieldLeg('leave-workshop', [65, -26], 'R14 D3 R2', [130, 48], 'ready', 's051', 's049'),
    fieldLeg('enter-east-home', [130, 48], 'D5 L16 U8 L1', [130, 78], 'ready', 's049', 's051'),
    fieldLeg('ask-boaster', [130, 78], 'D1 L16 D6 L5', [109, 85], 'ready', 's051'),
    fieldLeg('leave-east-home', [109, 85], 'R10 U7 R12', [114, 45], 'ready', 's051', 's049'),
    fieldLeg('enter-south-home', [114, 45], 'D11 L7 D6 L5', [88, 47], 'ready', 's049', 's051'),
    fieldLeg('ask-south-home', [88, 47], 'L12 U14 L1', [75, 33], 'ready', 's051'),
  ],
  visits: [
    { leg: 0, owner: 811, pages: 1, first: 11079, last: 11082 },
    { leg: 0, owner: 811, pages: 1, first: 11083, last: 11086 },
    { leg: 2, owner: 878, pages: 1, first: 11101, last: 11104 },
    { leg: 5, owner: 883, pages: 1, first: 11087, last: 11092 },
    { leg: 5, owner: 883, pages: 1, first: 11093, last: 11096 },
    { leg: 8, owner: 882, pages: 1, first: 11097, last: 11100 },
  ],
  end: { scene: 's051', position: [75, 33], facing: 'left' },
  freshFacing: 'right',
  freshStep: fieldLeg('leave-household', [75, 33], 'R1', [76, 33], 'ready', 's051'),
}
export async function runRevisit(args = process.argv.slice(2)) {
  return runHouseholds(
    args[0] === 'residents' ? residents : revisit,
    args[0] === 'residents' ? args.slice(1) : args,
  )
}

export async function runHouseholds(spec, args) {
  return runSuzhouStory({
    ...spec,
    args,
    end: () => spec.end,
    fresh: spec.freshStep,
    scenes: Object.keys(spec.maps),
    maps: Object.values(spec.maps).map((m) => Number(m.slice(4))),
    beats: spec.visits.flatMap(({ pages }) => Array(pages).fill(0)),
    extraSources: serviceSources,
    observation: (engine) => observe(engine, spec),
    async story({ engine, page, report, walk, control, press, advance }) {
      await unlockCaveAudio(page, engine, 55)
      const read = () => readTravelKit(page, engine)
      report.before = await read()
      for (const [index, leg] of spec.walks.entries()) {
        await walk(leg)
        for (const { owner, pages, first } of spec.visits.filter((q) => q.leg === index)) {
          await control(leg.completion)
          await press(engine === 'game' ? 'Space' : 'Enter', `ask e${owner}`)
          if (pages) await advance(`reply-${first}`, pages)
          else {
            const start = await page.evaluate(() => performance.now())
            await page.waitForFunction((t) => performance.now() >= t + 450, start)
          }
          await control(leg.completion)
        }
      }
      report.after = await read()
      assert.deepEqual(report.after, report.before)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runRevisit()
