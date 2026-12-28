import assert from 'node:assert/strict'
import { stride, trackFormation } from './baihe-bead-party.mjs'
import { forestCast } from './capital-forest-cast.mjs'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { asset, sprite } from './story-world-frames.mjs'
import { caveBeats, clocks } from './suzhou-cave-party.mjs'
import { caveStage, exposure } from './suzhou-cave-stage.mjs'
import { checkInteractiveWaits } from './suzhou-dialogue-ink.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { changeRows, compact, leader, pixel, sceneActors } from './suzhou-world-draws.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

const label = 21678
function cast(ctx, source, before, after, ambush) {
  const { story, fresh, rows, reloaded, r } = ctx
  const game = r.engine === 'game',
    sources = sceneActors(source.scenes)
  const config = { ...source, game, story, report: r }
  const active = (id, q) => (id === 'e2347' ? ambush.has(q) : id === 'e2352' ? false : undefined)
  const { rooms } = caveStage(
    { ...config, submissions: rows },
    story,
    [[...before, ...after]],
    sources,
    active,
  )
  const restored = fresh ? caveStage(config, fresh, [reloaded], sources, active).rooms : []
  return { rooms, restored, config, hunt: forestCast(ctx, source, { rooms, restored, ambush }) }
}
// L21684 is a scripted step. After the drop, the first free Reforge RAF
// settles that step even if it lands before the next 100 ms field tick.
function landing(gait, trace, room, note) {
  const released = trace.events.find((e) => e.kind === 'control' && e.state && e.atMs >= note.atMs)
  assert(released && !released.before)
  const stop = trace.causes.find(
    (e) => e.order > released.order && e.phase === 'cadence' && !e.frozen,
  )
  const frames = room.filter((v) => v.pass.order > released.order)
  assert(frames.length && (!stop || frames[0].pass.order < stop.order))
  if (frames.length === 1) return gait
  assert(stop && stop.order < frames[1].pass.order)
  const settled = trace.events.find(
    (e) => e.order > stop.order && e.kind === 'actor' && e.id === 'party',
  )
  assert(settled && settled.order < frames[1].pass.order && settled.before.walking)
  assert.deepEqual(settled.state, { ...settled.before, walking: false })
  return {
    ...gait,
    advance(order, movement) {
      const foot = gait.advance(order, movement)
      if (order < stop.order) return foot
      assert(!movement)
      return 0
    },
  }
}

function path(ctx, stage, note) {
  const game = stage.config.game
  const traces = [ctx.story, ctx.fresh].filter(Boolean)
  assert.deepEqual(
    ctx.steps.walks.map((a) => a.length),
    traces.map(() => 1),
  )
  return trackFormation(ctx, stage, (i) => {
    const trace = traces[i]
    const room = (i ? stage.restored : stage.rooms)[0]
    const clock = clocks(trace, game, caveBeats(trace, game, []))
    const move = ctx.steps.walks[i][0]
    const remaining = [1, 2, 3, 4].map((k) => ({ pos: [608 + 8 * k, 800 + 4 * k], dir: 1, label }))
    const positions = i
      ? [
          [624, 808],
          [632, 812],
          [640, 816],
        ]
      : [
          [656, 824],
          [640, 816],
          [624, 808],
        ]
    const gait = stride(clock, room)
    return {
      origin: positions.at(-1),
      initial: [positions.at(-1), i ? [640, 816] : [672, 832]],
      dir: 1,
      partySprites: [7, 2],
      trail: positions.map((pos) => ({ dir: 1, pos })),
      path: [
        { order: move.order, pos: pixel(move.to, game), dir: i ? 2 : 1 },
        ...(i ? [] : remaining),
      ],
      gait: game || i ? gait : landing(gait, trace, room, note),
    }
  })
}

const drop = [2, 4, 8, 12, 16, 18, 18, 18]
function plunge(source, before, cue) {
  const { commands } = source
  assert.deepEqual(
    commands.slice(21663, 21671).map((o) => [o.opcode, ...o.operands]),
    drop.map((y) => [125, 65535, 0, y]),
  )
  assert.equal(commands[21671].op, 'end')
  for (const i of [21678, 21680, 21682, 21684])
    assert.deepEqual([commands[i].opcode, ...commands[i].operands], [110, 8, 4, 0])
  assert.deepEqual(
    [21677, 21679, 21681, 21683, 21685].map((i) => [commands[i].opcode, ...commands[i].operands]),
    [4, 0, 0, 0, 2].map((n) => [9, n, 0, 0]),
  )
  const samples = before.filter((q) => sprite(q, 'e2347'))
  const heads = changeRows(samples, (q) => sprite(q, 'e2347').position)
  const expected = [688]
  for (const step of drop) expected.push(expected.at(-1) + step)
  const spiderPath = expected.map((y, i) => {
    const n = Math.min(4, Math.max(0, i - 3))
    return [
      [576, y],
      [608 + n * 8, 800 + n * 4],
    ]
  })
  const pair = (q) => [sprite(q, 'e2347').position, leader(q).position]
  assert.deepEqual(compact(samples, pair), spiderPath)
  assert.equal(heads.length, 9)
  for (const [i, q] of heads.entries()) {
    assert(Math.abs(q.atMs - cue.atMs - 100 * i) < 90, `spider beat ${i} on frame ${q.id}`)
    assert(!q.slots.length && !q.marks.length)
  }
  assert.equal(samples.at(-1).id - samples[0].id + 1, samples.length)
  assert.equal(samples.at(-1).id, before.at(-1).id)
  const say = samples.find((q) => q.slots.length)
  assert(Math.abs(say.atMs - cue.atMs - 900) < 100)
  return { spiderPath, ambush: new Set(samples) }
}

