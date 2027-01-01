import assert from 'node:assert/strict'
import { encounterFiles } from './capital-encounter.mjs'
import { watchTrail } from './guiyin-hike.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { crossEncounters, unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import { spriteFiles } from './tower-fights.mjs'
import { branch, point } from './yangzhou-visits.mjs'

// Keep physical contact cells and the cells where the script releases the
// party separate. A hole may pan the camera and force several strides before
// accepting the next directional input. Only the first leg is player input.
export function march(parent, entry, fragment, name, range, track, fights, segments, face, step) {
  const scene = parent.end.scene
  const legs = segments.map(([owner, input, foot, release], i) => [
    owner ? `cross-${owner}` : `walk-${i + 1}`,
    input,
    release ?? foot,
    owner,
  ])
  const end = point(scene, ...legs.at(-1)[2], face)
  return {
    ...branch(parent, {
      fragment,
      name: `miao-${name}`,
      endEvent: `after-${name}`,
      ranges: [range],
      visits: [],
      legs,
      end,
      step,
      track,
    }),
    entry,
    segments,
    fights,
    extraSources: [...encounterFiles, ...spriteFiles(fights.encounters)],
  }
}
export function runMarch(spec, args, live) {
  return runSuzhouStory({
    ...spec,
    args,
    live,
    end: () => spec.end,
    fresh: spec.freshStep,
    scenes: Object.keys(spec.maps),
    maps: Object.values(spec.maps).map((m) => Number(m.slice(4))),
    observation: (engine) =>
      watchTrail({ ...spec, ranges: spec.ranges.map(([id, a, b]) => [`s${id}`, a, b]) }, engine),
    beats: [],
    async story(ctx) {
      const { report, page, engine } = ctx
      if (!live || live.chapterEntry) await unlockCaveAudio(page, engine, spec.track)
      report.before = await readTravelKit(page, engine)
      await crossEncounters(
        {
          ...ctx,
          async walk(leg, phase, battles) {
            if (!leg.landingContact) return ctx.walk(leg, phase, battles)
            // This contact owns an interval between holds. Leave the keyboard
            // up until the previously named enemy has retired and control is back.
            await ctx.walk(leg, phase)
            await page.waitForFunction(
              (id) => window.__readErrandStatus().final?.actors?.[id]?.visible === false,
              leg.landingContact,
              { timeout: 20000, polling: 120 },
            )
            assert.deepEqual(
              battles.map((b) => b.id),
              [leg.landingContact],
            )
            await ctx.control(leg.completion)
          },
        },
        spec.walks,
      )
      await ctx.control(spec.end)
      report.after = await readTravelKit(page, engine)
      assert.deepEqual(report.after.party, report.before.party)
      assert.deepEqual(report.after.weapon, report.before.weapon)
    },
  })
}
