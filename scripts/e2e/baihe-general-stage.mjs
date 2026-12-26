import assert from 'node:assert/strict'
import { stride, trackFormation } from './baihe-bead-party.mjs'
import { CRYPT_END } from './baihe-crypt-route.mjs'
import { generalPool } from './baihe-general-pool.mjs'
import { generalQuake } from './baihe-general-quake.mjs'
import { GENERAL_END, GENERAL_SCENES } from './baihe-general-route.mjs'
import { checkPassageChase } from './baihe-passage-hunt.mjs'
import { savedBridges } from './baihe-pool-bridges.mjs'
import { poolClocks, waveCycle } from './baihe-pool-clocks.mjs'
import { batches, tombRank, tombSidestep } from './baihe-tomb-chase.mjs'
import { auditWake } from './baihe-tomb-doors.mjs'
import { asset, compact, foot, hasInk } from './story-world-frames.mjs'
import { caveBeats, clocks } from './suzhou-cave-party.mjs'
import { caveStage, exposure } from './suzhou-cave-stage.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { sceneActors } from './suzhou-world-draws.mjs'

function visibility(sources, trace, game) {
  const prior = suzhouEntry(trace, game).payload
  const active = new Map()
  for (const [scene, actors] of sources)
    for (const [id, a] of actors) {
      const live = game
        ? prior.gs.allEventObjects[a.id].sState > 0
        : prior.world.entityLifecycles[scene]?.[id]?.phase !== 'despawned' &&
          (prior.world.script.entityState[scene]?.[id] ?? a.sState) > 0
      active.set(id, live)
    }
  const operations = trace.causes.flatMap((c) => {
    if (c.phase !== 'command') return []
    if (game) {
      if (c.command?.opcode !== 73) return []
      if (
        c.ip === 12159 &&
        trace.causes.some((q) => q.ip === 12159 && q.phase === 'command' && q.order > c.order)
      )
        return []
      const [n, state] = c.command.operands
      return [{ id: `e${n === 0 || n === 65535 ? c.actor : n - 1}`, state, order: c.order }]
    }
    const v = c.occurrence.command.command
    return v?.kind === 'setEntityState'
      ? [{ id: v.target.entity, state: v.state, order: c.order }]
      : []
  })
  const changes = Map.groupBy(operations, (o) => o.id)
  return (id, _row, pass) => {
    const op = changes.get(id)?.findLast((o) => o.order < pass.order)
    return op ? op.state > 0 : active.get(id)
  }
}
function field(source, ctx, trace, parts) {
  const game = ctx.r.engine === 'game'
  const sources = sceneActors(source.scenes),
    active = visibility(sources, trace, game)
  const config = {
    ...source,
    game,
    trace,
    fights: [],
    report: ctx.r,
    partyLayer: (q) => (q.world.scene === 's059' ? 6 : 0),
  }
  const { rooms, visible, overlays } = caveStage(config, trace, parts, sources, active)
  const pool = rooms.at(-1)
  const actors = sources.get('s059')
  const cycles = poolClocks(config, pool, actors, active)
  const waves = waveCycle(pool.map((v) => v.row))
  for (const [id, a] of actors) {
    if (a.autoLabel || a.id < 985) continue
    for (const v of pool)
      if (active(id, v.row, v.pass))
        checkPose(v, game, id, [a.x, a.y], a.direction, a.spriteNum === 298 ? 4 : a.currentFrameNum)
  }
  return { config, sources, active, rooms, stats: { visible, overlays, waves, cycles } }
}
function team(ctx, source, tomb, restored, game) {
  const rooms = [tomb]
  return trackFormation(ctx, { config: { ...source, game }, rooms, restored }, (i) => {
    const dir = i ? 0 : 2
    const trace = i ? ctx.fresh : ctx.story
    const room = i ? restored[0] : tomb
    const gait = stride(clocks(trace, game, caveBeats(trace, game, [])), room)
    const origin = i ? foot(GENERAL_END.position) : foot(CRYPT_END.position)
    const trail = i ? [{ pos: origin, dir }] : [6, 5, 4].map((n) => ({ pos: foot([34, n]), dir }))
    const step = ctx.steps.walks[i][0]
    return {
      gait,
      dir,
      origin,
      trail,
      path: [{ order: step.order, pos: i ? [1744, 1800] : [496, 296], dir }],
      ...(!i && { initial: [origin, [432, 328], [464, 328]] }),
    }
  })
}
function tombPursuit(config, tomb, sources, active) {
  const { trace, game } = config
  return checkPassageChase(
    {
      ...config,
      scriptedObjects: true,
      scriptTicks: game ? batches(trace, game) : caveBeats(trace, game, []),
      rank: game ? undefined : tombRank,
      detour: game ? undefined : tombSidestep,
    },
    [tomb],
    sources,
    (id) => active(id, tomb[0].row, tomb[0].pass),
  )
}
// The recorder may see free field ticks before the driver's standing
// marker. Derive every pursuer's frame from the preceding checkpoint,
// terrain and native cadence, using the same clock as the tomb itself.
export function tombEntryFrames(head, report, trace, source) {
  assert(head.every((row) => row.world.scene === CRYPT_END.scene))
  const game = report.engine === 'game'
  const sources = sceneActors(source.scenes)
  const active = visibility(sources, trace, game)
  const frames = new Map(head.map((row) => [row.id, new Map()]))
  const config = {
    ...source,
    game,
    trace,
    report,
    fights: [],
    onChasePose(index, id, frame) {
      const poses = frames.get(index)
      assert(!poses.has(id))
      poses.set(id, frame)
    },
  }
  const {
    rooms: [tomb],
  } = caveStage(config, trace, [head], sources, active)
  tombPursuit(config, tomb, sources, active)
  return frames
}
function entrance(stage) {
  const {
    config,
    sources,
    active,
    rooms: [tomb],
  } = stage
  const { trace, game, commands } = config
  const initial = suzhouEntry(trace, game).payload
  const living = tomb.filter((v) => active('e1302', v.row, v.pass))
  const wake = auditWake(trace, living, commands, game)
  for (const v of tomb) {
    exposure(v.row, game)
    assert(v.row.lit && !v.row.fading && !v.row.backdropBlack)
    if (!active('e1302', v.row, v.pass)) assert(!hasInk(v.row))
    for (const [id, a] of sources.get('s065')) {
      if (a.autoLabel || id === 'e1302' || !active(id, v.row, v.pass)) continue
      const frame = game
        ? initial.gs.allEventObjects[a.id].scriptedFrame
        : (initial.sceneRuntime.s065?.entities[id]?.fixedFrame ?? a.currentFrameNum)
      checkPose(v, game, id, [a.x, a.y], a.direction, frame)
    }
  }
  const path = tombPursuit(config, tomb, sources, active)
  return { path, wake }
}
export function generalStage(ctx, source) {
  const { rows, reloaded, fresh, save, story } = ctx
  const parts = GENERAL_SCENES.map((s) =>
    rows.filter((q) => q.painted && !q.effects.battle && q.world?.scene === s),
  )
  assert.deepEqual(
    compact(rows.filter((q) => q.painted && !q.effects.battle).map((q) => q.world.scene)),
    GENERAL_SCENES,
  )
  const stage = field(source, ctx, story, parts)
  const { game } = stage.config
  const refresh = fresh ? field(source, ctx, fresh, [reloaded]) : null
  const formation = team(ctx, source, stage.rooms[0], refresh?.rooms ?? [], game)
  const arrival = entrance(stage)
  const quake = generalQuake(stage, ctx.film)
  const landing = generalPool(stage)
  if (save) savedBridges(source, save, false)
  for (const row of reloaded) {
    exposure(row, game)
    assert(row.lit && !hasInk(row) && !row.fading && !row.backdropBlack)
    assert.equal(asset(row.effects.music), 83)
  }
  return { formation, arrival, quake, landing, stats: stage.stats, refresh: refresh?.stats }
}
