import assert from 'node:assert/strict'
import { caveGround, pursuitFoot } from './suzhou-cave-ground.mjs'
import { caveHunters } from './suzhou-cave-hunt.mjs'
import { caveBeats } from './suzhou-cave-party.mjs'
import { destination, quadrant, walkEvents } from './suzhou-city-paths.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { activeWorldTicks, directions, leader, pixel, sceneActors } from './suzhou-world-draws.mjs'

// L41105..112 pursues for four beats, resets the animation without
// changing facing, then rests through the final three opcodes.
export function checkFork(trace, game, source, room, fights) {
  const time = caveBeats(trace, game, fights)
  const area = sceneActors(source.scenes).get('s054')
  const chase = (id) => source.definitions.s054.entities.find((e) => e.id === id).hostile.chase
  for (const [id, ip] of [
    ['e927', 41105],
    ['e930', 41121],
  ]) {
    const {
      opcode,
      operands: [range, speed],
    } = source.commands[ip]
    assert.deepEqual(
      [area.get(id).autoLabel, opcode, chase(id).range, chase(id).speed],
      [`L_${ip}`, 76, range, speed || 4],
    )
  }
  const { range, speed, cadence } = chase('e927')
  const farRange = chase('e930').range
  assert.deepEqual(cadence, { moveTicks: 4, restTicks: 4 })
  const active = (id, row) => !fights.some((f) => f.id === id && row.id >= f.firstLight)
  const flying = new Map([['s054', new Map(['e928', 'e929'].map((id) => [id, area.get(id)]))]])
  const { contact, actors } = caveHunters(
    { ...source, trace, game, beats: time, fights },
    [room],
    flying,
    active,
  )
  const wall = caveGround(source.scenes.s054, source.terrain)
  const beats = time.get(room[0].pass.sceneVisit)
  const tiger = area.get('e927'),
    distant = area.get('e930')
  const native = trace.causes.filter((c) => c.phase === 'auto-step' && c.actor === 927)
  let point = [tiger.x, tiger.y],
    dir = tiger.direction,
    phase = 0,
    player = leader(room[0].row).position
  const route = [],
    far = [distant.x, distant.y]
  let j = 0,
    k = 0
  for (const view of room) {
    const { row, pass } = view
    const live = active('e927', row)
    while (beats[j]?.order < pass.order) {
      const { tick } = beats[j++]
      assert(
        Math.abs(player[0] - far[0]) + 2 * Math.abs(player[1] - far[1]) >= farRange * 32,
        'e930 enters chase',
      )
      if (!live) continue
      const slot = k % 8,
        ip = 41105 + slot,
        n = native[k++]
      const key = `e927 chase at ${tick}`
      if (game)
        assert.deepEqual(
          [n?.tick, n?.occurrence.ip, n?.occurrence.command, n?.before.position, n?.before.frame],
          [tick, ip, source.commands[ip], point, phase],
          key,
        )
      phase = slot < 4 ? (phase + 1) % 2 : 0
      const dx = player[0] - point[0],
        dy = player[1] - point[1]
      if (
        slot < 4 &&
        (Math.abs(dx) || Number(game)) + 2 * (Math.abs(dy) || Number(game)) < range * 32
      ) {
        const turn = directions.indexOf(n?.after.facing)
        dir = quadrant(
          game && !dx ? (turn < 2 ? -1 : 1) : dx,
          game && !dy ? (turn === 0 || turn === 3 ? 1 : -1) : dy,
        )
        point = pursuitFoot(wall, game, point, dir, { speed })
        route.push([k, ...point, dir, phase])
      }
      if (game)
        assert.deepEqual(
          [n.after.position, n.after.facing, n.after.frame],
          [point, directions[dir], phase],
          key,
        )
    }
    checkPose(view, game, 'e930', far, distant.direction, cycle[j % 4])
    if (live) checkPose(view, game, 'e927', point, dir, phase)
    player = leader(row).position
  }
  if (game) assert.equal(k, native.length)
  assert(
    contact.e929 && route.length && fights.some((f) => f.id === 'e927'),
    'missing fork pursuit',
  )
  return { beats: j, actors, route, contact }
}

