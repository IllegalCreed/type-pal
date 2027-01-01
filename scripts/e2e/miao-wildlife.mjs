import assert from 'node:assert/strict'
import {
  expiredReveals,
  forestHunt,
  partyRelease,
  releaseBeforePark,
} from './miao-field-gestures.mjs'
import { idleTimers, reforgeIdle } from './miao-wildlife-auto.mjs'
import { checkWildlifeSource, gameIdle } from './miao-wildlife-game.mjs'
import { actorRenderPasses, admitsEventSprite } from './native-actor-passes.mjs'
import { displayRows } from './story-world-frames.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { pixel } from './suzhou-world-draws.mjs'

const scene = 's192'
const ids = ['e3298', 'e3299', 'e3300', 'e3301', 'e3302', 'e3303', 'e3304']

// The two birds and two monkeys can finish a native step between the
// parked paint and the first resumed paint. Bind its starting pose to
// that last paint. The full idle program and its rolls are checked below.
export function forestBoundary(head, report, story, source, _pool, tail, inspected) {
  const game = report.engine === 'game'
  const result = new Map()
  const entry = report.frameResume && suzhouEntry(story, game)
  const history = entry && displayRows(entry.previousPresentation)
  const parked = history?.at(-1)
  if (parked) partyRelease(head, parked, story, game, entry, result, source.commands)
  releaseBeforePark(tail, report, story, result)
  for (const rows of [head, tail]) {
    if (rows[0].world.scene !== scene) continue
    let prior = rows === head && parked
    let lower = -1
    for (const row of rows) {
      const pass = story.worldRenders.findLast((p) => p.atMs <= row.atMs)
      assert(pass.scene === scene && pass.order >= lower)
      if (prior) {
        const actions = story.causes.filter(
          (q) =>
            q.scene === scene &&
            q.sceneVisit === pass.sceneVisit &&
            q.order > lower &&
            q.order < pass.order,
        )
        const frames = result.get(row.id) ?? new Map()
        for (const pose of prior.cast) {
          if (!ids.slice(0, 4).includes(pose.id)) continue
          frames.set(pose.id, forestFrame(pose, actions, game))
        }
        result.set(row.id, frames)
      }
      prior = row
      lower = pass.order
    }
  }
  if (parked) forestHunt(head, parked, source, story, report, entry.payload, result)
  if (!game) {
    if (parked) expiredReveals(history, head[0], entry.previousTrace, story, source, report, result)
    for (const row of tail.slice(1))
      expiredReveals(inspected.slice(0, row.id), row, story, story, source, report, result)
  }
  return result
}

function forestFrame({ id, frame, position, facing }, actions, game) {
  const bird = id === 'e3298' || id === 'e3299'
  let index = frame
  for (const q of actions) {
    if (game) {
      if (q.phase !== 'auto-step' || `e${q.actor}` !== id) continue
      const { before, after, occurrence } = q
      assert.deepEqual([before.position, before.facing, before.frame], [position, facing, index])
      assert.deepEqual([after.position, after.facing], [position, facing])
      if (bird) {
        assert.equal(occurrence.ip, 35627)
        index = (index + 1) % 4
      } else if (occurrence.command.opcode === 20) {
        assert([36606, 36608, 36611].includes(occurrence.ip))
        index = occurrence.command.operands[0]
      }
      assert.equal(after.frame, index)
    } else {
      if (q.phase !== 'leaf-completed' || q.occurrence?.self?.entity !== id) continue
      assert.equal(q.occurrence.timing, 'auto')
      const op = q.occurrence.command.command
      if (op.kind === 'wait') continue
      assert.deepEqual(op.target, { scene, entity: id })
      if (bird) {
        assert.equal(op.kind, 'animEntity')
        index = (index + 1) % 4
      } else if (op.kind === 'setEntityFacing') assert.equal(op.facing, facing)
      else {
        assert.equal(op.kind, 'setEntityFrame')
        index = op.frame
      }
    }
  }
  return index
}

