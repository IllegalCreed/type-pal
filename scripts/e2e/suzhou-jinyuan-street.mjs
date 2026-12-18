import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'

const headings = ['down', 'left', 'up', 'right']
const stride = [
  [-4, 2],
  [-4, -2],
  [4, -2],
  [4, 2],
]
const position = (e, game) => {
  const [x, y] = e.state.position
  return game ? [x, y] : [16 * (x - y), 8 * (x + y)]
}
const observations = (rows, id) =>
  rows.flatMap((r) => {
    const actor = r.cast.find((a) => a.id === id)
    return actor ? [{ ...actor, at: r.atMs, paint: r.id }] : []
  })
const compact = (rows, get) => rows.filter((o, i) => !i || !equal(get(o), get(rows[i - 1])))
export function streetCommands(story, id, game) {
  const calls = story.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (game
        ? c.channel === 'auto' && `e${c.actor}` === id
        : c.occurrence?.self?.entity === id && c.occurrence.timing === 'auto'),
  )
  assert(calls.length, `missing automatic activity: ${id}`)
  return calls.map((c) => ({
    at: c.atMs,
    tick: c.tick,
    ip: c.ip,
    command: game ? c.command : (c.occurrence.command.command ?? c.occurrence.command),
  }))
}

function counting(rows) {
  const pictures = observations(rows, 'e407')
  const frames = compact(pictures, (p) => p.frame)
  assert(
    frames.length >= 5 && pictures.every((p) => p.facing === 'down'),
    'incomplete four-frame street loop',
  )
  for (let i = 1; i < frames.length; i++) {
    assert.equal(frames[i].frame, (frames[i - 1].frame + 1) % 4)
    const dt = frames[i].at - frames[i - 1].at
    assert(dt < 285 && (i === 1 || dt > 115), `e407 cycle at ${frames[i].paint}`)
  }
  assert(pictures.at(-1).at - frames.at(-1).at < 285)
  return frames.map((p) => [p.paint, p.frame])
}

// Auto L_35711 jumps to frame 2 immediately, or reaches frame 1 one
// beat later. Moving this wait before the branch breaks only the long arm.
function drink(calls, turns, game) {
  assert(
    /^0(?:10|232010)*(?:1|2|23|232|2320|23201)?$/u.test(turns.map((g) => g.value).join('')),
    'unknown inn drink gesture sequence',
  )
  const hold = (a, b, beats) => {
    const elapsed = game ? (b.tick - a.tick) * 100 : b.at - a.at
    assert(
      Math.abs(elapsed - beats * 100) < 85,
      `e482 drink rhythm expected ${beats} beats, got ${elapsed}ms`,
    )
  }
  const branches = []
  for (const [i, call] of calls.entries()) {
    if (game ? call.ip !== 35711 : call.command.kind !== 'branch') continue
    const before = calls[i - 1]
    if (game) assert.equal(before.ip, 35710)
    else assert.equal(before.command.ms, 100, 'e482 random gate must advance one beat')
    hold(before, call, 1)
    const action = turns.find((g) => g.at >= call.at && g.value !== 0)
    if (!action) {
      assert(
        calls.slice(i + 1).every((c) => c.command.kind === 'wait'),
        'missing e482 branch pose',
      )
      continue
    }
    hold(call, action, action.value === 2 ? 0 : 1)
    branches.push(action.value)
  }
  const holds = new Map([
    ['23', 8],
    ['32', 17],
    ['20', 7],
    ['10', 11],
  ])
  for (let i = 1; i < turns.length; i++) {
    const previous = turns[i - 1],
      next = turns[i]
    const beats =
      previous.value === 0 && turns[i - 2]?.value === 2
        ? 6
        : holds.get(`${previous.value}${next.value}`)
    if (beats) hold(previous, next, beats)
  }
  return branches
}

