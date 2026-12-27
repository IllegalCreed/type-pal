import { fieldLeg, POOL_SOURCES } from './baihe-bridges-route.mjs'
import { hall } from './guiyin-hall.mjs'
import { fromSegment } from './guiyin-hike.mjs'
import { observeStoryBattle } from './story-battle-observation.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'

export const elder = {
  fragment: '062',
  name: 'guiyin-elder',
  entry: 'guiyin-elder',
  start: hall.end,
  end: { scene: 's077', position: [99, 23], facing: 'down' },
  startEvent: hall.endEvent,
  endEvent: 'han-family-departed',
  maps: { ...hall.maps, s077: 'map-024' },
  ranges: [
    [67, 1339, 1356],
    [77, 1486, 1494],
  ],
  walks: [fieldLeg('enter-elder', [103, 24], 'R1', [104, 24], 'dialogue', 's067')],
  freshStep: fieldLeg('leave-bed', [99, 23], 'L1', [98, 23], 'ready', 's077'),
  freshFacing: 'left',
  readStart: fromSegment(hall),
  verifyStart: hall.verifyStart,
  traceConfig: hall.traceConfig,
}

const scenes = Object.keys(elder.maps)
const routeContacts = elder.ranges.flatMap(([, lo, hi], index) =>
  Array.from({ length: hi - lo + 1 }, (_, i) => ({ scene: scenes[index], owner: `e${lo + i}` })),
)

export function runElder(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    ...elder,
    args,
    live,
    end: () => elder.end,
    fresh: elder.freshStep,
    scenes,
    maps: [73, 24],
    extraSources: [
      ...POOL_SOURCES,
      'data/extracted/data/object-magics.json',
      'data/extracted/data/magic.json',
    ],
    observation: (engine) =>
      observeRouteAudio(
        observeStoryBattle(scenes, {
          engine,
          scene: 's067',
          gameScene: 68,
          owner: 'e1342',
          seed: 4,
          visitScenes: scenes,
          watched: routeContacts.map(({ owner }) => owner),
          routeContacts,
          longDialogue: true,
          longGameVisit: true,
        }),
      ),
    beats: Array(1 + 8 + 23 + 14).fill(0),
    async story({ engine, page, report, walk, advance, battle, control }) {
      if (!live) await unlockCaveAudio(page, engine, 19)
      report.before = await readTravelKit(page, engine)
      await walk(elder.walks[0])
      await advance('ambush', 1)
      // L12676 and L41432. Keep the actual party, gear and HP. No victory shortcut.
      await battle(
        ({ turn, selectingPlayerId }) => ({
          turn,
          actorId: selectingPlayerId,
          kind: 'defend',
          targetId: null,
        }),
        'defeat',
      )
      await advance('linger-leaves', 23)
      await advance('treatment', 14, 's077')
      await control(elder.end)
      report.after = await readTravelKit(page, engine)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runElder()
