import assert from 'node:assert/strict'
import { cycle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { inspectStreetGesture, streetCommands } from './suzhou-street-gestures.mjs'
import { compact, directions, pixel } from './suzhou-world-draws.mjs'

// Reforge commits position before publishing heading. Read the complete
// heading from the matching native render, even for off-screen steps.
function checkStep(story, id, game) {
  const draws = new Map(
    story.events.filter((e) => e.kind === 'actor-render' && e.id === id).map((e) => [e.tick, e]),
  )
  return (m, pose) => {
    const draw = draws.get(m.tick)
    assert(draw && draw.order > m.order, `missing ${id} step render`)
    const { position, facing, frame, viewportCull } = draw.state
    assert.deepEqual(position, m.state.position, `${id} step position`)
    assert.deepEqual([...pixel(position, game), facing], pose.slice(0, 3), `${id} step direction`)
    if (frame != null || !game)
      assert.equal(frame ?? viewportCull?.frame, pose[3], `${id} selected gait`)
    return { at: m.atMs, pose }
  }
}
function movement(story, id, game) {
  const source = game
    ? id === 'e480'
      ? 'commit:npcWalkTo'
      : 'commit:applyRawOpcode'
    : 'commit:meta.entity.pos'
  return story.events.filter(
    (e) =>
      e.kind === 'actor' &&
      e.id === id &&
      e.source === source &&
      e.before &&
      e.state.position.some((n, i) => n !== e.before.position[i]),
  )
}

function poses(rows, id, origin, changes) {
  const visible = []
  for (const row of rows) {
    const actor = row.cast.find((a) => a.id === id)
    if (!actor) continue
    const point = changes.findLast((m) => m.at <= row.atMs)?.pose ?? origin
    assert.deepEqual(
      [...actor.position, actor.facing, actor.frame],
      point,
      `wrong ${id} pose at ${row.id}`,
    )
    visible.push(point)
  }
  assert(visible.length, `missing ${id}`)
  return compact(visible, (p) => p)
}

// L_7103 continues an unfinished delivery from the 027 save. Game gates
// 0x11 by the global even frame. Reforge restores the pending slow rest.
// The two ticks that claim the staircase cannot move an automatic NPC.
function waiter(rows, story, game, commands) {
  const moves = movement(story, 'e480', game)
  const calls = streetCommands(story, 'e480', game)
  assert.deepEqual(commands[7103].operands, [30, 35, 0])
  const { payload } = suzhouEntry(story, game)
  const start = game ? payload.gs.allEventObjects[480] : payload
  const { col, row } = game ? {} : start.world.script.entityPos.s025.e480
  const [x, y] = game ? [start.x, start.y] : pixel([col, row], false)
  const saved = game ? start : start.sceneRuntime.s025.entities.e480
  const phase = game ? saved.scriptedFrame : saved.motion.gait.phase
  assert.equal(saved.facing, 'left')
  const walked = (1152 - x) / 4
  assert(Number.isInteger(walked) && walked >= 0 && walked < 48)
  assert.deepEqual([y, phase], [656 - walked * 2, game ? walked % 4 : walked])
  const travel = story.events.filter(
    (e) =>
      e.kind === 'actor' &&
      e.id === 'party' &&
      e.scene === 's025' &&
      e.source === (game ? 'commit:tickSceneInput' : 'commit:player.input') &&
      e.before &&
      e.state.position.some((v, i) => v !== e.before.position[i]),
  )
  const contact = travel[24].tick
  const end = travel.at(-1).tick
  const active = (tick) => tick <= contact || tick > contact + 2
  let ticks = []
  if (game) {
    assert.equal(start.autoCursor.ip, 7103)
    assert(calls.every((c) => c.ip === 7103))

    const due = []
    for (let tick = travel[0].tick; tick <= end; tick++) if (active(tick)) due.push(tick)
    assert.deepEqual(
      calls.map((c) => c.tick),
      due,
      'e480 game delivery updates',
    )
    ticks = due.filter((t) => t % 2 === 0)
  } else {
    const op = calls.find((c) => c.command.kind === 'moveEntity')
    const launch = story.causes.find(
      (c) => c.phase === 'motion-slot-registered' && c.entity === 'e480',
    )
    const state = saved.motion.move
    assert.deepEqual(
      [
        launch.tick,
        launch.slot.kind,
        launch.slot.source,
        launch.slot.to,
        launch.slot.speed,
        launch.slot.slowCadence,
        launch.slot.slowRestPending,
      ],
      [
        op.tick,
        'move',
        'auto',
        { col: 65, row: 5, height: 0 },
        'slow',
        true,
        state.slowRestPending,
      ],
    )
    assert.deepEqual([state.to, state.speed, state.slowCadence], [launch.slot.to, 'slow', true])
    for (let tick = op.tick + (state.slowRestPending ? 2 : 1); tick <= end; tick += 2)
      if (active(tick)) ticks.push(tick)
  }
  assert.deepEqual(
    moves.map((e) => e.tick),
    ticks,
    'e480 scheduled delivery ticks',
  )
  const point = (i) => [x - 4 * i, y - 2 * i, 'left', 3 + cycle[(phase + i) % 4]]
  const bind = checkStep(story, 'e480', game)
  const changes = moves.map((m, i) => bind(m, point(i + 1)))
  return { poses: poses(rows, 'e480', point(0), changes), first: ticks[0], steps: ticks.length }
}

// A direct L_7036 jump executes L_7039 in that tick. The long arm
// consumes L_7037, one or more L_7038 rolls, and a final advance.
// Reforge issues the step one beat before its motion commits.
function tellerRestart(calls, game, tick, last) {
  const index = calls.findIndex((c) => (game ? c.ip === 7036 : c.command.kind === 'branch'))
  const gate = calls[index]
  const tail = calls.slice(index + 1)
  const issue = game ? tick : tick - 1
  assert.equal(gate?.tick, issue, 'e425 missing L_7036 gate')
  if (game) assert.deepEqual(gate.command.operands, [50, 7039, 0], 'e425 L_7036 odds')
  else assert.deepEqual(gate.command.cond, { kind: 'chance', percent: 49 }, 'e425 L_7036 odds')
  const restart = tail.find((c) => (game ? c.ip === 7039 : c.command.kind === 'repeat'))
  if (restart && restart === tail[0]) {
    assert.equal(restart.tick, issue, 'e425 direct jump')
    if (game)
      assert.deepEqual(
        tail.filter((c) => c.ip === 7040).map((c) => [c.tick, c.command.operands[0]]),
        [tick + 1, tick + 2].filter((t) => t <= last).map((t) => [t, 2]),
        'e425 L_7040 dwell',
      )
    else if (last > tick) {
      const wait = tail.find((c) => c.command.kind === 'wait')
      assert.deepEqual(
        [wait?.tick, wait?.command],
        [tick, { kind: 'wait', ms: 200 }],
        'e425 L_7040 dwell',
      )
    }
    return tick
  }
  const pause = restart ? tail.slice(0, tail.indexOf(restart)) : tail
  if (game) {
    assert.deepEqual([pause[0]?.ip, pause[0]?.tick], [7037, issue + 1], 'e425 missing L_7037')
  } else {
    assert.deepEqual(
      [pause[0]?.tick, pause[0]?.command],
      [issue, { kind: 'wait', ms: 200 }],
      'e425 missing L_7037',
    )
    assert.deepEqual(
      [pause[1]?.tick, pause[1]?.command],
      [
        issue + 2,
        {
          kind: 'loop',
          mode: 'while',
          cond: { kind: 'chance', percent: 99 },
          body: [{ kind: 'leaf', command: { kind: 'wait', ms: 100 } }],
        },
      ],
      'e425 L_7038 loop',
    )
  }
  // Reforge cannot issue another auto command on the contact tick.
  // Even a truncated pause must account for every earlier roll or wait.
  const until = restart?.tick ?? last + Number(game)
  const rolls = game ? pause.filter((c) => c.ip === 7038) : pause.slice(2)
  assert.equal(rolls.length, until - issue - 2, 'e425 missing L_7038 roll')
  for (const [i, c] of rolls.entries()) {
    assert.equal(c.tick, issue + 2 + i, 'e425 L_7038 timing')
    if (game) assert.deepEqual(c.command.operands, [2, 7037, 0], 'e425 L_7038 odds')
    else assert.deepEqual(c.command, { kind: 'wait', ms: 100 }, 'e425 L_7038 wait')
  }
  return tick + 2 + rolls.length
}

// L_6935 enters the middle of a loop. Starting L_7012 from scratch, or
// repeating the first three northbound steps forever, gives a wrong turn.
function teller(rows, story, game, commands) {
  const moves = movement(story, 'e425', game)
  const calls = streetCommands(story, 'e425', game)
  const steps = game
    ? calls
        .filter((c) => [11, 13].includes(c.command.opcode))
        .map((c) => [c.tick, directions[c.command.opcode - 11]])
    : story.causes
        .filter(
          (c) =>
            c.entity === 'e425' && c.phase === 'motion-slot-committed' && c.slot.kind === 'step',
        )
        .map((c) => [c.tick, c.slot.dir])
  assert.deepEqual(commands[6935].operands, [426, 7039, 0])
  const bind = checkStep(story, 'e425', game)
  const first = moves[0].tick
  const control = story.events.find((e) => e.scene === 's023' && e.kind === 'control' && e.state)
  assert(first > control.tick && first <= control.tick + 2, 'fortune teller must wait for farewell')
  const origin = [1168, 808, 'down', 0]
  const changes = []
  const expected = []
  let [x, y] = origin
  let tick = first
  // Game claims the contact before running automatic scripts. Reforge
  // still commits a pending step in the tick that claims player input.
  const exit = story.events.findLast((e) => e.scene === 's023' && e.kind === 'control' && !e.state)
  const last = exit.tick - Number(game)
  const walk = (from, to) => {
    for (let ip = from; ip <= to && tick <= last; ip++) {
      const c = commands[ip]
      if (c.opcode === 11 || c.opcode === 13) {
        const sign = c.opcode === 13 ? 1 : -1
        x += 4 * sign
        y -= 2 * sign
        const facing = directions[c.opcode - 11]
        const gait = cycle[(expected.length + 1) % 4]
        const m = moves[expected.length]
        expected.push([tick, facing])
        assert(m, 'shortened e425 walk')
        changes.push(bind(m, [x, y, facing, (c.opcode - 11) * 3 + gait]))
      } else if (c.opcode === 15) {
        const facing = directions[c.operands[0]]
        const turn = calls.find((a) =>
          game ? a.ip === ip : a.command.kind === 'setEntityFacing' && a.command.facing === facing,
        )
        assert.equal(turn?.tick, tick, `e425 turn at L_${ip}`)
        changes.push({ at: turn.at, pose: [x, y, facing, c.operands[0] * 3] })
      }
      tick += c.opcode === 9 ? c.operands[0] : 1
    }
  }
  walk(7039, 7072)
  walk(7012, 7035)
  tick = tellerRestart(calls, game, tick, last)
  walk(7039, 7072)
  assert.deepEqual(steps, expected, 'wrong L_7039 return cadence')
  assert.deepEqual(
    moves.map((e) => e.tick),
    expected.map(([t]) => t),
    'wrong e425 movement commit',
  )
  return { poses: poses(rows, 'e425', origin, changes), first, steps: expected.length }
}

export function inspectArenaStreet(hall, street, story, commands, game) {
  const { payload } = suzhouEntry(story, game)
  const initial = game ? payload.gs.allEventObjects[434] : payload.sceneRuntime.s023.entities.e434
  const cursor = game
    ? initial.autoCursor.ip
    : payload.sceneRuntime.s023.automatic.e434.cursor.resume.frames[1].index
  const turnOffset = game
    ? Number(cursor >= 36127 && cursor <= 36129)
    : Number(cursor >= 4 && cursor <= 9)
  const heading = directions.indexOf(initial.facing ?? 'down')
  assert(
    turnOffset ? heading === 2 : heading === 0 || heading === 3,
    'restored e434 turn does not match its cursor',
  )
  return {
    e480: waiter(hall, story, game, commands),
    e425: teller(street, story, game, commands),
    e434: inspectStreetGesture(street, 'e434', story, game, commands, {
      initial: heading,
      turnOffset,
    }),
  }
}
