import assert from 'node:assert/strict'
import { POOL_SOURCES } from './baihe-bridges-route.mjs'
import { watchTrail } from './guiyin-hike.mjs'
import { patrolLeg } from './mountain-departure.mjs'
import { mountainFights } from './mountain-fights.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { crossEncounters, unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import { branch, visitAt } from './yangzhou-visits.mjs'

export function trailWithVisits(previous, plan) {
  const segment = branch(previous, plan)
  const fights = mountainFights(plan.n)
  return {
    ...segment,
    fights,
    patrol: plan.patrol,
    ranges: segment.ranges.map(([s, lo, hi]) => [`s${s}`, lo, hi, segment.maps[`s${s}`]]),
    gates: plan.gates ?? [],
    priorFields: plan.priorFields ?? [],
  }
}

export async function playFieldStory(spec, args, live, turn) {
  return runSuzhouStory({
    ...spec,
    args,
    live,
    end: () => spec.end,
    fresh: spec.freshStep,
    scenes: Object.keys(spec.maps),
    maps: Object.values(spec.maps).map((m) => Number(m.slice(4))),
    extraSources: POOL_SOURCES,
    beats: Array(spec.visits.reduce((n, v) => n + v.pages, 0)).fill(0),
    observation: (engine) => watchTrail(spec, engine),
    async story(ctx) {
      const { engine, page, report } = ctx
      if (!live) await unlockCaveAudio(page, engine, spec.track)
      report.before = await readTravelKit(page, engine)
      assert.deepEqual(report.before.party, spec.fights.roles)
      const all = []
      for (const [index, leg] of spec.walks.entries()) {
        // The settlement cursor restarts per call. Preserve the original leg
        // and its menu receipt when a later conversation starts another walk.
        await crossEncounters(ctx, [index === 0 ? patrolLeg(ctx, leg, spec.patrol) : leg])
        all.push(...report.encounters)
        report.encounters = all
        if (!turn || !(await turn(ctx, index))) await visitAt(ctx, spec, index)
      }
      report.after = await readTravelKit(page, engine)
      assert.deepEqual(report.after.party, spec.fights.roles)
    },
  })
}
