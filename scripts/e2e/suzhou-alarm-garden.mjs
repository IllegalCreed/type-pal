import assert from 'node:assert/strict'
import {
  authoredAutomaticLanguage,
  compareAutomaticLanguages,
  sourceAutomaticLanguage,
} from './automatic-language-contract.mjs'
import { destination, originalClock, quadrant, walkEvents } from './suzhou-city-paths.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { streetCommands } from './suzhou-street-gestures.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { activeWorldTicks, directions, pixel } from './suzhou-world-draws.mjs'

const scene = 's035'
const step = (op) => op >= 11 && op <= 14

// The second sortie starts with each fish at its own saved position.
// Count steps before the saved instruction (or loop child), and check
// that this exact prefix of the source route reproduces the saved foot.
function resumedSwimmer({ game, story, commands }, id, actor, path, body) {
  const { payload } = suzhouEntry(story, game)
  const save = game ? payload.gs : payload
  let foot, facing, phase, offset
  if (game) {
    const saved = save.allEventObjects[actor.id]
    foot = [saved.x, saved.y]
    facing = saved.facing
    phase = saved.scriptedFrame
    offset = path.filter((ip) => ip < saved.autoCursor.ip).length
  } else {
    const { automatic, entities } = save.sceneRuntime[scene],
      { motion } = entities[id]
    const pos = save.world.script.entityPos[scene][id]
    foot = pixel([pos.col, pos.row, pos.height], false)
    facing = entities[id].facing ?? directions[actor.direction]
    phase = (motion.gait?.phase ?? motion.explicitAnimation ?? 0) % 4
    const [{ index }, loop] = automatic[id].cursor.resume.frames
    assert.equal(index, 0)
    const moves = body[0].body.filter((op) => op.kind === 'stepEntity')
    assert.deepEqual(
      moves.map((o) => o.dir),
      path.map((ip) => directions[commands[ip].opcode - 11]),
    )
    offset = body[0].body.slice(0, loop.index).filter((op) => op.kind === 'stepEntity').length
  }
  const point = [actor.x, actor.y]
  for (const ip of path.slice(0, offset)) {
    const dir = commands[ip].opcode - 11
    point[0] += dir < 2 ? -4 : 4
    point[1] += dir === 0 || dir === 3 ? 2 : -2
  }
  assert.deepEqual(foot, point, `wrong saved fish position ${id}`)
  path.push(...path.splice(0, offset))
  return { point, heading: directions.indexOf(facing), phase }
}

// Random branches change only the number of turns in place. Check the
// entire authored language (including untaken branches), then replay the
// observed branch on its own engine clock across both visits.
function swimmers(ctx, id, actor, calls, moves) {
  const { game, commands, story, garden } = ctx
  const entry = Number(actor.autoLabel.slice(2))
  const flow = garden.entities.find((e) => e.id === id).behaviors.auto.default.flow
  const body = flow.stages.find((s) => s.id === flow.initial).body
  const { pairs } = compareAutomaticLanguages(
    sourceAutomaticLanguage(commands, entry, { self: actor.id + 1 }),
    authoredAutomaticLanguage(body, { scene, entity: id }),
  )
  const path = []
  for (let ip = entry; commands[ip].op !== 'goto'; ip++)
    if (step(commands[ip].opcode)) path.push(ip)
  const start = ctx.resumeFish ? resumedSwimmer(ctx, id, actor, path, body) : undefined
  const changes = []
  if (game)
    originalClock(
      { ...ctx, scene },
      id,
      calls,
      suzhouEntry(story, true).payload.gs.allEventObjects[actor.id],
    )
  const dir = (i) => commands[path[i % path.length]].opcode - 11
  const due = game
    ? calls.filter((c) => step(c.command.opcode)).map((c) => [c.tick, c.command.opcode - 11])
    : story.causes
        .filter(
          (c) => c.phase === 'motion-slot-committed' && c.entity === id && c.slot.kind === 'step',
        )
        .map((c) => [c.tick, directions.indexOf(c.slot.dir)])
  assert.deepEqual(
    due,
    moves.map((m, i) => [m.tick, dir(i)]),
    `garden step receipts ${id}`,
  )
  for (const { at, command: c } of calls) {
    if (game ? c.opcode === 135 : c.kind === 'animEntity') changes.push({ at, advance: true })
    if (game ? c.opcode === 15 : c.kind === 'setEntityFacing')
      changes.push({ at, dir: game ? c.operands[0] : directions.indexOf(c.facing) })
    if (!game && c.kind === 'setEntityFrame') changes.push({ at, phase: c.frame })
  }
  for (let i = 1; i < moves.length; i++) {
    const a = moves[i - 1],
      b = moves[i]
    if (
      path[i % path.length] === path[(i - 1) % path.length] + 1 &&
      a.sceneVisit === b.sceneVisit
    ) {
      if (!game) assert.equal(b.tick, a.tick + 1, `doubled garden swim delay ${id}`)
    }
  }
  return { changes, pairs, dir, start }
}

