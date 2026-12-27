import assert from 'node:assert/strict'
import { fieldLeg } from './baihe-bridges-route.mjs'
import { observe } from './baihe-services.mjs'
import { fromSegment } from './guiyin-hike.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'

export const point = (scene, col, row, facing) => ({ scene, position: [col, row], facing })
export const askKey = (engine) => (engine === 'game' ? 'Space' : 'Enter')

// A visit always starts at a real verified parent. Keep the leg positions
// separate from the post-dialogue landing, including a guard's forced retreat.
export function branch(
  previous,
  { fragment, name, endEvent, ranges, legs, visits, end, step, track = 54, standing = {} },
) {
  const maps = Object.fromEntries(
    ranges.map(([s, , , k]) => [
      `s${String(s).padStart(3, '0')}`,
      `map-${String(k).padStart(3, '0')}`,
    ]),
  )
  const walks = []
  const contacts = new Map()
  let at = previous.end
  for (const [id, moves, position, owner, dest = at.scene, mode = 'ready', after] of legs) {
    assert(maps[at.scene] && maps[dest] && /^[UDLR]\d+( [UDLR]\d+)*$/u.test(moves))
    const leg = fieldLeg(id, at.position, moves, position, mode, at.scene, dest)
    if (Object.hasOwn(standing, id)) leg.standingPhase = standing[id]
    walks.push(leg)
    const add = (scene, id) => {
      if (!contacts.has(scene)) contacts.set(scene, new Set())
      contacts.get(scene).add(id)
    }
    if (owner) add(at.scene, owner)
    for (const v of visits.filter((v) => v.leg === walks.length - 1)) {
      assert.equal(v.scene, dest)
      add(dest, v.owner)
    }
    at = after ?? leg.completion
  }
  assert.deepEqual([at.scene, at.position], [end.scene, end.position])
  const [key, target, freshFacing] = step
  return {
    fragment,
    name,
    entry: name,
    start: previous.end,
    startEvent: previous.endEvent,
    end,
    endEvent,
    ranges: ranges.map((row) => row.slice(0, 3)),
    maps,
    track,
    visits,
    walks,
    contacts: [...contacts].map(([scene, ids]) => [scene, ...ids]),
    freshStep: fieldLeg(`${endEvent}-readback`, end.position, key, target, 'ready', end.scene),
    freshFacing,
    traceConfig: previous.traceConfig,
    readStart: fromSegment(previous),
    verifyStart: previous.verifyStart,
  }
}

// Resolve each page via the native playback reader and preserve a separate
// action identity for every search. No automatic script or NPC is invoked here.
export async function visitAt(ctx, spec, index) {
  const { engine, control, press, advance } = ctx
  const { completion } = spec.walks[index]
  for (const v of spec.visits.filter((v) => v.leg === index)) {
    if (!v.touch) {
      await control({ ...completion, facing: v.face })
      await press(askKey(engine), `ask e${v.owner}`)
    }
    await advance(v.id, v.pages, v.scene)
    await control(v.after ?? { ...completion, facing: v.face })
    // A search or a final save can preempt the released actor’s idle draw.
    if (v.returnFrame !== undefined) {
      await ctx.page.waitForFunction(
        ([id, frame]) => {
          const { frames, worlds } = window.__palacePresentation.read()
          const last = frames.at(-1)
          return (
            last?.painted && worlds[last.world]?.cast.some((a) => a.id === id && a.frame === frame)
          )
        },
        [`e${v.returnActor ?? v.owner}`, v.returnFrame],
        { timeout: 2500 },
      )
    }
  }
}

export function playVisits(spec, args, live, { playLeg, beforeLeg, afterLeg, check } = {}) {
  return runSuzhouStory({
    ...spec,
    args,
    live,
    end: () => spec.end,
    fresh: spec.freshStep,
    scenes: Object.keys(spec.maps),
    maps: [...new Set(Object.values(spec.maps).map((m) => Number(m.slice(4))))],
    beats: Array(spec.visits.reduce((n, v) => n + v.pages, 0)).fill(0),
    observation: (engine) => observe(engine, spec),
    async story(ctx) {
      const { engine, page, report, walk } = ctx
      if (!live) await unlockCaveAudio(page, engine, spec.track)
      report.before = await readTravelKit(page, engine)
      for (const [i, leg] of spec.walks.entries()) {
        await beforeLeg?.(ctx, i)
        await walk(leg)
        if (!playLeg || !(await playLeg(ctx, i))) await visitAt(ctx, spec, i)
        await afterLeg?.(ctx, i)
      }
      report.after = await readTravelKit(page, engine)
      if (check) check(report)
      else assert.deepEqual(report.after, report.before)
    },
  })
}
