import assert from 'node:assert/strict'
import { foot, sprite } from './story-world-frames.mjs'
import { gateReforge } from './suzhou-gate-reforge.mjs'
import { GATE_ROUTE } from './suzhou-gate-route.mjs'
import { script } from './suzhou-tournament-stage.mjs'

const ranges = [
  [9461, 9471, 769],
  [9452, 9460, 768],
  [9659, 9661, 757],
  [39749, 39752, null],
  [9662, 9670, 757],
  [9406, 9409, 758],
  [10708, 10749, null],
]
const advance = [9464, 9471, 9455, 9460, 9661, 10717, 10722, 10728, 10739, 10744, 10747]

function gamePauses(story, commands, keys) {
  const responses = story.causes.filter((c) => c.phase === 'dialog-input')
  assert.deepEqual(
    responses.map((c) => c.ip),
    advance,
  )
  for (const [i, c] of responses.entries()) {
    assert(c.atMs >= keys[i].atMs && c.atMs - keys[i].atMs < 150)
    assert.deepEqual(
      [c.result, c.dialogPhase],
      commands[c.ip].op === 'end'
        ? ['dialog-end', 'waiting-end-key']
        : ['page-advance', 'line-done'],
    )
  }
  const waits = story.causes.filter((c) => c.phase === 'wait-start')
  const ends = story.causes.filter((c) => c.phase === 'wait-end')
  assert.deepEqual(
    waits.map((c) => c.ip),
    [9464, 9666, 9668, 10717, 10722, 10728, 10739],
  )
  assert.equal(waits.length, ends.length)
  for (const [i, t] of waits.entries()) {
    const end = ends[i]
    const op = commands[t.ip]
    assert.deepEqual(
      [end.waitId, end.runId, end.ip, end.reason, end.tick - t.tick],
      [t.waitId, t.runId, t.ip, 'deadline', op.opcode === 9 ? op.operands[0] : 1],
    )
  }
}

function gameRuns({ story }, { commands }, keys) {
  const stream = story.causes.filter((c) => c.phase === 'command' && c.channel === 'trigger')
  const starts = []
  let j = 0
  for (const [first, last, actor] of ranges) {
    const run = stream[j]
    starts.push(run)
    for (let ip = first; ip <= last; ip++) {
      // The pending opcode is observed twice when it consumes the confirmation.
      // L_10744 prepares another slot and advances at the next text command.
      const count = advance.includes(ip) && ip !== 10744 ? 2 : 1
      for (let k = 0; k < count; k++) {
        const c = stream[j++]
        assert.deepEqual(
          [c.runId, c.actor, c.ip, c.command, c.occurrence.ip, c.occurrence.command],
          [run.runId, actor, ip, commands[ip], ip, commands[ip]],
          `gate command L_${ip}`,
        )
      }
    }
  }
  assert.equal(j, stream.length)
  assert.equal(new Set(starts.map((c) => c.runId)).size, ranges.length)
  gamePauses(story, commands, keys)
  const at = (ip) => stream.findLast((c) => c.ip === ip)
  for (const [ip, mode, state, trigger] of [
    [9659, 1, 2, 9659],
    [39749, 1, 2, 9659],
    [39750, 6, 2, 9659],
    [39751, 6, 2, 9662],
    [9662, 6, 2, 9662],
    [9663, 0, 2, 9662],
    [9664, 0, 1, 9662],
    [9406, 0, 1, 9662],
  ]) {
    const { e757, party } = at(ip).poses
    assert.deepEqual(
      [e757.state.triggerMode, e757.state.state, e757.state.trigger],
      [mode, state, `L_${trigger}`],
    )
    assert.deepEqual(
      [party.state.position, party.state.facing],
      [foot(ip === 9406 ? [75, 47] : GATE_ROUTE[2].completion.position), 'left'],
    )
  }
  assert.deepEqual(at(9406).poses.e758.state.position, at(9406).poses.party.state.position)
  assert.equal(at(10729).tick - at(10728).tick, 30)
  // PAL_SceneFade (palette.c:344–355) updates the actors once for each
  // index 63,59,...,3. A wall-clock boundary must not grant a 17th update.
  const fade = at(10729)
  const count = Math.ceil(64 / Math.abs(script(commands)(10729, 0x93)[0]))
  assert.equal(at(10730).tick - fade.tick, count, 'wrong number of 0x93 world updates')
  const updates = story.causes.filter(
    (c) => c.phase === 'event-before' && c.runId === fade.runId && c.waiting === 'scene-fade',
  )
  assert.deepEqual(
    updates.map((e) => e.tick),
    Array.from({ length: count }, (_, i) => fade.tick + i + 1),
  )
  for (let ip = 10730; ip <= 10735; ip++) assert.equal(at(ip).tick, at(10730).tick)
  return { starts, end: at(10749) }
}