function roster(src) {
  checkWildlifeSource(src.commands)
  return ids.map((id, i) => {
    const actor = src.scenes[scene].eventObjects.find((a) => `e${a.id}` === id)
    const def = src.definitions[scene].entities.find((e) => e.id === id)
    const { col, row, height } = def.pos
    const page = def.pages?.find((p) => p.id === def.initialPage)
    const label = i < 2 ? 'L_35627' : i < 4 ? 'L_36606' : i === 4 ? undefined : 'L_26111'
    assert.deepEqual(
      [actor.spriteNum, actor.autoLabel, actor.sState, actor.direction, actor.currentFrameNum],
      [i < 2 ? 501 : 447, label, i < 2 ? 1 : i < 4 ? 2 : 0, 0, 0],
    )
    assert.deepEqual(
      [def.sprite, def.zBias, !!def.hidden, page?.auto, pixel([col, row, height], false)],
      [
        `sprite-${actor.spriteNum}`,
        actor.sLayer,
        !actor.sState,
        label ? 'default' : undefined,
        [actor.x, actor.y],
      ],
    )
    return { actor, def, id }
  })
}

// The encounter comparator takes this actor at its first real trigger.
// A command addressed to a different actor must not suppress this idle clock.
function handoff(records, game, { id, actor }) {
  const start = records.find((q) => {
    if (game && q.phase === 'command' && q.channel === 'trigger') {
      if (q.actor === actor.id) return true
      return [0x24, 0x49].includes(q.command.opcode) && q.command.operands[0] === actor.id + 1
    }
    if (game) return false
    if (q.phase === 'run-started' && q.timing === 'interactive' && q.author?.channel === 'trigger')
      return q.author.entity === id
    if (q.phase !== 'command' || q.occurrence.timing === 'auto') return false
    const command = q.occurrence.command.command
    return (
      command?.target?.scene === scene &&
      command.target.entity === id &&
      ['setEntityState', 'selectEntityBehavior', 'takeEntity'].includes(command.kind)
    )
  })
  return start?.order ?? Infinity
}

function nativeViews(trace, submitted) {
  const map = new Map(
    trace.worldRenders
      .filter((r) => r.scene === scene)
      .map((r) => [r.renderId, { ...r, actors: new Map(), rows: [] }]),
  )
  for (const [n, e] of actorRenderPasses(trace)) {
    if (e.scene !== scene || !ids.includes(e.id)) continue
    const pass = map.get(n)
    assert(pass && pass.sceneVisit === e.sceneVisit && !pass.actors.has(e.id))
    pass.actors.set(e.id, e.state)
  }
  for (const room of submitted.rooms)
    for (const { pass, row } of room) {
      if (pass.scene !== scene) continue
      const actual = map.get(pass.renderId)
      assert.equal(actual.order, pass.order)
      actual.rows.push(row)
    }
  assert(
    [...map.values()].some((p) => p.rows.length),
    'missing s192 presentation',
  )
  return [...map.values()]
}

