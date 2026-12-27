import assert from 'node:assert/strict'
import { observe } from './baihe-services.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import { forest } from './yangzhou-forest.mjs'
import { branch, point, visitAt } from './yangzhou-visits.mjs'

const outside = 's109'
const wake = {
  track: 0,
  ranges: [
    [110, 2055, 2070, 126],
    [109, 2035, 2054, 101],
  ],
}
const door = ['inn-exit', 'U1 R10', [95, 38], 2055, outside]
const after = point(outside, 99, 44, 'up')
export const rescue = branch(forest, {
  ...wake,
  fragment: '095',
  name: 'yangzhou-rescue',
  endEvent: 'gai-rescued',
  end: after,
  legs: [door, ['face-gai', 'R4 D7', [99, 45], 2039, outside, 'ready', after]],
  visits: [
    {
      id: 'rescue-gai',
      leg: 1,
      owner: 2039,
      scene: outside,
      face: 'down',
      after,
      first: 17018,
      last: 17103,
      pages: 16,
    },
  ],
  step: ['D1', [99, 45], 'down'],
})
export const corpses = branch(forest, {
  ...wake,
  fragment: '095-corpses',
  name: 'yangzhou-corpses',
  endEvent: 'fallen-miao',
  end: point(outside, 94, 45, 'down'),
  legs: [door, ['face-miao', 'L1 D7', [94, 45], 2041]],
  visits: [
    {
      id: 'fallen-miao',
      leg: 1,
      owner: 2041,
      scene: outside,
      face: 'down',
      first: 17015,
      last: 17017,
      pages: 1,
    },
  ],
  step: ['U1', [94, 44], 'up'],
})

// L16763 stops music. Waiting for track zero before the first move
// would deadlock a standalone load. Track 36 starts on entering s109.
async function wakeAudio(page) {
  await page.evaluate(() => {
    window.addEventListener(
      'pointerdown',
      (e) => window.__defeat.event('cave-audio-gesture', { trusted: e.isTrusted }),
      { capture: true, once: true },
    )
  })
  await page.mouse.click(1, 1)
}

function play(spec, args, live) {
  return runSuzhouStory({
    ...spec,
    args,
    live,
    end: () => spec.end,
    fresh: spec.freshStep,
    scenes: Object.keys(spec.maps),
    maps: [126, 101],
    extraSources: ['data/extracted/data/scene/111.json', 'projects/pal/content/scenes/s111.json'],
    beats: Array(spec.visits[0].pages).fill(0),
    observation: (engine) => observe(engine, spec),
    async story(ctx) {
      const { engine, page, report } = ctx
      if (!live && engine === 'reforge') await wakeAudio(page)
      report.before = await readTravelKit(page, engine)
      for (const [i, leg] of spec.walks.entries()) {
        await ctx.walk(leg)
        await visitAt(ctx, spec, i)
      }
      report.after = await readTravelKit(page, engine)
      assert.deepEqual(report.before.party, ['li-xiaoyao', 'lin-yueru'])
      const party = spec === rescue ? report.before.party.toReversed() : report.before.party
      assert.deepEqual(report.after, { ...report.before, party })
    },
  })
}
export const runRescue = (args = process.argv.slice(2), live) => play(rescue, args, live)
export const runCorpses = (args = process.argv.slice(2), live) => play(corpses, args, live)
if (directStoryCommand(import.meta.url)) await runRescue()