// The item returns control once before Game dispatches the touch trigger.
// Confirm the second press was made only after the open door was presented.
function inspectOpen({ r, rows, story, steps }, { definitions }, starts) {
  const game = r.engine === 'game'
  const actions = r.actions.filter((a) => a.reason === 'inspect open stone gate')
  assert.equal(actions.length, 1)
  const edge = steps.delivered.get(actions[0])
  assert.deepEqual([actions[0].phase, edge.key], ['check-stone-gate', game ? 'Space' : 'Enter'])
  const left = story.inputs.find((e) => e.type === 'keydown' && e.order > edge.order)
  assert(left.key === 'ArrowLeft' && left.order < starts[5].order)
  const after = story.events.findLast((e) => e.kind === 'control' && e.order < edge.order)
  assert(after.state && after.order > starts[4].order)
  const active = story.events.findLast(
    (e) => e.kind === 'actor' && e.id === 'e757' && e.order < edge.order,
  ).state
  assert.equal(active.state, 1)
  if (game) assert.deepEqual([active.triggerMode, active.trigger], [0, 'L_9662'])
  else assert.equal(active.behavior.page, 'open')
  const page = definitions.s047.entities
    .find((e) => e.id === 'e757')
    .pages.find((p) => p.id === 'open')
  assert(!page.trigger && !page.triggerActivation, 'the open page would restore the locked prompt')
  const before = rows.findLast((f) => f.atMs <= edge.atMs)
  const pressed = rows.filter((f) => f.atMs > edge.atMs && f.atMs < left.atMs)
  assert(
    pressed.length && pressed.at(-1).atMs - edge.atMs >= 200,
    'missing open-door interaction frame',
  )
  for (const f of [before, ...pressed]) {
    const party = sprite(f),
      door = sprite(f, 'e757')
    assert.deepEqual(
      [party.position, party.facing, door.frame, door.position],
      [[480, 992], 'left', 3, [464, 984]],
    )
    assert(!f.slots.length && !f.marks.length && !f.black && !f.fading)
  }
  assert(
    !story.events.some(
      (e) => e.kind === 'control' && e.order > edge.order && e.order < left.order && !e.state,
    ),
  )
  return pressed.at(-1).id
}

function gateCommands(source) {
  const op = script(source.commands)
  // The private use script succeeds only one tile from e757, rebinds the
  // trigger and consumes the key before dispatching the opening sequence.
  assert.deepEqual(
    op(39749, 0x81).map((n) => n & 65535),
    [758, 1, 38780],
  )
  assert.deepEqual(op(39750, 0x25), [758, 9662, 0])
  assert.deepEqual(op(39751, 0x20), [289, 0, 0])
  assert.deepEqual(op(9662, 0x40), [-1, 0, 0])
  assert.deepEqual(op(9663, 0x49), [-1, 1, 0])
  assert.equal(op(9664, 0x47)[0], 155)
  assert.deepEqual(
    [9665, 9667, 9669].map((ip) => op(ip, 0x14)[0]),
    [1, 2, 3],
  )
  assert.deepEqual(
    [9666, 9668].map((ip) => op(ip, 9)[0]),
    [2, 2],
  )
  assert.equal(source.commands[9406].sceneId, 49)
  assert.deepEqual([op(10708, 0x43)[0], op(10710, 0x15)[0], op(10711, 0x53)[0]], [12, 0, 0])
  assert.deepEqual([op(10728, 9)[0], op(10729, 0x93)[0]], [30, -4])
  for (let i = 0; i < 5; i++) assert.deepEqual(op(10730 + i, 0x49), [791 + i, 0, 0])
  assert.deepEqual(op(10735, 5), [0, 2, 0])
  assert.equal(source.definitions.s048.battleFieldId, op(10748, 0x4a)[0])
}

export function gateScript(ctx, source, keys) {
  const { r, story, steps } = ctx
  gateCommands(source)
  const game = r.engine === 'game'
  const { starts, end } = game ? gameRuns(ctx, source, keys) : gateReforge(ctx, source, keys)
  const reasons = [
    'meet-xiaohui',
    'meet-xiaoyu',
    'check-stone-gate',
    'use stone key on the locked gate',
  ]
  for (const [i, reason] of reasons.entries()) {
    const actions = r.actions.filter((a) => a.reason === reason)
    assert.equal(actions.length, 1)
    const press = steps.delivered.get(actions[0])
    assert.equal(press.key, game && i < 3 ? 'Space' : 'Enter')
    const trigger =
      game && i < 3
        ? story.events.find((e) => e.kind === 'control' && e.order > press.order && !e.state)
        : starts[i]
    assert(press.order < trigger.order && trigger.atMs - press.atMs < 150)
    if (game && i < 3)
      assert(trigger.order < starts[i].order && starts[i].tick === trigger.tick + 1)
  }
  const controls = story.events.filter((c) => c.kind === 'control' && c.state === true)
  for (const [i, last] of [
    [0, 1],
    [1, 3],
    [2, 4],
  ])
    assert(controls.some((c) => c.atMs >= keys[last].atMs && c.order < starts[i + 1].order))
  const restored = controls.filter((c) => c.order > starts[5].order)
  assert(
    restored.length === 1 &&
      restored[0].scene === 's048' &&
      restored[0].order > end.order &&
      restored[0].atMs >= keys.at(-1).atMs,
    'control returned during the farewell',
  )
  return inspectOpen(ctx, source, starts)
}