const placed = (p) => pixel([p.col, p.row, p.height], false)
export function monkStart(trace, game, source, restored) {
  const saved = suzhouEntry(trace, game).payload
  const raw = source.scenes.s056.eventObjects.find((a) => a.id === 939)
  const path = source.commands.slice(11760, 11776).map((op) => {
    assert.equal(op.opcode, 17, 'road monk speed')
    return destination(op.operands)
  })
  const a = game ? saved.gs.allEventObjects[939] : saved.sceneRuntime.s056?.entities.e939
  const dir = a ? directions.indexOf(a.facing) : raw.direction
  const q = { path, dir, point: [raw.x, raw.y], phase: 0, leg: 0, rest: false }
  if (game)
    Object.assign(q, { point: [a.x, a.y], phase: a.scriptedFrame, leg: a.autoCursor.ip - 11760 })
  else if (a) {
    const { gait, move } = a.motion
    const [x, y] = placed(move.to)
    const leg = path.findIndex(([u, v]) => u === x && v === y)
    assert(
      leg >= 0 && move.owner === 'e939' && move.speed === 'slow' && move.slowCadence,
      'monk resume',
    )
    Object.assign(q, {
      leg,
      phase: gait.phase % 4,
      rest: !!move.slowRestPending,
      point: placed(saved.world.script.entityPos.s056.e939),
    })
  }
  if (!restored)
    assert.deepEqual([q.point, q.dir, q.phase, q.leg], [[1184, 1792], 0, 0, 0], 'road monk entry')
  return q
}

// Search turns him on the input beat. His scripted patrol may resume only
// after the final page has cleared. Other actors still have their own clocks.
function encounter(trace, room, game, restored, repeat) {
  const speech = room.filter(
    ({ row }) =>
      row.slots.length && leader(row).position.join() === (repeat ? '944,1592' : '1248,1792'),
  )
  if (restored) {
    assert.equal(speech.length, 0)
    return
  }
  assert(speech.length, 'missing road monk exchange')
  const first = speech[0].pass.order,
    last = speech.at(-1).pass.order
  if (game) {
    const turn = trace.events.filter(
      (e) => e.kind === 'actor' && e.id === 'e939' && e.source === 'commit:tickSceneInput',
    )
    assert.equal(turn.length, 1, 'road monk turn')
    assert(turn[0].order <= first)
    return { turn: turn[0].order, last }
  }
  const calls = trace.causes.filter(
    (c) =>
      c.phase === 'command' &&
      c.occurrence?.self?.entity === 'e939' &&
      c.occurrence.timing === 'interactive',
  )
  const take = calls.find((c) => c.occurrence.command.command?.kind === 'takeEntity')
  const release = calls.find((c) => c.occurrence.command.command?.kind === 'releaseEntity')
  assert(take?.order <= first && release?.order > last, 'road monk dialogue ownership')
  return { turn: take.order, last: release.order }
}

// At the first waypoint the old move has settled. The conversation
// suspends its 100 ms wait, not a walking slot. The remainder can expire
// on either side of a world beat. Only the actual new slot starts leg two.
function resumedSlot(trace, talk, target) {
  const auto = trace.causes.filter(
    (c) => c.occurrence?.self?.entity === 'e939' && c.occurrence.timing === 'auto',
  )
  const pauses = auto.filter((c) => c.phase === 'wait-pause')
  assert.equal(pauses.length, 1, 'road monk paused wait')
  const [pause] = pauses
  const timer = auto.filter((c) => c.occurrence.id === pause.occurrence.id)
  const begin = timer.find((c) => c.phase === 'wait-start')
  const resume = timer.find((c) => c.phase === 'wait-resume')
  const wake = timer.find((c) => c.phase === 'wait-end')
  assert(
    begin.order < talk.turn &&
      talk.turn < pause.order &&
      pause.order < talk.last &&
      talk.last < resume.order,
  )
  assert.deepEqual(
    [begin.ms, begin.deadline, begin.waitId, resume.waitId, wake.waitId],
    [100, begin.now + 100, pause.waitId, pause.waitId, pause.waitId],
    'road monk wait identity',
  )
  assert.equal(
    pause.remainingMs,
    Math.max(0, begin.deadline - pause.now),
    'road monk wait remainder',
  )
  assert.equal(resume.deadline, resume.now + pause.remainingMs, 'road monk resumed deadline')
  const due = trace.causes.find(
    (c) => c.phase === 'clock' && !c.frozen && c.order > resume.order && c.now >= resume.deadline,
  )
  const launch = auto.find((c) => c.phase === 'motion-slot-registered' && c.order > pause.order)
  assert(due.order < wake.order && wake.order < launch.order, 'road monk wake order')
  assert.deepEqual(
    [wake.reason, wake.clock, launch.clock],
    ['deadline', due.clock, due.clock],
    'road monk first due frame',
  )
  const { slot } = launch
  assert.deepEqual(
    [
      launch.runId,
      slot.activationOwnerId,
      slot.speed,
      slot.slowRestPending,
      slot.slowCadence,
      placed(slot.to),
    ],
    [pause.runId, 'e939', 'slow', false, true, target],
    'road monk second leg',
  )
  return launch
}

