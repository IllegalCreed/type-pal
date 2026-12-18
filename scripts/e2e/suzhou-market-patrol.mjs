import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { streetCommands, streetTurns } from './suzhou-street-gestures.mjs'
import { activeWorldTicks, directions, pixel } from './suzhou-world-draws.mjs'

const cycle = [0, 1, 0, 2]
const stepsOf = (story, id) =>
  story.events.filter(
    (e) =>
      e.kind === 'actor' && e.id === id && e.before && !equal(e.state.position, e.before.position),
  )
const heading = (dx, dy) => (dy < 0 ? (dx < 0 ? 1 : 2) : dx < 0 ? 0 : 3)

// Check idle beats too. A missing L_7038 roll or suspended timer
// cannot be detected by matching the visible walking steps alone.
function gameClock({ story, commands, beats }, id, actor) {
  const calls = streetCommands(story, id, true)
  const moves =
    id === 'e429' ? new Map(stepsOf(story, id).map((m) => [m.tick, m.state.position])) : null
  let ip = Number(actor.autoLabel.slice(2)),
    hold = 0,
    beat = 0
  for (const [i, c] of calls.entries()) {
    const op = commands[ip]
    assert.deepEqual(
      [c.ip, beats.get(c.tick), c.command],
      [ip, beat, op],
      `${id} cursor at L_${ip}`,
    )
    // A successful 0x06 dispatches its target in the same auto pass.
    if (op.opcode === 6 && calls[i + 1]?.tick === c.tick) {
      ip = op.operands[1]
      continue
    }
    beat++
    if (op.opcode === 9 && ++hold < op.operands[0]) continue
    hold = 0
    if (op.opcode === 16 || op.opcode === 17) {
      const [x, y, h] = op.operands
      if (!equal(moves.get(c.tick), [32 * x + 16 * h, 16 * y + 8 * h])) continue
    }
    ip = op.resetTo ?? ip + 1
  }
  assert.equal(beat, beats.size, `missing final ${id} update`)
}

function tellerClock(story, beats, calls) {
  const trace = story.causes.filter(
    (c) => c.occurrence?.timing === 'auto' && c.occurrence.self?.entity === 'e425',
  )
  const actions = trace.filter(
    (c) =>
      c.phase === 'command' && ['stepEntity', 'wait'].includes(c.occurrence.command.command?.kind),
  )
  const receipts = trace.filter((c) =>
    ['runtime-wait-consumed', 'motion-slot-registered'].includes(c.phase),
  )
  assert.deepEqual(
    actions.map((c) => [
      c.occurrence.id,
      c.occurrence.command.command.ms ?? c.occurrence.command.command.dir,
    ]),
    receipts.map((c) => [c.occurrence.id, c.durationMs ?? c.slot?.dir]),
    'missing e425 wait or step receipt',
  )
  for (const [i, { command: c }] of calls.entries()) {
    if (c.kind !== 'setEntityFacing' || c.facing !== 'right') continue
    assert.deepEqual(
      calls[i + 2]?.command.cond,
      { kind: 'chance', percent: 49 },
      'wrong e425 short branch',
    )
    const arm = calls[i + 3]?.command
    if (arm?.kind === 'repeat') continue
    assert.deepEqual(arm, { kind: 'wait', ms: 200 }, 'wrong e425 delayed jump')
    const gate = calls[i + 4]?.command
    if (gate)
      assert.deepEqual(
        [gate.mode, gate.cond],
        ['while', { kind: 'chance', percent: 99 }],
        'wrong e425 retry probability',
      )
  }
  const last = receipts.at(-1)
  if (last.phase === 'motion-slot-registered')
    assert.equal(beats.get(last.tick), beats.size - 1, 'stalled e425 walk')
  else {
    const timer = trace.findLast((c) => c.phase === 'wait-start' && c.waitId === last.waitId)
    const clock = story.causes.findLast((c) => c.phase === 'clock')
    assert(timer && timer.deadline > clock.now, 'stalled e425 timer')
  }
}