// Decode the complete L_9046 loop. Each diagonal ends on a multiple
// of four slow steps, including zero-distance instructions. These turn
// the actor right; neither the turn nor an idle beat advances her gait.
function itinerary({ commands, garden }, id, actor) {
  const entry = Number(actor.autoLabel.slice(2)),
    target = { scene, entity: id }
  const moves = new Map(),
    body = []
  let point = [actor.x, actor.y],
    ip = entry
  for (; commands[ip].op !== 'end'; ip++) {
    const { opcode, operands } = commands[ip]
    if (opcode === 9) {
      body.push({ kind: 'wait', ms: operands[0] * 100 })
      continue
    }
    assert.equal(opcode, 0x11, 'garden walk opcode')
    const to = destination(operands),
      dx = to[0] - point[0],
      dy = to[1] - point[1]
    assert(Math.abs(dx) === 2 * Math.abs(dy) && dy % 8 === 0, 'garden walk geometry')
    const [x, y, h] = operands
    body.push({
      kind: 'moveEntity',
      speed: 'slow',
      target,
      to: { col: x + y + h, row: y - x, height: 0 },
    })
    if (!dy) body.push({ kind: 'setEntityFacing', target, facing: 'right' })
    moves.set(ip, { to, steps: Math.abs(dy) / 2, dir: quadrant(dx, dy) })
    point = to
  }
  const end = ip,
    gate = commands[end + 1],
    repeat = commands[end + 2]
  assert.deepEqual(point, [actor.x, actor.y])
  assert(commands[end].advance && gate.opcode === 6 && gate.operands[1] === end)
  assert.deepEqual(repeat, { op: 'goto', to: `L_${entry}`, frameDelay: 0 })
  // The advancing end and the failed chance test each consume a beat.
  // A taken branch dispatches the advancing end in that same update.
  body.push(
    { kind: 'wait', ms: 200 },
    {
      kind: 'loop',
      mode: 'forever',
      body: [
        {
          kind: 'branch',
          cond: { kind: 'chance', percent: 101 - gate.operands[0] },
          then: [{ kind: 'wait', ms: 100 }],
          else: [{ kind: 'breakLoop' }],
        },
      ],
    },
  )
  const flow = garden.entities.find((e) => e.id === id).behaviors.auto.default.flow
  assert.deepEqual(
    flow.stages.find((s) => s.id === flow.initial).body,
    [{ kind: 'loop', mode: 'forever', body }],
    'garden patrol source route',
  )
  return { entry, end, moves }
}

function originalWalk(ctx, calls, actor, plan, advance, changes) {
  const ticks = [...activeWorldTicks(ctx.story, true, scene)]
  let ip = plan.entry,
    elapsed = 0,
    i = 0
  for (const tick of ticks) {
    for (;;) {
      const call = calls[i++],
        op = ctx.commands[ip]
      assert.deepEqual([call?.ip, call?.tick, call?.command], [ip, tick, op], `garden L_${ip}`)
      if (op.op === 'goto') {
        ip = plan.entry
        continue
      }
      if (op.opcode === 6 && calls[i]?.tick === tick) {
        ip = plan.end
        continue
      }
      if (op.opcode === 0x11) {
        if (tick % 2 !== actor.id % 2) break
        const leg = plan.moves.get(ip)
        if (!leg.steps) changes.push({ at: call.at, dir: leg.dir })
        else {
          advance(tick, leg.dir)
          if (++elapsed < leg.steps) break
        }
      } else if (op.opcode === 9 && ++elapsed < op.operands[0]) break
      elapsed = 0
      ip++
      break
    }
  }
  assert.equal(i, calls.length, 'unexpected garden instructions')
}