// The chance branches can change the length of the pause. Compare actual
// turns and poses to that side's last executed gesture, not a fixed RNG seed.
export function streetTurns(id, story, game, commands, turnOffset = 0) {
  const calls = streetCommands(story, id, game)
  const drinking = id === 'e482'
  const first = drinking ? 35709 : id === 'e409' ? 36132 : 36124
  const valid = drinking
    ? [0, 1, 2, 3]
    : [commands[first + 2].operands[0], commands[first + 5].operands[0]]
  const gestures = []
  const chances = new Set()
  // PAL auto jumps on 1..100 >= operand. The second branch either turns
  // back or takes the longer drinking animation.
  const rates = [first + 1, first + (drinking ? 2 : 4)].map((ip) => 101 - commands[ip].operands[0])
  for (const { at, tick, command: c } of calls) {
    if (
      game
        ? c.opcode === 6
        : c.cond?.kind === 'chance' &&
          (c.kind === 'branch' || (c.kind === 'loop' && c.mode === 'while'))
    ) {
      const rate = game ? 101 - c.operands[0] : c.cond.percent
      assert(rates.includes(rate), `wrong automatic probability for ${id}`)
      if (!game)
        assert.equal(
          c.kind,
          drinking && rate === rates[1] ? 'branch' : 'loop',
          `wrong random control for ${id}`,
        )
      chances.add(rate)
    }
    if (
      game
        ? c.opcode === (drinking ? 20 : 15)
        : c.kind === (drinking ? 'setEntityFrame' : 'setEntityFacing')
    ) {
      const value = game ? c.operands[0] : drinking ? c.frame : headings.indexOf(c.facing)
      assert(valid.includes(value), `unauthorized ${id} command`)
      gestures.push({ at, tick, value })
    }
  }
  assert(chances.has(rates[turnOffset]), `missing probability gate for ${id}`)
  const turns = compact(gestures, (g) => g.value)
  const branches = drinking ? drink(calls, turns, game) : null
  if (!drinking) {
    for (let i = 0; i < gestures.length; i++)
      assert.equal(gestures[i].value, valid[(i + turnOffset) % 2], `wrong turn sequence ${id}`)
  }
  return { gestures, chances, drinking, branches }
}

export function inspectStreetGesture(
  rows,
  id,
  story,
  game,
  commands,
  { initial = id === 'e427' ? 2 : 0, turnOffset = 0 } = {},
) {
  const { gestures, chances, drinking, branches } = streetTurns(
    id,
    story,
    game,
    commands,
    turnOffset,
  )
  const pictures = observations(rows, id)
  assert(pictures.length, `no visible ${id}`)
  for (const a of pictures) {
    const selected = gestures.findLast((g) => g.at <= a.at)?.value ?? initial
    const expected = drinking
      ? ['down', selected]
      : [headings[selected], selected * (id === 'e434' ? 1 : 3)]
    assert.deepEqual(
      [a.facing, a.frame],
      expected,
      `${id} draw did not follow its gesture at ${a.paint}`,
    )
  }
  return {
    commands: gestures.length,
    chances: [...chances],
    ...(drinking ? { branches } : {}),
    poses: compact(pictures, (p) => p.frame).map((p) => [p.paint, p.frame]),
  }
}

// Restoring an in-progress stride moves the actor from the scene template
// to the saved foot. It must not consume a movement slot in the new run.
// Derive the consumed prefix from the inner repeat, never from missing steps.
function childOpening(story, points, states) {
  assert.equal(story.restoreCommits.length, 1)
  const { payload, order } = story.restoreCommits[0]
  const { entities, automatic } = payload.sceneRuntime.s022
  const { cursor, wait } = automatic.e408
  assert.deepEqual(cursor, payload.world.script.behaviors.entities.s022.e408.auto.cursor)
  const repeat = (iteration) => ({ kind: 'repeat', iteration })
  const completed = wait ? 0 : cursor.resume.frames[2]?.control?.iteration - 1
  assert(Number.isInteger(completed) && completed >= 0 && completed < 4, 'invalid e408 repeat')
  assert.deepEqual(
    cursor.resume.frames,
    [
      { index: 0, control: { kind: 'loop', phase: 'body' } },
      ...(wait
        ? [{ index: 1 }]
        : [
            { index: 2, control: repeat(1) },
            { index: 0, control: repeat(completed + 1) },
            { index: 0 },
          ]),
    ],
    'wrong saved e408 continuation',
  )
  const phase = (completed + 1) % 4
  const motion = completed
    ? { gait: { phase, source: 'auto', owner: 'e408' } }
    : { explicitAnimation: 1 }
  const col = 99 + completed / 4
  assert.deepEqual(payload.world.script.entityPos.s022.e408, { col, row: 56, height: 0 })
  assert.deepEqual(entities.e408, { facing: 'right', motion })
  const initial = states[0]
  const pose = story.causes.find(
    (c) => c.phase === 'runtime-projection-pose' && c.entity === 'e408',
  )
  const ready = states.find((e) => e.source === 'commit:scene-ready')
  assert(
    pose && ready && initial.order < pose.order && pose.order < ready.order && ready.order < order,
    'missing e408 restore projection',
  )
  const { sceneVisit } = initial
  assert.deepEqual(initial.state.position, [99, 56, 0])
  const placements = states.filter(
    (e) => e.order < order && e.before && !equal(e.before.position, e.state.position),
  )
  assert.equal(placements.length, completed ? 1 : 0, 'wrong e408 restore placement count')
  for (const e of [initial, ...placements, pose, ready])
    assert.deepEqual([e.scene, e.sceneVisit, e.tick], ['s022', sceneVisit, 0])
  if (completed) {
    const [write] = placements
    assert(initial.order < write.order && write.order < pose.order)
    assert.equal(write.source, 'commit:entity.pos')
    assert.deepEqual(write.before.position, [99, 56, 0])
    assert.deepEqual(position(write, false), points[completed].position)
  }
  assert.deepEqual(
    [pose.motion, pose.actualMotion, pose.facing, pose.fixedFrame],
    [motion, motion, 'right', null],
  )
  assert.deepEqual(
    [ready.state.position, ready.state.facing, ready.state.frame],
    [[col, 56, 0], 'right', phase],
  )
  return {
    completed,
    moves: states.filter((e) => e.order >= order),
    wait,
    order,
    col,
    phase,
    sceneVisit,
  }
}

