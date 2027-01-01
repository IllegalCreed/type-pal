import assert from 'node:assert/strict'
import { watchCapital } from './capital-quay.mjs'
import { bough } from './miao-bough.mjs'
import { offer } from './miao-offering.mjs'
import { canopyRange } from './miao-treetops.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { installTravelDrawWitness, readTravelKit } from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import { branch } from './yangzhou-visits.mjs'

export const noTarget = {
  ...branch(bough, {
    fragment: '168-no-target',
    name: 'miao-no-target',
    endEvent: 'banana-kept',
    ranges: [canopyRange],
    track: 70,
    legs: [],
    visits: [],
    end: bough.end,
    step: ['D1', [116, 8], 'down'],
  }),
  extraSources: ['data/extracted/data/items.json'],
  entry: 'miao-no-target',
}

if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  assert.equal(id, noTarget.fragment)
  await runSuzhouStory({
    ...noTarget,
    args,
    end: () => noTarget.end,
    fresh: noTarget.freshStep,
    scenes: ['s192'],
    maps: [151],
    observation: (engine) => `${watchCapital(engine, noTarget)};(${installTravelDrawWitness})()`,
    beats: [],
    async story(ctx) {
      const { report, page, engine, control, advance } = ctx
      await unlockCaveAudio(page, engine, noTarget.track)
      report.before = await readTravelKit(page, engine)
      assert.equal(report.before.inventory['291'], 1)
      await advance('no-target', 0, 's192')
      await control(noTarget.start)
      await offer(ctx, '291', 'use banana away from both monkeys')
      await page.waitForFunction(
        () => {
          const { frames, dialogues } = window.__palacePresentation.read()
          return (
            frames.some((f) =>
              dialogues[f.dialogue]?.some((s) => s.lines.join('') === '无任何效果'),
            ) && !dialogues[frames.at(-1).dialogue]?.length
          )
        },
        undefined,
        { timeout: 5500 },
      )
      await control(noTarget.end)
      report.after = await readTravelKit(page, engine)
      assert.deepEqual(report.after, report.before)
    },
  })
}