// L_7012–7072 is a closed walk. Keep the pauses at each end, including
// the short branch that dispatches the first northbound step immediately.
function fortuneTeller({ story, commands, game, beats }) {
  const route = []
  for (let ip = 7012; ip <= 7072; ip++) {
    const c = commands[ip]
    if ([11, 13, 15].includes(c.opcode))
      route.push({
        ip,
        turn: c.opcode === 15,
        dir: c.opcode === 15 ? c.operands[0] : c.opcode - 11,
      })
  }
  const calls = streetCommands(story, 'e425', game)
  const moves = stepsOf(story, 'e425')
  const steps = game
    ? calls
        .filter((c) => [11, 13].includes(c.command.opcode))
        .map((c) => [c.tick, c.command.opcode - 11])
    : story.causes
        .filter(
          (c) =>
            c.entity === 'e425' && c.phase === 'motion-slot-committed' && c.slot.kind === 'step',
        )
        .map((c) => [c.tick, directions.indexOf(c.slot.dir)])
  const turns = calls
    .filter((c) => (game ? c.command.opcode === 15 : c.command.kind === 'setEntityFacing'))
    .map((c) => ({
      tick: c.tick,
      at: c.at,
      turn: true,
      dir: game ? c.command.operands[0] : directions.indexOf(c.command.facing),
    }))
  assert(steps.length >= 8, 'missing e425 arrival walk')
  assert.deepEqual(
    steps.map((s) => s[0]),
    moves.map((m) => m.tick),
    'e425 step receipts',
  )
  const events = moves.map((m, i) => ({
    tick: m.tick,
    at: m.atMs,
    dir: steps[i][1],
    turn: false,
    point: pixel(m.state.position, game),
  }))
  events.push(...turns)
  events.sort((a, b) => a.at - b.at)
  let x = 1216,
    y = 784,
    phase = 0
  const changes = []
  for (const [i, event] of events.entries()) {
    const { ip, dir, turn } = route[i % route.length]
    assert.deepEqual([event.dir, event.turn], [dir, turn], `e425 action at L_${ip}`)
    if (i) {
      const dt = beats.get(event.tick) - beats.get(events[i - 1].tick)
      const prior = route[(i - 1) % route.length].ip
      const span = ip === 7012 ? 2 : ip - prior + Number(commands[ip - 1].opcode === 9)
      if (ip === 7039) assert(dt === 1 || dt >= 4, 'e425 random pause')
      else assert.equal(dt, span, `e425 beat before L_${ip}`)
    }
    if (turn) phase = 0
    else {
      const sign = dir === 2 ? 1 : -1
      x += 4 * sign
      y -= 2 * sign
      phase = (phase + 1) % 4
      assert.deepEqual(event.point, [x, y], 'e425 walk path')
    }
    changes.push({ at: event.at, point: [x, y], dir, foot: cycle[phase] })
  }
  if (!game) tellerClock(story, beats, calls)
  return changes
}

// Game slow walks only advance on odd global ticks for actor 429.
// Reforge advances every second eligible tick after arming each move.
// The final move can still be in flight at the save.
function errandClock({ story, game, beats }, calls, moves, path) {
  if (game) {
    const due = calls.filter(
      (c) => c.command.opcode === 16 || (c.command.opcode === 17 && c.tick % 2 === 1),
    )
    assert.deepEqual(
      moves.map((m) => [m.tick, m.state.autoIp]),
      due.map((c) => [c.tick, c.ip]),
      'e429 committed ticks',
    )
    return
  }
  for (const { command } of calls)
    if (command.mode === 'while')
      assert.deepEqual(command.cond, { kind: 'chance', percent: 97 }, 'wrong e429 errand odds')
  const due = []
  const launched = calls.filter((c) => c.command.kind === 'moveEntity')
  const slots = story.causes.filter((c) => c.entity === 'e429' && c.slot?.kind === 'move')
  const issued = slots.filter((c) => c.phase === 'motion-slot-registered')
  assert.equal(issued.length, launched.length, 'e429 movement registrations')
  let from = [1040, 360]
  for (const [i, c] of issued.entries()) {
    const { to, speed } = path[i % path.length]
    const { slot } = c
    const { command } = launched[i]
    const target = pixel([slot.to.col, slot.to.row, slot.to.height], false)
    assert.deepEqual(
      [c.tick, slot.to, slot.speed, slot.source, slot.slowRestPending],
      [launched[i].tick, command.to, command.speed, 'auto', false],
      'e429 move launch',
    )
    assert.deepEqual(
      [target, slot.speed],
      [to, speed === 3 ? 'normal' : 'slow'],
      'e429 motion target',
    )
    const n = Math.abs(to[0] - from[0]) / (speed * 2)
    assert(
      Number.isInteger(n) && n > 0 && Math.abs(to[1] - from[1]) === n * speed,
      'unverified e429 diagonal',
    )
    const ticks = [...beats.keys()].filter((t) => t > c.tick)
    const stride = speed === 3 ? 1 : 2
    const end = slots.find((r) => r.phase === 'motion-slot-committed' && r.slotId === c.slotId)
    const last = ticks[(n - 1) * stride]
    assert.equal(end?.tick, last, 'e429 move completion')
    for (let j = 0; j < n && ticks[j * stride] !== undefined; j++) due.push(ticks[j * stride])
    from = to
  }
  assert.deepEqual(
    moves.map((m) => m.tick),
    due,
    'e429 committed ticks',
  )
}