// L42830 is drawn on the battle surface. Game finishes after the scroll,
// Reforge ends the battle first and retains that surface for the drop script.
function rewardFrames(rows, game, note, events, first) {
  const start = rows.findIndex((q) => q.atMs >= note.atMs)
  assert(start > first)
  for (const q of rows.slice(first, start)) {
    assert(q.effects.battle && !q.black && !q.fading && !q.cinematic)
    assert(!q.slots.length && !q.marks.length && !q.dialogueWait)
  }
  const end = rows.findIndex((q, i) => i >= start && q.lit)
  assert(end > start)
  const close = events.find((e) => e.kind === (game ? 'battle-finished' : 'defeated-script-end'))
  const tag = rows[start]
  assert(tag.atMs - note.atMs < 50)
  assert(Math.abs(close.atMs - tag.atMs - 1400) < 75)
  assert(rows[end - 1].atMs <= close.atMs && close.atMs <= rows[end].atMs)
  for (const q of rows.slice(start, end)) {
    assert.equal(q.effects.battle, game)
    assert(!q.black && !q.fading && !q.cinematic && !q.world && !q.dialogueWait)
    assert.equal(q.pixels, tag.pixels)
    assert.deepEqual(q.slots, [
      {
        slot: 'narration',
        speaker: null,
        portrait: null,
        portraitLayout: false,
        lines: [note.text],
        ...(!game && { ids: ['dlg.13349'] }),
      },
    ])
    assert.deepEqual(q.marks, [['text', note.text, 112, 50]])
  }
  return rows.slice(end)
}

export function ambush(ctx, source, before, entry, run, note) {
  const { rows, recording, r, story, fresh, reloaded } = ctx
  const game = r.engine === 'game'
  if (!game) for (const t of [story, fresh].filter(Boolean)) verifyWorldCadence(t)
  const events = recording.events
  const after = rewardFrames(rows, game, note, events, before.length)
  assert(before.length && after.length)
  const cue = events.find((e) => e.kind === 'sfx-request' && e.asset === 182)
  assert(before.at(-1).atMs <= entry.atMs)
  const ops = events.filter((e) => e.kind === 'script-op')
  if (game) {
    assert.deepEqual(
      ops.map((q) => q.ip),
      Array.from({ length: 20 }, (_, i) => 21672 + i),
    )
    const falls = story.causes.filter((e) => e.phase === 'auto-step' && e.actor === 2347)
    assert.deepEqual(
      falls.map((e) => e.occurrence.ip),
      Array.from({ length: 9 }, (_, i) => 21663 + i),
    )
  } else {
    const start = ops.filter((e) => e.op === 'startBattle')
    assert.equal(start.length, 1)
    const bound = source.definitions.s139.entities.find((e) => e.id === 'e2346').behaviors.trigger
      .default.flow.stages[0]
    assert.deepEqual(start[0].path, ['initial', bound.body.length - 1])
    checkInteractiveWaits(story, [[run, Array(9).fill(1)]])
  }
  for (const q of [...before, ...after, ...reloaded]) {
    assert(q.lit && !q.fading && !q.backdropBlack)
    assert.equal(asset(q.effects.music), 36)
    exposure(q, game)
    assert.equal(dialogueCursorIssue(q, q.marks), null)
  }
  for (const q of [...after, ...reloaded])
    assert(!q.slots.length && !q.marks.length && !q.dialogueWait)
  const { spiderPath, ambush } = plunge(source, before, cue)
  const stage = cast(ctx, source, before, after, ambush)
  for (const v of stage.rooms[0])
    if (ambush.has(v.row)) checkPose(v, game, 'e2347', sprite(v.row, 'e2347').position, 0, 0)
  const { all: formation, strides } = path(ctx, stage, note)
  return { formation, spiderPath, strides, hunt: stage.hunt }
}