function renders({ actor, id }, game, passes, updates, until) {
  const point = [actor.x, actor.y]
  const [w, h] = actor.spriteNum === 501 ? [132, 86] : [42, 35]
  const rect = [actor.x - Math.floor(w / 2), actor.y + 7 - h, w, h]
  const seen = new Set()
  let i = 0,
    native = 0,
    drawn = 0,
    lit = 0,
    visible = 0
  for (const p of passes) {
    if (p.order >= until) break
    while (updates[i + 1]?.order < p.order) i++
    const f = updates[i].frame
    const a = p.actors.get(id)
    const audit = `${id} native ${p.renderId}`
    const active = actor.sState > 0
    const draw = active && admitsEventSprite(rect, p.view.camera)
    assert(a, audit)
    assert.deepEqual([pixel(a.position, game), a.facing, a.visible], [point, 'down', active], audit)
    assert.deepEqual(a.geometry?.worldRect, active ? rect : undefined, audit)
    assert.deepEqual(
      [a.drawStatus, a.frameSource, a.frame],
      [draw ? 'drawn' : 'not-drawn', draw ? 'drawn' : 'none', draw ? f : null],
      audit,
    )
    native++
    if (draw) {
      assert.equal(a.assetId, game ? actor.spriteNum : `sprite-${actor.spriteNum}`, audit)
      assert(Number.isInteger(a.drawOrder))
      drawn++
    } else {
      assert.equal(a.drawOrder, null)
      if (active && !game) {
        const c = a.viewportCull
        assert.deepEqual(
          [c.frame, c.position, c.facing, c.assetId],
          [f, a.position, 'down', `sprite-${actor.spriteNum}`],
          audit,
        )
      }
    }
    for (const row of p.rows) {
      const paints = row.cast.filter((c) => c.id === id)
      // PAL admits at +11, but blits at +7. A draw may finish entirely
      // above the top edge. Require both the native draw and exact crop.
      const onScreen =
        draw && rect[0] + w > row.world.camera[0] && rect[1] + h > row.world.camera[1]
      assert.equal(paints.length, onScreen ? 1 : 0, `${audit} submission ${row.id}`)
      lit++
      if (onScreen) {
        const [s] = paints
        assert.deepEqual(
          [s.asset, s.frame, s.position, s.facing, s.rect, s.drawOrder],
          [actor.spriteNum, f, point, 'down', rect, a.drawOrder],
          audit,
        )
        seen.add(f)
        visible++
      }
    }
  }
  return { native, drawn, lit, visible, frames: [...seen] }
}

// After a successful handoff the previous default loop cannot re-arm,
// even off camera or across a fresh restore.
function departed(records, entry, passes, game, id) {
  const n = Number(id.slice(1))
  const saved = entry.payload
  const a = saved.gs?.allEventObjects[n]
  const w = saved.world?.script
  const off = game ? a.sState === 0 : w.entityState[scene]?.[id] === 0
  if (!off) return false
  const bird = n === 3298 || n === 3299
  if (game) {
    assert.deepEqual(
      [a.triggerMode, a.autoLabel, a.autoCursor, a.sVanishTime],
      bird ? [0, 'L_25194', { ip: 25206 }, 0] : [0, undefined, undefined, 0],
    )
    assert(!records.some((q) => q.phase === 'command' && q.actor === n))
  } else {
    const flags = w.behaviors.entities[scene][id]
    assert.deepEqual(
      [flags.auto?.selection, flags.triggerActivation],
      [bird ? { kind: 'use', value: 'legacy-002' } : { kind: 'disabled' }, { kind: 'disabled' }],
    )
    const auto = saved.sceneRuntime[scene].automatic[id]
    if (bird) {
      const cursor = { behavior: 'legacy-002', at: { kind: 'completed' } }
      assert.deepEqual(auto, { cursor })
      assert.deepEqual(flags.auto.cursor, cursor)
    } else assert(!auto)
    assert(!records.some((q) => q.occurrence?.self?.entity === id))
  }
  for (const pass of passes) {
    const state = pass.actors.get(id)
    assert.deepEqual([state.visible, state.drawStatus, state.drawOrder], [false, 'not-drawn', null])
    assert(!pass.rows.some((q) => q.cast.some((a) => a.id === id)))
  }
  return true
}

