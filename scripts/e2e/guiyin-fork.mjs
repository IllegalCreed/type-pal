import { fieldLeg, POOL_SOURCES } from './baihe-bridges-route.mjs'
import { readAfterRescue } from './guiyin-plea.mjs'
import { rescue } from './guiyin-rescue.mjs'
import { ROAD } from './jade-gate-route.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { caveVictoryObserver, crossEncounters, unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'

export const fork = {
  fragment: '054',
  entry: 'guiyin-fork',
  name: 'guiyin-fork',
  start: rescue.end,
  end: { scene: 's055', position: [147, 39], facing: 'down' },
  startEvent: 'rescue-agreed',
  endEvent: 'hunting-ground',
  maps: { s053: 'map-049', s052: 'map-047', s049: 'map-046', s054: 'map-059', s055: 'map-060' },
  walks: [
    fieldLeg('leave-clinic', [81, 2], 'R4 D12 R11', [80, 24], 'ready', 's053', 's052'),
    fieldLeg('leave-courtyard', [80, 24], 'R1 D4 R11 D39', [95, -5], 'ready', 's052', 's049'),
    fieldLeg('cross-empty-bridge', [95, -5], 'D12 L27 D2 L8', [133, 79], 'ready', 's049', 's054'),
    fieldLeg(
      'southwest-road',
      [133, 79],
      'L4 D11 L22 U5 L3 U14 L3 U6 L13 D9',
      [147, 39],
      'ready',
      's054',
      's055',
    ),
  ],
  freshFacing: 'down',
  freshStep: fieldLeg('walk-south', [147, 39], 'D1', [147, 40], 'ready', 's055'),
  readStart: readAfterRescue,
  verifyStart: rescue.verifyStart,
  traceConfig: 'scripts/e2e/guiyin.config.mts',
}
export async function runGuiyinFork(args = process.argv.slice(2), live) {
  const watched = [
    [800, 842],
    [884, 935],
  ].flatMap(([lo, hi]) => Array.from({ length: hi - lo + 1 }, (_, i) => `e${lo + i}`))
  const scenes = Object.keys(fork.maps)
  const contacts = ['e903', 'e884', 'e801', 'e925'].map((owner, i) => ({ scene: scenes[i], owner }))
  return runSuzhouStory({
    ...fork,
    args,
    live,
    end: () => fork.end,
    fresh: fork.freshStep,
    scenes,
    maps: [49, 47, 46, 59, 60],
    extraSources: POOL_SOURCES,
    beats: [],
    observation: (engine) =>
      [
        observeRouteAudio(
          observeSuzhouBattle(engine, scenes, 'e928', watched, contacts, 's054', {
            longDialogue: true,
          }),
        ),
        caveVictoryObserver(engine, ROAD),
      ].join(';'),
    async story(context) {
      if (context.report.mode !== 'continuous')
        await unlockCaveAudio(context.page, context.engine, 55)
      return crossEncounters(context, fork.walks)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runGuiyinFork()
