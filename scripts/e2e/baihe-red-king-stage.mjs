import assert from 'node:assert/strict'
import { stride } from './baihe-bead-party.mjs'
import { waveCycle } from './baihe-pool-clocks.mjs'
import { POOL_BATTLES } from './baihe-pool-route.mjs'
import { poolBackdrop } from './baihe-pool-stage.mjs'
import { kingCommands } from './baihe-red-king-state.mjs'
import { formation } from './jade-gate-party.mjs'
import { asset, compact, foot, hasInk, sprite } from './story-world-frames.mjs'
import { caveBeats, clocks } from './suzhou-cave-party.mjs'
import { caveStage, exposure } from './suzhou-cave-stage.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { directions, sceneActors, windows } from './suzhou-world-draws.mjs'

const gone = new Set(['e983', 'e984', ...POOL_BATTLES.encounters.map(([, n]) => `e${n}`)])
export const afterKing = (id) => !gone.has(id) && id !== 'e1048' && id !== 'e1049'

function formationAtKing(ctx, config, room, turn, reset = false) {
  const { game, terrain } = config
  const trace = reset ? ctx.fresh : ctx.story
  const [step] = ctx.steps.walks[Number(reset)]
  const history = [37, 36, 35].map((x) => ({ pos: foot([x, -18]), dir: 1 }))
  if (reset) history.push({ pos: foot([34, -18]), dir: 1 })
  const actors = Map.groupBy(
    trace.events.filter((q) => q.kind === 'actor'),
    (q) => q.id,
  )
  const gait = stride(clocks(trace, game, caveBeats(trace, game, [])), room)
  let moved = false,
    shift
  for (const { pass, row } of room) {
    const advance = !moved && pass.order >= step.order
    if (advance) {
      moved = true
      history.push({ pos: foot([reset ? 35 : 34, -18]), dir: reset ? 3 : 1 })
    }
    const [positions, rear] = formation(history, terrain[76], pass, game, actors)
    const turned = reset || pass.order > turn.order
    const frame = gait.advance(pass.order, advance ? step : undefined)
    const pose = turned && !reset ? 0 : frame
    const crew = ['party', 'party-member-1', 'party-member-2'].map((id) => sprite(row, id))
    assert.deepEqual(
      crew.map((a) => [a.asset, a.position, a.facing, a.frame]),
      [turned ? 3 : 1, rear, rear].map((dir, i) => [
        [2, 3, 7][i],
        positions[i],
        directions[dir],
        dir * 3 + pose,
      ]),
      `king formation ${row.id}`,
    )
    if (advance) shift = gait.record(pass, row.id, step, crew)
  }
  assert(shift)
  return { shift, receipt: gait.receipt }
}

function ascent(ctx, room, game, { rise, poses, gone: remove }, actors) {
  const actor = actors.get('e1049')
  const frames = []
  for (const v of room) {
    if (v.pass.order < rise.order || v.pass.order > remove.order) continue
    const index = poses.filter((p) => p.order < v.pass.order).length
    assert(checkPose(v, game, 'e1049', [actor.x, actor.y], actor.direction, index))
    if (index === frames.length) frames.push({ id: v.row.id, atMs: v.row.atMs })
  }
  assert.equal(frames.length, 6, 'missing submitted king pose')
  const talking = room.find((v) => hasInk(v.row)).row
  const times = [...frames, talking].map((q) => q.atMs - frames[0].atMs)
  for (const [i, ms] of [0, 300, 700, 1100, 1500, 1900, 2200].entries())
    assert(Math.abs(times[i] - ms) < 100, `king ascent ${i} at ${times[i]}`)
  assert(talking.id <= ctx.r.pages[0].readyFrame)
  return { times, frames }
}

export function kingStage(ctx, source, notice) {
  const { r, rows, story, fresh, reloaded } = ctx
  const game = r.engine === 'game'
  const config = { ...source, story, game, report: r, partyLayer: () => 6 }
  const sources = sceneActors(source.scenes)
  const actors = sources.get('s059')
  const changes = kingCommands(ctx, source)
  const active = (id, _row, pass) => {
    if (id === 'e1048') return pass.order < changes.retreat.order
    if (id === 'e1049') return pass.order > changes.rise.order && pass.order < changes.gone.order
    return !gone.has(id)
  }
  const visits = [['s059', 'day']]
  const field = rows.filter((f) => !f.effects.battle)
  assert.deepEqual(compact(rows.map((f) => f.effects.battle)), [false, true, false])
  for (const f of [...field, ...reloaded]) {
    assert(f.lit && !f.black && !f.fading && !f.backdropBlack && !f.cinematic, `king world ${f.id}`)
    if (f.effects.dither == null) exposure(f, game)
    else {
      assert.equal(f.effects.wave, 2)
      if (game) assert.deepEqual([f.effects.paletteNumber, f.effects.nightPalette], [0, false])
      else assert.deepEqual(f.effects.tint, [255, 255, 255])
    }
  }
  assert(!reloaded.some(hasInk))
  const stage = caveStage(config, story, windows(field, visits), sources, active)
  const room = stage.rooms[0]
  const orders = new Map(room.map((v) => [v.row, v.pass]))
  const alive = (id, row) => active(id, row, orders.get(row))
  const progress = poolBackdrop(config, actors, story, room, alive, [
    { id: 'e1048', turn: changes.retreat.order },
  ])
  const rising = ascent(ctx, room, game, changes, actors)
  const reset = fresh
    ? caveStage(config, fresh, windows(reloaded, visits), sources, afterKing).rooms[0]
    : null
  const reload = fresh ? poolBackdrop(config, actors, fresh, reset, afterKing, []) : null
  const poses = [formationAtKing(ctx, config, room, changes.turn)]
  if (fresh) poses.push(formationAtKing(ctx, config, reset, changes.turn, true))
  const music = [26, -26, 44, 2, 26, 30]
  const intro = r.mode === 'continuous' ? [] : game ? [4, -4, 83] : [83]
  const tracks = ctx.recording.events.filter((e) => e.kind.startsWith('music-'))
  assert.deepEqual(
    tracks.map((e) => [e.kind, e.track, e.context]),
    [...intro, ...music].map((n) => [n < 0 ? 'music-stop' : 'music-start', Math.abs(n), 'running']),
  )
  for (const f of field)
    assert.equal(
      asset(f.effects.music),
      f.id >= notice.clear ? 30 : f.id >= rising.frames[0].id ? 26 : 83,
      `king music ${f.id}`,
    )
  for (const f of reloaded) assert.equal(asset(f.effects.music), 30)
  const waves = waveCycle(rows),
    reloadWaves = waveCycle(reloaded)
  assert(waves > 0)
  return {
    music,
    formation: poses.map((p) => p.shift),
    cast: {
      progress,
      reload,
      rising,
      waves,
      reloadWaves,
      visible: stage.visible,
      overlays: stage.overlays,
      strides: poses.map((p) => p.receipt),
    },
  }
}