function monkTicks(trace, game, state, talk, repeat) {
  // 0x11 in Game gates on native tick parity. Reforge tracks a rest
  // bit on the live movement slot and persists it across saves.
  if (game) return [...activeWorldTicks(trace, true, 's056')].filter((t) => t % 2 === 1)
  const ticks = []
  const launch = talk && resumedSlot(trace, talk, state.path[repeat ? 5 : 1])
  let rest = state.rest
  for (const c of trace.causes) {
    if (c.phase !== 'cadence' || c.scene !== 's056' || c.frozen || c.after.tick === c.before.tick)
      continue
    if (!c.lifecycle.activations.some((a) => a.entity === 'e939' && !a.aborted)) continue
    if (launch && c.order > talk.turn && c.order < launch.order) {
      rest = launch.slot.slowRestPending
      continue
    }
    if (!rest) ticks.push(c.after.tick)
    rest = !rest
  }
  return ticks
}

export function monkStep(q, e, game) {
  const [x, y] = q.point,
    [u, v] = q.path[q.leg]
  const key = `e939 move at ${e.tick}`
  assert.equal(Math.abs(u - x), 2 * Math.abs(v - y), key)
  assert.deepEqual(pixel(e.before.position, game), q.point, key)
  q.point = [x + 4 * Math.sign(u - x), y + 2 * Math.sign(v - y)]
  q.dir = quadrant(u - x, v - y)
  q.phase = (q.phase + 1) % 4
  if (q.point[0] === u) {
    q.phase = 0
    q.leg++
  }
  assert.deepEqual(pixel(e.state.position, game), q.point, key)
  if (game) assert.deepEqual([e.state.frame, e.state.facing], [q.phase, directions[q.dir]], key)
}

// The optional second encounter starts from the live patrol saved at the gate.
// It suspends the fifth waypoint's wait before continuing along L11765.
export function checkRoadMonk(trace, game, source, room, restored = false, repeat = false) {
  const q = monkStart(trace, game, source, restored || repeat)
  const talk = encounter(trace, room, game, restored, repeat)
  const moves = walkEvents(trace, 'e939')
  assert.deepEqual(
    moves.map((e) => e.tick),
    monkTicks(trace, game, q, talk, repeat),
    'road monk cadence',
  )
  const zone = source.scenes.s056.eventObjects.find((a) => a.id === 940)
  assert.equal(zone.spriteNum, 0)
  assert(
    !trace.causes.some(
      (c) =>
        c.phase === 'command' &&
        (game
          ? c.actor === 940 && c.channel !== 'auto'
          : c.occurrence?.self?.entity === 'e940' && c.occurrence.timing === 'interactive'),
    ),
    'gate zone was activated',
  )
  let i = 0,
    visible = 0,
    stop
  for (const view of room) {
    const { row, pass } = view
    const s = pass.actors.get('e940')
    assert(
      s?.visible &&
        s.geometry === null &&
        s.drawStatus === 'not-drawn' &&
        !row.cast.some((a) => a.id === 'e940'),
      `sprite-less zone at ${row.id}`,
    )
    assert.deepEqual(pixel(s.position, game), [zone.x, zone.y])
    while (moves[i]?.order < pass.order) {
      const e = moves[i++]
      assert(!talk || e.order < talk.turn || e.order > talk.last, 'road monk walking during speech')
      monkStep(q, e, game)
    }
    if (talk && pass.order >= talk.turn && !stop) {
      q.dir = 2
      q.phase = 0
      stop = { frame: row.id, point: q.point, steps: i }
    }
    const drawn = checkPose(view, game, 'e939', q.point, q.dir, 3 * q.dir + cycle[q.phase])
    if (drawn) visible++
    if (stop && pass.order <= talk.last) assert(drawn, `missing monk during speech at ${row.id}`)
  }
  if (!restored) assert(stop?.steps > 0 && i > stop.steps, 'road monk did not resume')
  return { steps: i, visible, stop, endpoint: q.point }
}