// The pause after the fourth step belongs to the ongoing run, even when
// it is the first wait observed in this session.
function restoreChild(story, calls, issued, first, move, openingState) {
  const { completed, order, wait, col, phase } = openingState
  const opening = calls.filter(
    (c) =>
      c.order < issued.order &&
      ['wait-start', 'runtime-wait-consumed', 'wait-end'].includes(c.phase),
  )
  assert.deepEqual(
    opening.map((c) => c.phase),
    wait ? ['wait-start', 'runtime-wait-consumed', 'wait-end'] : [],
    'wrong e408 startup wait sequence',
  )
  if (wait) {
    const [start, resumed, wake] = opening
    assert.deepEqual(resumed.resumed, wait, 'wrong restored e408 wait')
    assert.equal(resumed.remainingMs, start.ms)
    assert.deepEqual([wait.kind, wait.durationMs, start.ms], ['command', 140, wait.remainingMs])
    assert(wait.remainingMs > 0 && wait.remainingMs <= wait.durationMs)
    assert(
      opening.every(
        (c) =>
          c.waitId === start.waitId &&
          c.runId === issued.runId &&
          c.occurrence.id === start.occurrence.id,
      ),
    )
    assert.deepEqual(start.occurrence.path, ['initial', 0, 'body', 1])
    assert(order < start.order && wake.reason === 'deadline' && wake.tick === issued.tick)
  } else assert.equal(issued.tick, 0, 'delayed e408 direct resume')
  assert.deepEqual(issued.occurrence.path, ['initial', 0, 'body', 2, 'body', 0, 'body', 0])
  const registered = calls.find((c) => c.phase === 'motion-slot-registered')
  assert(
    registered &&
      order < issued.order &&
      issued.order < registered.order &&
      registered.order < move.order &&
      move.order < first.order,
    'misordered e408 first step registration',
  )
  assert.equal(registered.tick, issued.tick)
  assert.equal(issued.sceneVisit, openingState.sceneVisit)
  assert.deepEqual(issued.occurrence.command.command, {
    kind: 'stepEntity',
    target: { scene: 's022', entity: 'e408' },
    dir: 'right',
  })
  assert.equal(registered.slot.activationOwnerId, 'e408')
  assert.equal(registered.slotId, first.slotId)
  assert.deepEqual(registered.slot, first.slot)
  for (const op of [registered, first]) {
    assert.deepEqual(
      [op.runId, op.activityId, op.sceneVisit, op.occurrence.id],
      [issued.runId, issued.activityId, issued.sceneVisit, issued.occurrence.id],
    )
  }
  // Both poses are off-screen. Require the actual native cull records,
  // including the selected frame, before the on-screen sequence is checked.
  const renders = story.events.filter(
    (e) => e.kind === 'actor-render' && e.id === 'e408' && e.sceneVisit === issued.sceneVisit,
  )
  for (const [tick, position, frame] of [
    [0, [col, 56, 0], 12 + phase],
    [first.tick, move.state.position, 12 + ((phase + 1) % 4)],
  ]) {
    const draw = renders.find((e) => e.tick === tick)
    assert(draw && draw.order > (tick ? first.order : order), 'missing e408 startup render')
    const { drawStatus, viewportCull: cull } = draw.state
    assert.deepEqual(
      [drawStatus, cull?.reason, cull?.assetId, cull?.position, cull?.facing, cull?.frame],
      ['not-drawn', 'event-viewport', 'sprite-79', position, 'right', frame],
      'bad e408 startup sprite',
    )
  }
  return {
    tick: first.tick,
    waitMs: wait?.remainingMs ?? 0,
    resumed: wait ? 'wait' : 'step',
    ...(completed ? { completed } : {}),
    slotId: first.slotId,
  }
}

