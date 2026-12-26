import { guards } from './baihe-guards-route.mjs'
import { serviceSources } from './baihe-services-route.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'

const contacts = [
  ['s057', 944, 944],
  ['s054', 923, 930],
  ['s055', 931, 935],
].flatMap(([scene, from, to]) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ scene, owner: `e${from + i}` })),
)
const scenes = Object.keys(guards.maps)
export async function runBaiheGuards(args = process.argv.slice(2)) {
  return runSuzhouStory({
    ...guards,
    args,
    end: () => guards.end,
    fresh: guards.freshStep,
    scenes,
    maps: [125, 59, 60],
    extraSources: serviceSources,
    observation: (e) =>
      observeRouteAudio(
        observeSuzhouBattle(
          e,
          scenes,
          'e935',
          contacts.map((q) => q.owner),
          contacts,
          's055',
          { longDialogue: true },
        ),
      ),
    beats: [665, 695, 730, 760],
    async story({ engine, page, walk, press, advance, control }) {
      await unlockCaveAudio(page, engine)
      for (const leg of guards.walks.slice(0, 3)) {
        await walk(leg)
      }
      await advance('stop-at-guard', 1)
      await control(guards.walks[2].completion)
      const ask = engine === 'game' ? 'Space' : 'Enter'
      for (const [leg, person, count] of [
        [guards.walks[3], 935, 1],
        [guards.walks[4], 934, 2],
      ]) {
        await walk(leg)
        for (let i = 0; i < count; i++) {
          await control(leg.completion)
          await press(ask, `ask e${person}`)
          await advance(`reply-${person}-${i}`, 1)
          await control(leg.completion)
        }
      }
    },
  })
}
if (directStoryCommand(import.meta.url)) await runBaiheGuards()