// The errand child can enter the frame long after entering the street.
// Derive the whole visible prefix from the original waypoints, including
// their speed classes, rather than starting the walk at the viewport edge.
function errand({ story, commands, game, beats }, meetings) {
  const path = commands.slice(7245, 7264).flatMap(({ opcode, operands }, index) => {
    if (opcode !== 16 && opcode !== 17) return []
    const [x, y, h] = operands
    return [
      { ip: 7245 + index, to: [32 * x + 16 * h, 16 * y + 8 * h], speed: opcode === 16 ? 3 : 2 },
    ]
  })
  const calls = streetCommands(story, 'e429', game)
  const moves = stepsOf(story, 'e429')
  assert(moves.length >= 24, 'missing e429 arrival walk')
  errandClock({ story, game, beats }, calls, moves, path)
  let leg = 0,
    phase = 0,
    previous
  let point = [1040, 360]
  const changes = []
  for (const m of moves) {
    const { to, speed, ip } = path[leg % path.length]
    if (game) assert.equal(m.state.autoIp, ip, 'e429 waypoint order')
    const [dx, dy] = to.map((v, i) => v - point[i])
    const dir = heading(dx, dy)
    const met = meetings.some((c) => c.at > previous?.atMs && c.at <= m.atMs)
    assert.deepEqual(pixel(m.before.position, game), point, 'e429 discontinuity')
    const atTarget = Math.abs(dx) <= 2 * speed && Math.abs(dy) <= speed
    if (atTarget) {
      point = to
      leg++
      phase = 0
    } else {
      point = [point[0] + Math.sign(dx) * 2 * speed, point[1] + Math.sign(dy) * speed]
      phase = (met ? 1 : phase + 1) % 4
    }
    assert.deepEqual(pixel(m.state.position, game), point, `e429 walk at L_${ip}`)
    changes.push({ at: m.atMs, point, dir, foot: cycle[phase] })
    previous = m
  }
  return changes
}

// L_36124 serves both the waiting child and the woman by the shop.
// A conversation can own its addressee, but not the other's random loop.
function watchTurns({ story, game, commands, beats }, id, talks) {
  if (!game) {
    const issued = new Set(streetCommands(story, id, false).map((c) => c.tick))
    const clock = story.causes.filter(
      (c) =>
        c.phase === 'cadence' &&
        c.scene === 's023' &&
        c.after.tick > c.before.tick &&
        beats.has(c.after.tick),
    )
    let idle = false
    for (const c of clock) {
      const owned = talks.some((v) => v.start < c.order && v.end > c.order)
      if (owned) {
        idle = false
        continue
      }
      assert(
        c.lifecycle.activations.some((a) => a.entity === id && !a.aborted),
        `lost ${id} activation`,
      )
      // A 100 ms wait may straddle one tick boundary between paints.
      const skipped = !issued.has(c.after.tick)
      assert(!(idle && skipped), `stalled ${id} automatic turn clock`)
      idle = skipped
    }
  }
  return streetTurns(id, story, game, commands).gestures.map(({ at, value }) => ({
    at,
    dir: value,
  }))
}

export const marketActors = new Set(['e425', 'e426', 'e427', 'e429', 'e434', 'e437'])
export function inspectMarketPatrol(ctx, source, visits, frames) {
  const { story, game } = ctx
  const ticks = game
    ? story.causes
        .filter((c) => c.scene === 's023' && c.phase === 'auto-batch-start')
        .map((c) => c.tick)
    : [...activeWorldTicks(story, false, 's023')]
  const beats = new Map(ticks.map((tick, i) => [tick, i]))
  const state = { ...ctx, beats }
  const result = {}
  for (const id of marketActors) {
    const actor = source.get(id)
    const talks = visits.filter((v) => v.id === id)
    let changes = []
    if (id === 'e425') changes = fortuneTeller(state)
    if (id === 'e429') changes = errand(state, talks)
    if (id === 'e427' || id === 'e434') changes = watchTurns(state, id, talks)
    if (id === 'e426') {
      const calls = streetCommands(story, id, game).filter((c) =>
        game ? c.command.opcode === 15 : c.command.kind === 'setEntityFacing',
      )
      assert(calls.length, 'missing vendor greeting')
      changes = calls.map(({ at, command }) => {
        const dir = game ? command.operands[0] : directions.indexOf(command.facing)
        assert.equal(dir, 3, 'e426 shop direction')
        return { at, dir }
      })
    }
    if (game && actor.autoLabel) gameClock(state, id, actor)
    changes.push(...talks)
    changes.sort((a, b) => a.at - b.at)
    const initial = { dir: id === 'e426' ? 3 : actor.direction }
    let visible = 0,
      i = 0
    for (const { row, pass } of frames) {
      const s = pass.actors.get(id)
      while (changes[i]?.at <= pass.atMs) i++
      const { dir, foot = 0, point = [actor.x, actor.y] } = changes[i - 1] ?? initial
      const expected = dir * actor.nSpriteFrames + foot
      const key = `${id} native pose at ${row.id}`
      assert.deepEqual([...pixel(s.position, game), s.facing], [...point, directions[dir]], key)
      if (s.frame != null || !game) assert.equal(s.frame ?? s.viewportCull?.frame, expected, key)
      const paint = row.cast.find((a) => a.id === id)
      if (paint) {
        assert.deepEqual(
          [paint.facing, paint.frame],
          [directions[dir], expected],
          `${id} paint at ${row.id}`,
        )
        visible++
      }
    }
    result[id] = { changes: i, visible }
  }
  return result
}
