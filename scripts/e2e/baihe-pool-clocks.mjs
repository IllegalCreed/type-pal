import assert from 'node:assert/strict'
import { cycle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { verifyStreetReceipts } from './suzhou-street-receipts.mjs'
import { leader, renderPasses } from './suzhou-world-draws.mjs'
import { pageFrames } from './suzhou-xiaohui-entrance.mjs'

const scene = 's059'
const toId = (n) => `e${n}`
const point = (e) => [e.x, e.y]
const controller = (index, updates, step) => (pass) => {
  while (updates[0]?.order < pass.order) index = step(index, updates.shift())
  return index
}

// L35624 spends one field tick on reset. L35627's jump executes 0x87
// immediately. Derive every local index before consulting a submitted sprite.
export function stripGame(actor, entry, updates, ticks, commands, period) {
  const looping = actor.autoLabel === 'L_35627',
    origin = looping ? 35627 : 35624
  const n =
    period ??
    (actor.spriteNum === 272 ? 24 : actor.nSpriteFrames === 3 ? 4 : actor.spriteNum === 11 ? 11 : 4)
  let ip = entry.autoCursor.ip,
    index = entry.scriptedFrame
  const steps = updates.map((q) => {
    const current = looping ? origin : ip
    assert(looping ? ip === 35627 || ip === 35628 : ip === 35624 || ip === 35625)
    assert.deepEqual(
      [q.before.ip, q.before.frame, q.occurrence.ip, q.occurrence.command],
      [ip, index, current, commands[current]],
      `auto script ${actor.id}`,
    )
    ip = looping ? 35628 : current === 35624 ? 35625 : 35624
    if (current === origin) index = (index + 1) % n
    assert.deepEqual([q.after.ip, q.after.frame], [ip, index])
    return { order: q.order, tick: q.tick, index }
  })
  assert.deepEqual(
    steps.map((s) => s.tick),
    ticks,
    `missing or duplicate pool beat e${actor.id}`,
  )
  return controller(entry.scriptedFrame, steps, (_, q) => q.index)
}
function stripAuto(id, actor, entry, calls, body) {
  const target = { scene, entity: id }
  const duration = actor.autoLabel === 'L_35624' ? 200 : 100
  assert.deepEqual(body, [
    {
      kind: 'loop',
      mode: 'forever',
      body: [
        { kind: 'animEntity', target },
        { kind: 'wait', ms: duration },
      ],
    },
  ])
  const beats = []
  for (const { phase, order, occurrence, durationMs } of calls) {
    const command = occurrence.command.command
    if (command?.kind === 'animEntity' && phase === 'leaf-completed') {
      assert.deepEqual(command.target, target)
      beats.push({ order })
    } else if (command?.kind === 'wait' && phase === 'runtime-wait-consumed') {
      assert.deepEqual([durationMs, command.ms], [duration, duration])
    }
  }
  const saved = entry.sceneRuntime[scene]?.entities[id]?.motion.explicitAnimation ?? 0
  const period = actor.nSpriteFrames === 3 ? 4 : actor.spriteNum === 11 ? 11 : 4
  return controller(saved % period, beats, (index) => (index + 1) % period)
}

// A reload starts a dormant loop. A same-page return inherits the last
// wait from the battle instead. Leaving the room must cancel that exact
// waiter in either case, without advancing the defeated actor.
function dormantKing(trace, calls, leaving) {
  const { previousTrace } = suzhouEntry(trace, false)
  let gate
  if (previousTrace) {
    gate = previousTrace.causes.findLast(
      (q) =>
        q.scene === scene &&
        q.occurrence?.self?.entity === 'e1048' &&
        q.occurrence.timing === 'auto',
    )
    assert.equal(gate.phase, 'gate-wait')
  } else {
    const [start, wait] = calls
    assert.deepEqual(
      calls.slice(0, 2).map((c) => [c.phase, c.occurrence.command.kind, c.occurrence.path]),
      [
        ['command', 'loop', ['initial', 0]],
        ['gate-wait', 'loop', ['initial', 0]],
      ],
    )
    assert.equal(wait.runId, start.runId)
    assert.equal(wait.occurrence.id, start.occurrence.id)
    gate = wait
  }
  const tail = previousTrace ? calls : calls.slice(2)
  assert.deepEqual(
    tail.map((q) => q.phase),
    leaving ? ['gate-rejected'] : [],
  )
  if (!leaving) return
  const [rejected] = tail
  const abort = trace.causes.find(
    (q) => q.scene === scene && q.phase === 'auto-aborted' && q.entity === 'e1048',
  )
  const end = trace.causes.find((q) => q.runId === gate.runId && q.phase === 'run-ended')
  assert(
    abort.aborted &&
      rejected.aborted &&
      end.aborted &&
      abort.order < rejected.order &&
      rejected.order < end.order,
  )
  assert(Number.isSafeInteger(gate.gateId))
  for (const k of ['runId', 'activityId', 'gateId']) assert.equal(rejected[k], gate[k])
  assert.deepEqual(rejected.occurrence, gate.occurrence)
}

export function poolClocks(config, views, actors, active) {
  const { trace, game, commands, definitions, fights } = config
  const entry = suzhouEntry(trace, game).payload
  const records = trace.causes.filter(
    (c) => c.scene === scene && c.order < (config.beforeOrder ?? Infinity),
  )
  const groups = Map.groupBy(
    records.filter((q) => (game ? q.phase === 'auto-step' : q.occurrence?.timing === 'auto')),
    (q) => (game ? toId(q.actor) : q.occurrence.self.entity),
  )
  const batches = game ? records.filter((q) => q.phase === 'auto-batch-start') : []
  const advances = game ? null : verifyStreetReceipts(trace)
  const cave = definitions[scene]
  const counts = {}
  for (const [id, actor] of actors) {
    if (!['L_35624', 'L_35627'].includes(actor.autoLabel)) continue
    const calls = groups.get(id) ?? []
    const down = fights.find((f) => f.id === id)
    if (!active(id, views[0].row)) {
      if (!game && id === 'e1048') dormantKing(trace, calls, config.report.fragment === '052')
      else assert.equal(calls.length, 0, `retired actor still active ${id}`)
      continue
    }
    const def = cave.entities.find((e) => e.id === id)
    let index
    if (game) {
      const ticks = batches.filter((q) => !down || q.order < down.turn).map((q) => q.tick)
      index = stripGame(actor, entry.gs.allEventObjects[actor.id], calls, ticks, commands)
    } else if (actor.spriteNum === 272) {
      index = pageFrames(
        { ...config, cave },
        trace,
        advances,
        id,
        actor,
        24,
        scene,
        actor.currentFrameNum,
      )
    } else {
      const body = def.behaviors.auto.default.flow.stages[0].body
      index = stripAuto(id, actor, entry, calls, body)
    }
    let count = 0
    for (const view of views) {
      if (!active(id, view.row)) continue
      const local = index(view.pass)
      let dir = actor.direction,
        frame = actor.nSpriteFrames === 3 ? cycle[local] : local
      if (down?.before === view.row.id && actor.nSpriteFrames) {
        const [x, y] = leader(view.row).position
        dir = x > actor.x ? (y > actor.y ? 3 : 2) : y > actor.y ? 0 : 1
        frame = 0
      }
      const stripFrame = dir * actor.nSpriteFrames + frame
      if (checkPose(view, game, id, point(actor), dir, stripFrame)) {
        config.onStripPose?.(view.row.id, id, stripFrame)
        count++
      }
    }
    counts[id] = {
      painted: count,
      advances: actor.spriteNum === 272 && !game ? (advances.get(id)?.length ?? 0) : calls.length,
    }
  }
  return counts
}

// Require actual row-copy receipts. The initial phase is renderer-local, so
// compare increments, not the unsaved phase of two independent contexts.
export function waveCycle(rows) {
  let next = null,
    advanced = 0
  for (const row of rows) {
    if (row.effects.battle || row.effects.held || !row.painted) {
      next = null
      continue
    }
    const motion = row.effects.fieldMotion,
      key = `blood pool wave ${row.id}`
    assert(motion?.wave, key)
    const [level, phase, advance] = motion.wave
    assert.equal(level, 2, key)
    assert.equal(typeof advance, 'boolean', key)
    assert(Number.isInteger(phase) && phase >= 0 && phase < 32, key)
    if (next !== null) assert.equal(phase, next, key)
    next = (phase + Number(advance)) % 32
    advanced += Number(advance)
  }
  return advanced
}

// At free control the animated pools continue even between a marker and
// the native park. Audit the entry and the tail in one pass from the same
// original cursor, including updates since the last stage started.
export function poolBoundaryFrames(rows, report, trace, source, actors) {
  const next = renderPasses(trace)
  const views = rows.map((row) => ({ row, pass: next(row) }))
  const frames = new Map(rows.map((row) => [row.id, new Map()]))
  const bubbles = new Map([...actors].filter(([, actor]) => actor.spriteNum === 272))
  assert(bubbles.size > 0)
  const config = {
    ...source,
    trace,
    report,
    game: report.engine === 'game',
    fights: [],
    onStripPose(index, id, frame) {
      frames.get(index).set(id, frame)
    },
  }
  poolClocks(config, views, bubbles, () => true)
  // Some fixed actors disappear in a fight. Replay from the saved cursor
  // through their last exposed boundary, never across their retirement.
  // Presence and the retirement itself are checked by the full scene replay.
  for (const [id, actor] of actors) {
    if (bubbles.has(id) || !['L_35624', 'L_35627'].includes(actor.autoLabel)) continue
    const shown = views.filter(({ row }) => row.cast.some((a) => a.id === id))
    if (!shown.length) continue
    poolClocks(
      { ...config, beforeOrder: shown.at(-1).pass.order },
      shown,
      new Map([[id, actor]]),
      () => true,
    )
  }
  return frames
}

// The first captured composite can follow several native draws. PAL advances
// the wave on each field render. Reforge advances it only on a world tick.
// Accumulate the intervening receipts, never the observed phase difference.
export function waveBeforeFirstComposite(trace, report, row, first, place = scene) {
  const game = report.engine === 'game'
  const { park, epoch } = report.frameResume.native
  let tick = park.native.tick
  assert.equal(epoch.native.tick, tick)
  const prefix = trace.worldRenders.slice(0, first.renderId)
  assert.equal(prefix.at(-1), first)
  const pulses = trace.causes.filter(
    (e) => e.order < first.order && e.phase === (game ? 'auto-batch-start' : 'cadence'),
  )
  assert.equal(pulses.length, prefix.length)
  let advances = 0
  for (const [i, render] of prefix.entries()) {
    const clock = pulses[i]
    assert.deepEqual(
      [render.scene, render.sceneVisit, render.renderId, render.previousRenderId],
      [place, first.sceneVisit, i + 1, i || null],
    )
    assert.deepEqual(
      [clock.clock.frameId, clock.scene, clock.sceneVisit],
      [render.causalFrame.frameId, place, render.sceneVisit],
    )
    assert(clock.order < render.order && (!i || prefix[i - 1].order < clock.order))
    if (game) assert.deepEqual([clock.tick, render.tick], [tick + 1, tick + 1])
    else {
      assert.equal(clock.frozen, false)
      assert.deepEqual([clock.before.tick, clock.after.tick], [tick, render.tick])
      assert(render.tick === tick || render.tick === tick + 1)
    }
    const advance = render.tick !== tick
    if (render === first) assert.equal(row.effects.fieldMotion.wave[2], advance)
    else advances += Number(advance)
    tick = render.tick
  }
  return advances
}
