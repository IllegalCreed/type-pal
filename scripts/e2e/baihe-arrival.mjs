import { BAIHE_END, BAIHE_ROUTE, BAIHE_STEP, readBaiheStart } from './baihe-arrival-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { GATE_END } from './suzhou-gate-route.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'

const scenes = ['s048', 's049']
export function baiheObservation(engine) {
  const watched = Array.from({ length: 54 }, (_, i) => `e${789 + i}`)
  return observeRouteAudio(observeSuzhouBattle(engine, scenes, 'e789', watched, ['e789']))
}
export async function runBaiheArrival(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '037',
    name: 'baihe-arrival',
    start: GATE_END,
    end: () => BAIHE_END,
    fresh: BAIHE_STEP,
    freshFacing: 'up',
    startEvent: 'forest-farewell-control',
    endEvent: 'baihe-village-control',
    scenes,
    maps: [45, 46],
    observation: baiheObservation,
    beats: [],
    traceConfig: 'scripts/e2e/baihe-arrival.config.mts',
    readStart: readBaiheStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    async story({ walk, page, engine, report }) {
      if (engine === 'reforge' && report.mode !== 'continuous') {
        await page.mouse.click(1, 1)
        await page.waitForFunction(
          () =>
            window.__defeat
              .trace()
              .events.some(
                (e) => e.kind === 'music-start' && e.track === 12 && e.context === 'running',
              ),
          undefined,
          { timeout: 4000 },
        )
      }
      await walk(BAIHE_ROUTE[0])
    },
  })
}
if (directStoryCommand(import.meta.url)) await runBaiheArrival()
