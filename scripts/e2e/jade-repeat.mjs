import { gateObservation } from './jade-gate.mjs'
import { REPEAT_END, REPEAT_LEG, REPEAT_STEP, repeatOptions } from './jade-repeat-route.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'

export async function runJadeRepeat(args = process.argv.slice(2)) {
  return runSuzhouStory({
    args,
    ...repeatOptions,
    end: () => REPEAT_END,
    fresh: REPEAT_STEP,
    scenes: ['s056'],
    maps: [69],
    observation: gateObservation,
    beats: [105],
    async story({ engine, page, walk, control, press, advance }) {
      await unlockCaveAudio(page, engine, 10)
      await walk(REPEAT_LEG)
      await control(REPEAT_END)
      // At the corner of L11764 and L11765 the monk walks past (130,72).
      // Wait for the painted grid point, independent of the clocks on each side.
      await page.waitForFunction(
        () => {
          const { frames, worlds } = window.__palacePresentation.read()
          const monk = worlds[frames.at(-1)?.world]?.cast.find((a) => a.id === 'e939')
          return monk?.position[0] === 928 && monk.position[1] === 1616
        },
        undefined,
        { timeout: 22000 },
      )
      await press(engine === 'game' ? 'Space' : 'Enter', 'ask the same monk again')
      await advance('monk-response', 1)
      await control(REPEAT_END)
      await page.waitForFunction(
        () => {
          const { frames, worlds } = window.__palacePresentation.read()
          const monk = worlds[frames.at(-1)?.world]?.cast.find((a) => a.id === 'e939')
          return monk?.position[0] >= 944 && monk.position[1] <= 1608
        },
        undefined,
        { timeout: 2500 },
      )
    },
  })
}
if (directStoryCommand(import.meta.url)) await runJadeRepeat()
