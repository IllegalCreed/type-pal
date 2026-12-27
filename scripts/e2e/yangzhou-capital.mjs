import assert from 'node:assert/strict'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'
import { rescue } from './yangzhou-rescue.mjs'
import { branch, point, visitAt } from './yangzhou-visits.mjs'

const road = 's107'
const north = {
  track: 36,
  ranges: [
    [109, 2035, 2054, 101],
    [107, 1990, 1994, 102],
  ],
}
const exit = ['leave-inn', 'D10 L25', [164, 55], 2035, road]
export const capital = branch(rescue, {
  ...north,
  fragment: '096',
  name: 'yangzhou-capital',
  endEvent: 'outside-capital',
  end: point(road, 83, 22, 'up'),
  legs: [
    exit,
    ['capital-stairs', 'U2 L35 D17 L21 D2 L23 U35', [83, 31], 1992],
    ['outside-capital', 'U9', [83, 22]],
  ],
  visits: [],
  step: ['D1', [83, 23], 'down'],
})
export const cow = branch(rescue, {
  ...north,
  fragment: '096-cow',
  name: 'yangzhou-cow',
  endEvent: 'back-below-stairs',
  end: point(road, 85, 38, 'down'),
  legs: [
    exit,
    ['face-cow', 'U2 L37 U2', [127, 51], 1994],
    ['cow-stairs', 'D2 R2 D17 L21 D2 L23 U35', [83, 31], 1992],
    ['down-stairs', 'D1', [85, 38], 1993],
  ],
  visits: [
    {
      id: 'cow',
      leg: 1,
      owner: 1994,
      scene: road,
      face: 'up',
      first: 15807,
      last: 15810,
      pages: 1,
    },
  ],
  step: ['D1', [85, 39], 'down'],
})

// Watch both exits and both directions of the stairs. e1991 is forbidden
// even after readback. No hook or source from inside the capital is run.
export function watchRoad(engine, spec) {
  const watched = spec.ranges.flatMap(([, first, last]) =>
    Array.from({ length: last - first + 1 }, (_, i) => `e${first + i}`),
  )
  const contacts = spec.ranges.flatMap(([n, first, last]) =>
    Array.from({ length: last - first + 1 }, (_, i) => ({
      scene: `s${n}`,
      owner: `e${first + i}`,
    })),
  )
  return observeRouteAudio(
    observeSuzhouBattle(engine, Object.keys(spec.maps), 'e1991', watched, contacts, road, {
      longDialogue: true,
    }),
  )
}
function play(spec, args, live) {
  return runSuzhouStory({
    ...spec,
    args,
    live,
    end: () => spec.end,
    fresh: spec.freshStep,
    // Releasing U9 leaves both walkers on the arrival frame for one paint.
    // Wait for their standing images without sending another movement key.
    terminalFrames:
      spec === capital
        ? [
            ['party', 6],
            ['party-member-1', 6],
          ]
        : undefined,
    scenes: Object.keys(spec.maps),
    maps: [101, 102],
    beats: spec.visits.map(() => 0),
    observation: (engine) => watchRoad(engine, spec),
    async story(ctx) {
      const { report, page, engine } = ctx
      if (!live) await unlockCaveAudio(page, engine, 36)
      report.before = await readTravelKit(page, engine)
      for (const [i, leg] of spec.walks.entries()) {
        await ctx.walk(leg)
        await visitAt(ctx, spec, i)
      }
      await ctx.control(spec.end)
      report.after = await readTravelKit(page, engine)
      assert.deepEqual(report.before.party, ['lin-yueru', 'li-xiaoyao'])
      assert.deepEqual(report.after, report.before)
    },
  })
}
export const runCapital = (args = process.argv.slice(2), live) => play(capital, args, live)
export const runCow = (args = process.argv.slice(2), live) => play(cow, args, live)
if (directStoryCommand(import.meta.url)) await runCapital()
