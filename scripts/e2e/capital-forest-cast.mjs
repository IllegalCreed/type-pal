import assert from 'node:assert/strict'
import { checkPassageChase } from './baihe-passage-hunt.mjs'
import { batches, tombRank, tombSidestep } from './baihe-tomb-chase.mjs'
import { caveBeats } from './suzhou-cave-party.mjs'
import { caveStage } from './suzhou-cave-stage.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { sceneActors } from './suzhou-world-draws.mjs'

const scene = 's139'
// The only non-directional pursuer is the two-frame tree sprite. Its clock
// continues even outside the viewport. e2347 belongs to the ambush, not
// the chase pool.
const stripFrames = new Map([[60, 2]])
export function forestCast(ctx, source, stage = {}) {
  const game = ctx.r.engine === 'game'
  const sources = sceneActors({ [scene]: source.scenes[scene] })
  const actors = sources.get(scene)
  const config = { ...source, game, report: ctx.r, story: ctx.story, stripFrames }
  const summaries = []
  for (const [trace, frames, rooms, fights] of [
    [ctx.story, ctx.rows, stage.rooms, stage.fights ?? []],
    [ctx.fresh, ctx.reloaded, stage.restored, []],
  ]) {
    if (!trace) continue
    const entry = suzhouEntry(trace, game).payload
    const entered = (id) =>
      game
        ? entry.gs.allEventObjects[actors.get(id).id].sState > 0
        : entry.world.entityLifecycles[scene]?.[id]?.phase !== 'despawned'
    const active = (id, row) =>
      id === 'e2347'
        ? Boolean(stage.ambush?.has(row))
        : entered(id) && !fights.some((f) => f.id === id && row.id > f.before)
    const visits = rooms
      ? rooms.filter((a) => a[0].pass.scene === scene)
      : caveStage(
          { ...config, submissions: frames },
          trace,
          [frames.filter((q) => q.world?.scene === scene && !q.effects.battle)],
          sources,
          active,
        ).rooms
    assert.equal(visits.length, 1)
    for (const view of visits[0]) {
      for (const [id, a] of actors) {
        if (a.id >= 2358) checkPose(view, game, id, [a.x, a.y], a.direction, a.currentFrameNum)
        if (!active(id, view.row))
          assert(!view.pass.actors.get(id).visible && !view.row.cast.some((c) => c.id === id))
      }
    }
    const scriptTicks = game ? batches(trace, true) : caveBeats(trace, false, fights)
    const hunt = checkPassageChase(
      {
        ...config,
        trace,
        fights,
        scriptTicks,
        scriptedObjects: true,
        detour: game ? undefined : tombSidestep,
        rank: game ? undefined : tombRank,
      },
      visits,
      sources,
      (id, row) => id !== 'e2347' && active(id, row),
    )
    summaries.push(hunt[scene])
  }
  return summaries
}
