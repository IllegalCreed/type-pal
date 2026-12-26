import { bridgesObservation } from './baihe-bridges.mjs'
import { SKULL_END, SKULL_ROUTE, SKULL_STEP, skullOptions } from './baihe-skull-route.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
export async function runSkull(args = process.argv.slice(2)) {
  return runSuzhouStory({
    args,
    ...skullOptions,
    end: () => SKULL_END,
    fresh: SKULL_STEP,
    scenes: ['s059'],
    maps: [76],
    observation: bridgesObservation,
    beats: [],
    async story({ page, engine, walk, control, press }) {
      await unlockCaveAudio(page, engine, 83)
      for (const leg of SKULL_ROUTE)
        await walk({ ...leg, pressurePlate: leg.id !== 'approach-skull' })
      for (const prompt of ['collect-two-puppet-worms', 'inspect-the-empty-skull']) {
        await control(SKULL_END)
        await press(engine === 'game' ? 'Space' : 'Enter', prompt)
        // Both original lines are timed notices. No confirmation input.
        for (const visible of [true, false]) {
          const check = await page.waitForFunction(
            (on) => {
              const { frames, dialogues } = window.__palacePresentation.read()
              const lines = dialogues[frames.at(-1)?.dialogue] ?? []
              return lines.some((line) => line.slot === 'narration') === on
            },
            visible,
            { timeout: 3500 },
          )
          await check.dispose()
        }
      }
      await control(SKULL_END)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runSkull()
