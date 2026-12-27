import { fieldLeg, POOL_SOURCES } from './baihe-bridges-route.mjs'
import { guards } from './baihe-guards-route.mjs'
import { readBaiheParent } from './baihe-parent.mjs'
import { fork } from './guiyin-fork.mjs'
import { outpostVictoryObserver, winOutpostGuard } from './jade-abbot-guard.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'

export const outpost = {
  name: 'guiyin-outpost',
  entry: 'guiyin-outpost',
  fragment: '055',
  start: fork.end,
  end: { scene: 's055', position: [105, 85], facing: 'left' },
  startEvent: 'hunting-ground',
  endEvent: 'guards-defeated',
  maps: { s055: 'map-060' },
  walks: [guards.walks[2]],
  freshStep: fieldLeg('pass-guards', [105, 85], 'L1', [104, 85], 'ready', 's055'),
  freshFacing: 'left',
  readStart: (engine, from) =>
    readBaiheParent(engine, from, {
      id: fork.fragment,
      entry: fork.entry,
      read: fork.readStart,
      end: fork.end,
    }),
  verifyStart: fork.verifyStart,
  traceConfig: fork.traceConfig,
}
const sentries = ['e931', 'e932', 'e933', 'e934', 'e935']
export async function runOutpost(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    ...outpost,
    args,
    live,
    end: () => outpost.end,
    fresh: outpost.freshStep,
    scenes: ['s055'],
    maps: [60],
    extraSources: POOL_SOURCES,
    observation: (engine) =>
      observeRouteAudio(
        [
          observeSuzhouBattle(engine, ['s055'], 'e935', sentries, sentries, 's055', {
            longDialogue: true,
          }),
          outpostVictoryObserver(engine),
        ].join(';'),
      ),
    quickVictory: winOutpostGuard,
    beats: Array(5).fill(0),
    async story({ walk, engine, report, page, advance, battle }) {
      if (report.mode !== 'continuous') await unlockCaveAudio(page, engine, 78)
      await walk(outpost.walks[0])
      await advance('demand-mengci', 5)
      await battle()
    },
  })
}
if (directStoryCommand(import.meta.url)) await runOutpost()
