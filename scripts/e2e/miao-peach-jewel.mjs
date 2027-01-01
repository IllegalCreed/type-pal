import assert from 'node:assert/strict'
import { watchCapital } from './capital-quay.mjs'
import { offer } from './miao-offering.mjs'
import { installTravelDrawWitness, readTravelKit } from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import { branch } from './yangzhou-visits.mjs'

// An inventory command, not a movement leg, transfers control to the
// next map. Keep the readback step bound to the destination map.
export function jewel(parent, entry, fragment, name, track, ranges, end, step, item, pages) {
  const spec = branch(parent, {
    fragment,
    name: `miao-${name}`,
    endEvent: `after-${name}`,
    track,
    ranges,
    legs: [],
    visits: [],
    end: parent.end,
    step,
  })
  return {
    ...spec,
    end,
    entry,
    pages,
    jewel: item,
    extraSources: ['data/extracted/data/items.json'],
    freshStep: {
      ...spec.freshStep,
      start: end.position,
      scene: end.scene,
      completion: { ...spec.freshStep.completion, scene: end.scene },
    },
  }
}
export const reason = (item) => `use ${item} in the native use panel`
export function useJewel(spec, args, live) {
  return runSuzhouStory({
    ...spec,
    args,
    live,
    end: () => spec.end,
    fresh: spec.freshStep,
    scenes: Object.keys(spec.maps),
    maps: Object.values(spec.maps).map((m) => Number(m.slice(4))),
    observation: (engine) => `${watchCapital(engine, spec)};(${installTravelDrawWitness})()`,
    beats: Array(spec.pages).fill(0),
    async story(ctx) {
      const { engine, page, report, advance, control } = ctx
      if (!live || live.chapterEntry) await unlockCaveAudio(page, engine, spec.track)
      report.before = await readTravelKit(page, engine)
      assert.equal(report.before.inventory[spec.jewel], 1)
      await advance(spec.name, 0, spec.start.scene)
      await control(spec.start)
      await offer(ctx, spec.jewel, reason(spec.jewel))
      if (spec.pages) await advance(spec.name, spec.pages, spec.end.scene)
      await control(spec.end)
      report.after = await readTravelKit(page, engine)
      assert.deepEqual(report.after, report.before)
    },
  })
}