// A checkpoint can contain a partially spent pause. Bind the first
// step to that actual wake, then each move to its native step receipt.
function bindSteps(story, id, moves, points, game, opening) {
  const calls = story.causes.filter((c) =>
    game
      ? c.channel === 'auto' && c.phase === 'command' && `e${c.actor}` === id
      : c.entity === id || c.occurrence?.self?.entity === id,
  )
  const steps = calls.filter((c) =>
    game
      ? c.command.opcode >= 11 && c.command.opcode <= 14
      : c.phase === 'motion-slot-committed' && c.slot.kind === 'step' && c.slot.source === 'auto',
  )
  assert.deepEqual(
    steps.map((c) => [c.tick, game ? headings[c.command.opcode - 11] : c.slot.dir]),
    moves.slice(1).map((e, i) => [e.tick, points[i + 1].direction]),
    `missing native ${id} step`,
  )
  const first = steps[0]
  if (game) {
    assert.equal(first.tick - calls[0].tick, id === 'e408' ? 2 : 0)
    return { tick: first.tick, ip: first.ip }
  }
  const issued = calls.find(
    (c) => c.phase === 'command' && c.occurrence.command.command?.kind === 'stepEntity',
  )
  assert.equal(issued.tick + 1, first.tick)
  if (id !== 'e408') return { tick: first.tick }
  // Bind every foot to the actual position commit. An unchanged commit
  // followed by a corrected observation must not pass via compaction.
  const commits = opening.moves.filter((e) => e.source === 'commit:meta.entity.pos')
  assert.equal(commits.length, steps.length, 'missing e408 position commit')
  for (const [i, commit] of commits.entries()) {
    const step = steps[i]
    assert.equal(commit.order, moves[i + 1].order, 'invalid e408 movement source')
    assert(commit.order < step.order && step.slot.activationOwnerId === id)
    assert.deepEqual(
      [commit.before.position, commit.scene, commit.sceneVisit, commit.tick, step.sceneVisit],
      [moves[i].state.position, 's022', issued.sceneVisit, step.tick, issued.sceneVisit],
      'wrong e408 movement commit',
    )
  }
  return restoreChild(story, calls, issued, first, moves[1], opening)
}

// Both turns in the child's loop run one fixed wait, zero or more
// random waits and a closing wait before the next step can land.
function childPause(story, previous, next, ip) {
  const first = ip === 36087 ? 8 : 15
  const waits = story.causes.filter(
    (c) =>
      c.order > previous.order &&
      c.order < next.order &&
      c.phase === 'wait-start' &&
      c.occurrence?.self?.entity === 'e408' &&
      c.occurrence.command.command?.kind === 'wait',
  )
  const dt = next.tick - previous.tick
  assert.equal(waits.length, dt - 1, 'wrong e408 pause length')
  for (const [i, wait] of waits.entries()) {
    const path = i === 0 ? [first] : i === waits.length - 1 ? [first + 2] : [first + 1, 'body', 0]
    assert.deepEqual(wait.occurrence.path, ['initial', 0, 'body', ...path])
    assert.deepEqual(
      [wait.sceneVisit, wait.tick, wait.occurrence.command.command.ms],
      [previous.sceneVisit, previous.tick + i, 100],
      'wrong e408 turn wait',
    )
  }
}