// Every trip gets a fresh slow slot. Across a scene cancellation the
// unfinished destination, step count and pending rest must all resume.
// Advance on the native active clock even while another actor is speaking.
function projectedWalk(ctx, id, calls, plan, advance, changes) {
  const { story, commands } = ctx
  const slots = story.causes.filter(
    (c) => c.entity === id && c.slot?.kind === 'move' && c.slot.source === 'auto',
  )
  const issued = slots.filter((c) => c.phase === 'motion-slot-registered')
  const clock = story.causes.filter(
    (c) =>
      c.phase === 'cadence' &&
      c.after.tick > c.before.tick &&
      c.lifecycle.activations.some((a) => a.entity === id && !a.aborted),
  )
  const leaves = calls.filter((c) =>
    ['moveEntity', 'wait', 'setEntityFacing'].includes(c.command.kind),
  )
  let ip = plan.entry,
    offset = 0,
    rest = false,
    nextTick,
    word = 0
  const take = (kind, tick) => {
    const call = leaves[word++]
    assert.deepEqual([call?.command.kind, call?.tick], [kind, tick], `garden dispatch L_${ip}`)
    return call
  }
  let transfers = 0
  for (const start of issued) {
    const key = `garden L_${ip}`,
      leg = plan.moves.get(ip),
      slot = start.slot
    const call = take('moveEntity', nextTick ?? start.tick)
    assert.deepEqual(
      [slot.to, slot.speed, slot.activationOwnerId, slot.slowRestPending],
      [call.command.to, 'slow', id, rest],
      key,
    )
    assert.deepEqual(pixel([slot.to.col, slot.to.row, slot.to.height], false), leg.to, key)
    const stop = slots.find(
      (c) =>
        c.slotId === start.slotId &&
        ['motion-slot-committed', 'motion-slot-cancelled'].includes(c.phase),
    )
    assert(
      stop && stop.order > start.order && stop.sceneVisit === start.sceneVisit,
      `unfinished ${key}`,
    )
    const arrived = stop.phase === 'motion-slot-committed'
    const last = arrived
      ? stop.tick
      : story.events.findLast(
          (e) =>
            e.kind === 'control' &&
            !e.state &&
            e.order < stop.order &&
            e.sceneVisit === start.sceneVisit,
        ).tick
    const active = clock.filter((c) => c.after.tick > start.tick && c.after.tick <= last)
    const eligible = active.filter((_, i) => i % 2 === Number(rest))
    if (leg.steps) {
      for (const c of eligible) advance(c.after.tick, leg.dir)
      offset += eligible.length
    } else {
      assert(arrived && eligible.length === 1, `invalid stationary walk ${key}`)
      const face = take('setEntityFacing', stop.tick)
      assert.equal(face.command.facing, 'right')
      changes.push({ at: face.at, dir: leg.dir })
    }
    if (!arrived) {
      assert(offset < leg.steps, `cancelled complete walk ${key}`)
      rest = Boolean((Number(rest) + active.length) % 2)
      nextTick = undefined
      transfers++
      continue
    }
    assert.deepEqual(
      [offset, eligible.at(-1)?.after.tick],
      [leg.steps, stop.tick],
      `wrong duration ${key}`,
    )
    offset = 0
    rest = false
    nextTick = stop.tick
    ip++
    if (commands[ip].opcode === 9) {
      const wait = commands[ip++].operands[0]
      assert.equal(take('wait', nextTick).command.ms, wait * 100, `garden hold ${key}`)
      nextTick += wait
    }
    if (ip === plan.end) {
      assert.equal(take('wait', nextTick).command.ms, 200)
      nextTick += 2
      while (leaves[word]?.command.kind === 'wait') {
        assert.equal(take('wait', nextTick).command.ms, 100)
        nextTick++
      }
      ip = plan.entry
    }
  }
  assert.deepEqual([word, transfers], [leaves.length, 2], 'incomplete garden visits')
}

function walker(ctx, id, actor, calls, moves) {
  const plan = itinerary(ctx, id, actor),
    due = [],
    dirs = [],
    changes = []
  const advance = (tick, dir) => {
    due.push(tick)
    dirs.push(dir)
  }
  if (ctx.game) originalWalk(ctx, calls, actor, plan, advance, changes)
  else projectedWalk(ctx, id, calls, plan, advance, changes)
  assert.deepEqual(
    moves.map((m) => m.tick),
    due,
    'garden slow walk cadence',
  )
  return { changes, dir: (i) => dirs[i] }
}

export function gardenPatrol(ctx, views, cast) {
  const { game, story } = ctx,
    result = {}
  const ids = ['e583', 'e584', 'e585']
  if (!ctx.resumeFish) ids.push('e591')
  for (const id of ids) {
    const actor = cast.get(id),
      slow = id === 'e591'
    const moves = walkEvents(story, id),
      calls = streetCommands(story, id, game)
    const { changes, dir, pairs, start } = slow
      ? walker(ctx, id, actor, calls, moves)
      : swimmers(ctx, id, actor, calls, moves)
    const initial = start ?? {
      point: [actor.x, actor.y],
      heading: actor.direction,
      phase: actor.currentFrameNum,
    }
    let { point, heading, phase } = initial
    for (const [i, m] of moves.entries()) {
      const d = dir(i)
      assert.deepEqual(pixel(m.before.position, game), point, `${id} discontinuous garden path`)
      point = [point[0] + (d < 2 ? -4 : 4), point[1] + (d === 0 || d === 3 ? 2 : -2)]
      assert.deepEqual(pixel(m.state.position, game), point, `${id} step ${m.tick}`)
      changes.push({ at: m.atMs, point, dir: d, advance: true })
    }
    changes.sort((a, b) => a.at - b.at)
    point = initial.point
    let count = 0,
      painted = 0
    for (const view of views) {
      while (changes[count]?.at <= view.pass.atMs) {
        const c = changes[count++]
        point = c.point ?? point
        heading = c.dir ?? heading
        phase = c.advance ? (phase + 1) % 4 : (c.phase ?? 0)
      }
      const frame = slow ? heading * 3 + cycle[phase] : heading * 4 + phase
      if (checkPose(view, game, id, point, heading, frame)) painted++
    }
    assert(moves.length && (!slow || painted), `missing garden traversal ${id}`)
    result[id] = { pairs, moves: moves.length, painted }
  }
  return result
}
