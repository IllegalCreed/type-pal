import { child, fresh, leg, stop } from './baihe-child-route.mjs'
import { serviceSources } from './baihe-services-route.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'

const actors = Array.from({ length: 43 }, (_, i) => `e${800 + i}`)
export async function runBaiheChild(args = process.argv.slice(2)) {
  return runSuzhouStory({
    ...child,
    args,
    end: () => stop,
    fresh,
    scenes: ['s049'],
    maps: [46],
    extraSources: serviceSources,
    observation: (e) =>
      observeRouteAudio(
        observeSuzhouBattle(e, ['s049'], 'e810', actors, actors, 's049', { longDialogue: true }),
      ),
    beats: [50],
    exitActor: 'e810',
    waitForRemoval: true,
    async story({ engine, page, walk, press, advance, control, report }) {
      await unlockCaveAudio(page, engine, 12)
      await walk(leg)
      await control(stop)
      const ask = engine === 'game' ? 'Space' : 'Enter'
      await press(ask, 'ask e810')
      await advance('child-warning', 1)
      await control(stop)
      await page.waitForFunction(
        (game) => {
          const state = game
            ? window.__tpgs.npcs.find((n) => n.id === 810)?.sState
            : window.__rfWorld.script.entityState?.s049?.e810
          const { frames, worlds } = window.__palacePresentation.read()
          const f = frames.at(-1)
          return state === 0 && f.painted && !worlds[f.world].cast.some((t) => t.id === 'e810')
        },
        engine === 'game',
        { timeout: 5000 },
      )
      await advance('after-child-exit', 0)
      await press(ask, 'ask empty tile after e810 leaves')
      const after = await page.evaluate(() => performance.now())
      await page.waitForFunction((ms) => performance.now() >= ms + 410, after)
      await control(stop)
      report.probe = { after }
    },
  })
}
if (directStoryCommand(import.meta.url)) await runBaiheChild()