// Build the movement prefix directly from PAL's one-step opcodes. Adjacent
// steps cost one world beat, an empty instruction takes another, and only
// the two random branches may insert a longer hold at the marked junctions.
function walk(rows, id, story, game, commands) {
  const child = id === 'e408'
  const first = child ? 36060 : 7012
  const last = child ? 36122 : 7062
  const points = [{ position: child ? [688, 1240] : [1216, 784] }]
  for (let ip = first; ip <= last; ip++) {
    const op = commands[ip]
    const direction = op.opcode - 11
    if (!stride[direction]) continue
    const prior = points.at(-1)
    const index = points.length
    const next = prior.position.map((n, j) => n + stride[direction][j])
    const random = ip === 36087 || ip === 36102 || ip === 7039
    const cycle = child ? (index + 1) % 4 : [0, 1, 0, 2][index % 4]
    points.push({
      position: next,
      direction: headings[direction],
      frame: direction * (child ? 4 : 3) + cycle,
      ip,
      random,
    })
  }
  const states = story.events.filter((e) => e.kind === 'actor' && e.id === id)
  const opening = child && !game ? childOpening(story, points, states) : null
  if (opening) points.splice(0, opening.completed)
  const moves = compact(opening?.moves ?? states, (e) => position(e, game))
  assert(
    moves.length > (child ? 19 : 7) && moves.length <= points.length,
    `${id} incomplete automatic walk`,
  )
  const ticks = []
  for (let i = 0; i < moves.length; i++) {
    const point = points[i]
    assert.deepEqual(position(moves[i], game), point.position, `wrong ${id} foot at step ${i}`)
    if (i < 2) continue
    const dt = moves[i].tick - moves[i - 1].tick
    const expected = point.ip - points[i - 1].ip + (commands[point.ip - 1].opcode === 9 ? 1 : 0)
    if (point.random) {
      // 0x06 executes its jump target immediately. L_7036 can dispatch
      // L_7039 on the same tick; the long arm must run L_7037 and L_7038.
      assert(child ? dt >= 3 : dt === 6 || dt >= 9, `skipped ${id} branch`)
      if (game) {
        const gate = child ? point.ip - 1 : 7036
        const calls = story.causes.filter(
          (c) => c.channel === 'auto' && c.phase === 'command' && c.actor === (child ? 408 : 425),
        )
        const from = calls.find((c) => c.ip === gate)
        const to = calls.find((c) => c.ip === point.ip)
        assert.equal(to.tick, moves[i].tick)
        const immediate = to.tick === from.tick
        assert.equal(immediate, !child && dt === 6)
        if (!immediate) {
          const repeats = calls.filter((c) => c.ip === (child ? gate : 7038)).length
          assert.equal(dt, (child ? 2 : 8) + repeats, `unexpected ${id} pause length`)
        }
      } else if (child) childPause(story, moves[i - 1], moves[i], point.ip)
    } else assert.equal(dt, expected, `wrong ${id} rhythm before L_${point.ip}`)
    ticks.push(dt)
  }
  const pictures = observations(rows, id)
  const steps = compact(pictures, (p) => p.position)
  const look = child ? null : states.find((e) => e.state.facing === 'right')
  let cursor = 0
  for (const a of pictures) {
    while (moves[cursor + 1]?.atMs <= a.at) cursor++
    const expected = points[cursor]
    assert.deepEqual(a.position, expected.position, `stale ${id} walk at ${a.paint}`)
    const turn = look && cursor === 8 && a.at >= look.atMs
    assert.deepEqual(
      [a.facing, a.frame],
      turn ? ['right', 9] : [expected.direction, expected.frame],
      `bad ${id} stride at ${a.paint}`,
    )
  }
  if (child) {
    assert(
      steps.length >= 8 && steps.some((a) => a.facing === 'down'),
      'child never turns at street corner',
    )
  } else {
    assert(
      look && equal(position(look, game), [1184, 800]),
      'fortune teller must pause facing right',
    )
    assert.equal(look.tick - moves[8].tick, 5, 'wrong L_7035 fortune teller turn tick')
    assert(
      pictures.some((a) => a.facing === 'right'),
      'missing fortune teller turn',
    )
  }
  return {
    first: bindSteps(story, id, moves, points, game, opening),
    ticks,
    poses: compact(pictures, (p) => [p.position, p.frame]).map((p) => [
      p.paint,
      ...p.position,
      p.frame,
    ]),
  }
}

export function inspectJinyuanGate(gate, commands, story, game) {
  return {
    e407: counting(gate),
    e408: walk(gate, 'e408', story, game, commands),
    e409: inspectStreetGesture(gate, 'e409', story, game, commands),
  }
}

export function inspectJinyuanStreet([gate, market, hall], commands, story, game) {
  return {
    ...inspectJinyuanGate(gate, commands, story, game),
    e425: walk(market, 'e425', story, game, commands),
    e427: inspectStreetGesture(market, 'e427', story, game, commands),
    e434: inspectStreetGesture(market, 'e434', story, game, commands),
    e482: inspectStreetGesture(hall, 'e482', story, game, commands),
  }
}
