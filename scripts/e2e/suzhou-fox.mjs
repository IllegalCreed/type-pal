import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { FOX_END, FOX_ROUTE, FOX_STEP, foxPlan, readFoxStart } from './suzhou-fox-route.mjs'
import { GUARDIAN_END } from './suzhou-guardian-route.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'

const scenes = ['s041', 's047']
export function foxObservation(engine) {
  const objects = (first, n) => Array.from({ length: n }, (_, i) => `e${first + i}`)
  return observeRouteAudio(
    observeSuzhouBattle(
      engine,
      scenes,
      'e760',
      [...objects(670, 16), ...objects(757, 32)],
      [
        'e670',
        'e671',
        ...[760, 761, 770, 771, 772, 773].map((n) => ({ scene: 's047', owner: `e${n}` })),
      ],
      's047',
      { longDialogue: true },
    ),
  )
}

export async function runSuzhouFox(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '035',
    name: 'suzhou-fox',
    start: GUARDIAN_END,
    end: () => FOX_END,
    fresh: FOX_STEP,
    freshFacing: 'left',
    startEvent: 'guardian-defeated-control',
    endEvent: 'fox-defeated-control',
    terminalFrames: [
      ['party', 9],
      ['party-member-1', 9],
    ],
    scenes,
    maps: [131, 43],
    extraSources: [
      'data/extracted/data/enemy-pos.json',
      'data/extracted/data/level-up-exp.json',
      'data/extracted/data/level-up-magic.json',
      'projects/pal/content/actors.json',
      'projects/pal/content/battle-sprites.json',
    ],
    observation: foxObservation,
    beats: [
      17, 200, 289, 311, 350, 386, 406, 437, 455, 477, 495, 521, 540, 1150, 1170, 1190, 1212, 1230,
      1268, 1285,
    ],
    traceConfig: 'scripts/e2e/suzhou-fox.config.mts',
    readStart: readFoxStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    async story({ report, walk, advance, battle, page, engine, control, press }) {
      const [inspect, gate, ...den] = FOX_ROUTE
      const [maids, fox] = den.slice(-2)
      if (report.mode !== 'continuous') await unlockCaveAudio(page, engine)
      await walk(inspect)
      await press(engine === 'game' ? 'Space' : 'Enter', 'inspect the fallen guardian')
      await advance('fallen-guardian', 1)
      await control(inspect.completion)
      await walk(gate)
      for (const approach of den.slice(0, -2)) await walk(approach)
      // Let both corridor runners finish their authored escape before leaving.
      // Neither dialogue confirmation nor the walk to the boss may advance them.
      await page.waitForFunction(
        (game) => {
          const { actors } = window.__readErrandStatus().final
          return ['e772', 'e773'].every((id) => {
            const actor = actors[id]
            return game
              ? actor?.triggerMode === 2
              : actor?.behavior?.triggerActivation?.value?.on === 'interact'
          })
        },
        engine === 'game',
        { timeout: 8000 },
      )
      await walk(maids)
      await advance('maid-plea', 1)
      await control(maids.completion)
      await walk(fox)
      await advance('fox-challenge', 11)
      await battle(foxPlan)
      // The item strip closes itself. The first confirmation belongs to Lin.
      await advance('rescue-agreement', 7)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runSuzhouFox()
