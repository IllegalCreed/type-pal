import assert from 'node:assert/strict'
import { POOL_SOURCES } from './baihe-bridges-route.mjs'
import { forest } from './capital-forest.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { rewardObserver, winRewardBattle } from './story-reward-battle.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const scene = 's139'
const landing = point(scene, 71, 31, 'left')
const encounter = {
  party: ['lin-yueru', 'li-xiaoyao'],
  roster: [[498, 2450]],
  contact: [scene, 'e2346', [69, 31, 0]],
  entry: 21672,
  team: 43,
  field: 11,
  music: 39,
  won: 21691,
  hooks: [[0, 0, 42828]],
}
export const spider = {
  // The final stride can release control before either idle frame is drawn.
  terminalFrames: [
    ['party', 3],
    ['party-member-1', 3],
  ],
  pages: 2,
  ...branch(forest, {
    fragment: '119',
    name: 'capital-spider',
    endEvent: 'after-spider-ambush',
    track: 36,
    ranges: [[139, 2344, 2370, 129]],
    legs: [['spider-ambush', 'L1', [69, 31], 2346, scene, 'dialogue', landing]],
    visits: [],
    end: landing,
    step: ['U1', [71, 30], 'up'],
  }),
  extraSources: [...POOL_SOURCES, 'data/extracted/data/battle-sprite/enemy/99.rle'],
}
export function watchSpider(engine) {
  const ids = Array.from({ length: 27 }, (_, i) => `e${2344 + i}`)
  const battle = observeSuzhouBattle(engine, [scene], 'e2346', ids, ids, scene, {
    longDialogue: true,
  })
  return observeRouteAudio([battle, rewardObserver(engine, encounter)].join(';'))
}
export function runSpider(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    ...spider,
    args,
    live,
    end: () => spider.end,
    fresh: spider.freshStep,
    scenes: [scene],
    maps: [129],
    observation: watchSpider,
    quickVictory: (ctx) => winRewardBattle(ctx, encounter),
    beats: [0, 0],
    async story({ report, engine, page, walk, advance, battle, control }) {
      if (!live) await unlockCaveAudio(page, engine, 36)
      report.before = await readTravelKit(page, engine)
      await walk(spider.walks[0])
      await advance('watch-out', 2)
      await battle()
      await control(spider.end)
      report.after = await readTravelKit(page, engine)
      assert.equal(report.after.inventory['152'], (report.before.inventory['152'] ?? 0) + 1)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runSpider()