// L26063 changes the blocker to a visible, passable statue. The other
// three actors finish their own automatic programs at the same world point.
// Enforce this on every following pass and after leaving and returning.
function afterGift({ actor, id }, entry, records, game) {
  if (actor.id < 3301) return
  const { gs, world, sceneRuntime } = entry.payload
  const data = world?.script
  if ((game ? gs.allEventObjects[3301].sState : data.entityState[scene]?.e3301) !== 1) return
  const host = actor.id === 3301
  const x = host ? 736 : 608,
    y = host ? 656 : 720,
    frame = host ? 15 : 0
  if (game) {
    const e = gs.allEventObjects[actor.id]
    assert.deepEqual(
      [
        e.x,
        e.y,
        e.sState,
        e.triggerMode,
        e.sVanishTime,
        e.scriptedFrame,
        e.autoLabel,
        e.autoCursor,
      ],
      [
        x,
        y,
        Number(host),
        0,
        0,
        frame,
        host ? undefined : 'L_26111',
        host ? undefined : { ip: 26125 },
      ],
    )
    if (host) assert.equal(e.triggerLabel, 'L_26062')
    assert(!records.some((q) => q.phase === 'command' && q.actor === actor.id))
  } else {
    const runtime = sceneRuntime[scene]
    const flags = data.behaviors.entities[scene][id]
    assert.equal(data.entityState[scene][id], Number(host))
    if (host) {
      assert.deepEqual(
        [flags.auto.selection, flags.triggerActivation],
        [{ kind: 'disabled' }, { kind: 'disabled' }],
      )
      assert.equal(flags.trigger.selection.value, 'c8-ace628880e93')
      assert.equal(runtime.entities[id].fixedFrame, frame)
      assert(!runtime.automatic[id])
    } else {
      assert.deepEqual(data.entityPos[scene][id], { col: 64, row: 26, height: 0 })
      const cursor = {
        behavior: id === 'e3302' ? 'c8-a3ab3a119e22' : 'default',
        at: { kind: 'completed' },
      }
      assert.deepEqual(flags.auto.cursor, cursor)
      assert.deepEqual(runtime.automatic[id], { cursor })
    }
    assert(!records.some((q) => q.occurrence?.self?.entity === id))
  }
  return { actor: { ...actor, x, y, sState: Number(host) }, id, frame }
}

// Return independent local witnesses. Never include random path counts in
// the cross-engine shared signature. Off-camera actors are not screen proof.
export function wildlife(ctx, src, views) {
  const game = ctx.r.engine === 'game'
  const cast = roster(src)
  return views.map((v, index) => {
    const trace = index ? ctx.fresh : ctx.story
    const entry = suzhouEntry(trace, game)
    const passes = nativeViews(trace, v)
    const records = trace.causes.filter((q) => q.scene === scene && q.order > entry.order)
    assert.equal(
      new Set(passes.map((p) => p.sceneVisit)).size,
      1,
      'split wildlife review at room reentry',
    )
    const timers = game
      ? null
      : idleTimers(trace, entry, ids.slice(0, 4), ctx, passes[0].sceneVisit)
    const stats = {}
    for (const member of cast) {
      const { id } = member
      const resting = afterGift(member, entry, records, game)
      if (resting) {
        stats[id] = {
          settled: true,
          ...renders(resting, game, passes, [{ order: -1, frame: resting.frame }], Infinity),
        }
        continue
      }
      if (member.actor.sState && departed(records, entry, passes, game, id)) {
        stats[id] = { departed: true, native: passes.length, visible: 0 }
        continue
      }
      const until = handoff(records, game, member)
      if (src.spec.fragment === '161') assert.equal(until, Infinity, `unexpected takeover ${id}`)
      const rolls = {}
      const local = records.filter((q) => q.order < until)
      const advance = game ? gameIdle : reforgeIdle
      const updates = advance({
        ...member,
        entry,
        trace,
        until,
        records: local,
        commands: src.commands,
        rolls,
        timers,
      })
      stats[id] = {
        initial: updates[0].frame,
        last: updates.at(-1).frame,
        updates: updates.length - 1,
        rolls,
        ...renders(member, game, passes, updates, until),
        ...(Number.isFinite(until) ? { takeoverOrder: until } : {}),
      }
    }
    return stats
  })
}
